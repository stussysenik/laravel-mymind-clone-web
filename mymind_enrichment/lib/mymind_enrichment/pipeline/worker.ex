defmodule MymindEnrichment.Pipeline.Worker do
  @moduledoc """
  Per-card enrichment worker. Each card is processed in an isolated
  supervised Task, so failures are contained.

  Pipeline stages:
  1. Fetch card from DB
  2. Scrape URL content (if needed)
  3. Classify via GLM-4.7 (with quality gate)
  4. Enhance via DSPy (circuit breaker)
  5. Generate embedding
  6. Extract dominant colors
  7. Write enriched data to DB
  """
  use Task, restart: :temporary

  require Logger

  alias MymindEnrichment.Pipeline.{Attention, Classifier, Notifier, QualityGate, Scraper, Trace}
  alias MymindEnrichment.Repo

  @pipeline_timeout_ms 120_000

  def start_link(card_id) do
    Task.start_link(__MODULE__, :run, [card_id])
  end

  def run(card_id) do
    id_str = safe_id(card_id)
    Logger.metadata(card_id: id_str)
    Logger.info("[Worker] Starting enrichment for card #{id_str}")
    started_at = System.monotonic_time(:millisecond)

    task = Task.async(fn -> run_pipeline(card_id) end)

    case Task.yield(task, @pipeline_timeout_ms) || Task.shutdown(task) do
      {:ok, :ok} ->
        duration = System.monotonic_time(:millisecond) - started_at
        Logger.info("[Worker] Card #{id_str} enriched in #{duration}ms")

        :telemetry.execute(
          [:enrichment, :pipeline, :complete],
          %{duration: duration},
          %{card_id: card_id}
        )

      {:ok, {:error, reason}} ->
        Logger.error("[Worker] Card #{id_str} failed: #{inspect(reason)}")

        Sentry.capture_message("Enrichment pipeline failed",
          extra: %{card_id: card_id, reason: inspect(reason)},
          level: :error
        )

        apply_fallback(card_id, reason)

      {:exit, reason} ->
        Logger.error("[Worker] Card #{id_str} crashed: #{inspect(reason)}")

        Sentry.capture_message("Enrichment worker crashed",
          extra: %{card_id: card_id, reason: inspect(reason)},
          level: :error
        )

        apply_fallback(card_id, "Worker crashed: #{inspect(reason)}")

      nil ->
        Logger.error("[Worker] Card #{id_str} timed out after #{@pipeline_timeout_ms}ms")

        Sentry.capture_message("Enrichment pipeline timeout",
          extra: %{card_id: card_id, timeout_ms: @pipeline_timeout_ms},
          level: :warning
        )

        apply_fallback(card_id, "Pipeline timeout after #{@pipeline_timeout_ms}ms")
    end
  end

  defp run_pipeline(card_id) do
    with {:ok, raw_card} <- fetch_card(card_id),
         card = normalize_card(raw_card),
         runtime <- start_trace(card_id, card),
         run_id = runtime["runId"],
         attempt_count = runtime["attemptCount"],
         :ok <- set_stage(card_id, "scraping", run_id),
         {:ok, content} <- maybe_scrape(card_id, card, run_id),
         :ok <- set_stage(card_id, "classifying", run_id),
         {:ok, classification} <- Classifier.classify(card, content),
         :ok <- trace_classification(card_id, run_id, classification),
         {:ok, validated} <-
           QualityGate.validate(card_id, classification, %{
             "url" => card["url"],
             "title" => card["title"],
             "content" => content
           }),
         :ok <- trace_quality_gate(card_id, run_id, validated),
         :ok <- write_enriched(card_id, card, content, validated, runtime),
         :ok <- handle_post_success(card_id, card, content, validated, run_id, attempt_count) do
      :ok
    else
      {:error, reason} -> {:error, %{reason: reason, card_id: card_id}}
    end
  end

  defp fetch_card(card_id) do
    sql = """
    SELECT id, url, content, title, image_url, tags, metadata, type
    FROM cards
    WHERE id = $1
    """

    case Repo.query_maps(sql, [card_id]) do
      {:ok, [card]} -> {:ok, card}
      {:ok, []} -> {:error, "Card #{card_id} not found"}
      {:error, err} -> {:error, "DB error: #{inspect(err)}"}
    end
  end

  defp set_stage(card_id, stage, run_id) do
    # Always fetch fresh metadata to avoid stale overwrites (fixes critical bug #6)
    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        COALESCE(metadata, '{}'::jsonb),
        '{enrichmentStage}', $2::jsonb
      ),
      '{processing}', 'true'::jsonb
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, Jason.encode!(stage)]) do
      {:ok, _} ->
        trace_event(card_id, run_id, %{
          "stage" => stage,
          "status" => "entered"
        })

        :ok

      {:error, err} ->
        {:error, "Failed to set stage: #{inspect(err)}"}
    end
  end

  defp maybe_scrape(card_id, %{"content" => content}, run_id)
       when is_binary(content) and content != "" do
    trace_event(card_id, run_id, %{
      "stage" => "scrape",
      "status" => "reused-existing-content",
      "details" => %{"contentLength" => String.length(content)}
    })

    {:ok, content}
  end

  defp maybe_scrape(card_id, %{"url" => url}, run_id) when is_binary(url) and url != "" do
    trace_event(card_id, run_id, %{
      "stage" => "scrape",
      "status" => "fetching-url",
      "details" => %{"url" => url}
    })

    case Scraper.scrape(url) do
      {:ok, content} ->
        trace_event(card_id, run_id, %{
          "stage" => "scrape",
          "status" => "fetched",
          "details" => %{
            "url" => url,
            "contentLength" => if(is_binary(content), do: String.length(content), else: 0)
          }
        })

        {:ok, content}

      {:error, reason} ->
        trace_event(card_id, run_id, %{
          "stage" => "scrape",
          "status" => "failed",
          "details" => %{"url" => url, "reason" => reason}
        })

        {:error, reason}
    end
  end

  defp maybe_scrape(card_id, _card, run_id) do
    trace_event(card_id, run_id, %{
      "stage" => "scrape",
      "status" => "skipped",
      "details" => %{"reason" => "no-content-and-no-url"}
    })

    {:ok, nil}
  end

  # Map snake_case DB columns to the keys the classifier expects
  defp normalize_card(card) do
    card
    |> Map.put("imageUrl", card["image_url"])
  end

  defp write_enriched(card_id, card, content, classification, runtime) do
    write_enriched_with_retry(card_id, card, content, classification, runtime, 3)
  end

  defp write_enriched_with_retry(card_id, card, content, classification, runtime, retries_left) do
    now = DateTime.utc_now() |> DateTime.to_iso8601()
    summary_text = classification.summary || ""
    tags_source = classification.source || "unknown"
    provenance_json = Jason.encode!(classification.provenance || %{})

    contract_json =
      Attention.success_contract(card, content, classification, runtime["attemptCount"])
      |> Jason.encode!()

    quality_gate_json =
      case classification.provenance do
        %{"qualityGate" => report} -> Jason.encode!(report)
        _ -> Jason.encode!(%{})
      end

    sql = """
    UPDATE cards
    SET
      tags = $2::text[],
      type = $3,
      metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
        'processing', false,
        'enrichmentStage', 'complete',
        'enrichedAt', $4::text,
        'summary', $5::text,
        'tagsSource', $6::text,
        'enrichmentSource', 'elixir',
        'classificationProvenance', $7::jsonb,
        'tagDiagnostics', $8::jsonb,
        'enrichmentContract', $9::jsonb
      )
    WHERE id = $1
    """

    case Repo.query(sql, [
           card_id,
           classification.tags,
           classification.type,
           now,
           summary_text,
           tags_source,
           provenance_json,
           quality_gate_json,
           contract_json
         ]) do
      {:ok, _} ->
        Repo.query("NOTIFY card_enriched, '#{safe_id(card_id)}'", [])

        trace_event(card_id, runtime["runId"], %{
          "stage" => "write",
          "status" => "complete",
          "details" => %{
            "type" => classification.type,
            "tagsCount" => length(classification.tags || []),
            "summaryPresent" => summary_text != "",
            "tagsSource" => tags_source,
            "recoveredTags" =>
              match?(%{"qualityGate" => %{"recovered" => true}}, classification.provenance)
          }
        })

        Trace.finish_run(card_id, "complete", %{
          "type" => classification.type,
          "tagsCount" => length(classification.tags || []),
          "source" => tags_source
        })

        :ok

      {:error, err} when retries_left > 0 ->
        Logger.warning(
          "[Worker] DB write failed, retrying (#{retries_left} left): #{inspect(err)}"
        )

        Process.sleep(1000 * (4 - retries_left))

        write_enriched_with_retry(
          card_id,
          card,
          content,
          classification,
          runtime,
          retries_left - 1
        )

      {:error, err} ->
        {:error, "Failed to write enriched data after retries: #{inspect(err)}"}
    end
  end

  defp apply_fallback(card_id, failure) do
    error_msg =
      case failure do
        %{reason: reason} when is_binary(reason) -> reason
        %{reason: reason} -> inspect(reason)
        reason when is_binary(reason) -> reason
        reason -> inspect(reason)
      end

    now = DateTime.utc_now() |> DateTime.to_iso8601()

    sql = """
    UPDATE cards
    SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
      'processing', false,
      'enrichmentStage', 'failed',
      'enrichmentError', $2::text,
      'enrichmentFailedAt', $3::text
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, error_msg, now]) do
      {:ok, _} ->
        Trace.finish_run(card_id, "failed", %{"reason" => error_msg})
        handle_post_failure(card_id, failure, error_msg)
        Logger.info("[Worker] Fallback applied for card #{card_id}")

      {:error, err} ->
        Logger.error(
          "[Worker] CRITICAL: Failed to apply fallback for card #{safe_id(card_id)}: #{inspect(err)}"
        )
    end
  end

  # Format binary UUIDs safely for logging (Postgrex returns 16-byte binaries)
  defp safe_id(id) when is_binary(id) and byte_size(id) == 16 do
    Base.encode16(id, case: :lower)
    |> String.replace(~r/(.{8})(.{4})(.{4})(.{4})(.{12})/, "\\1-\\2-\\3-\\4-\\5")
  end

  defp safe_id(id) when is_binary(id), do: id
  defp safe_id(id), do: inspect(id)

  defp start_trace(card_id, card) do
    mode =
      case card["metadata"] do
        %{"enrichmentRequestedMode" => "replay"} -> "replay"
        _ -> "automatic"
      end

    details = %{
      "mode" => mode,
      "url" => card["url"],
      "hasContent" => is_binary(card["content"]) and card["content"] != ""
    }

    case Trace.start_run(card_id, mode, details) do
      {:ok, runtime} ->
        runtime

      {:error, reason} ->
        Logger.warning("[Worker] Failed to start trace for #{safe_id(card_id)}: #{reason}")
        %{"runId" => nil, "attemptCount" => 1, "mode" => mode}
    end
  end

  defp trace_classification(card_id, run_id, classification) do
    trace_event(card_id, run_id, %{
      "stage" => "classification",
      "status" => "completed",
      "details" => %{
        "type" => classification.type,
        "tagsCount" => length(classification.tags || []),
        "source" => classification.source || "unknown"
      }
    })

    :ok
  end

  defp trace_quality_gate(card_id, run_id, classification) do
    quality_gate =
      case classification.provenance do
        %{"qualityGate" => report} -> report
        _ -> %{}
      end

    trace_event(card_id, run_id, %{
      "stage" => "quality-gate",
      "status" => "completed",
      "details" => quality_gate
    })

    :ok
  end

  defp trace_event(_card_id, nil, _event), do: :ok

  defp trace_event(card_id, _run_id, event) do
    case Trace.append_event(card_id, event) do
      :ok ->
        :ok

      {:error, reason} ->
        Logger.warning("[Worker] Failed to append trace event for #{safe_id(card_id)}: #{reason}")
        :ok
    end
  end

  defp handle_post_success(card_id, card, content, classification, run_id, attempt_count) do
    contract = Attention.success_contract(card, content, classification, attempt_count)
    retry_plan = build_retry_plan(classification, attempt_count)

    with :ok <- persist_contract(card_id, contract),
         :ok <-
           emit_attention(
             card_id,
             run_id,
             Attention.success_events(classification, contract),
             retry_plan
           ),
         :ok <- maybe_schedule_retry(card_id, run_id, retry_plan) do
      :ok
    end
  end

  defp handle_post_failure(card_id, failure, error_msg) do
    with {:ok, diagnostics} <- Trace.fetch_diagnostics(card_id) do
      attempt_count =
        case diagnostics do
          %{"enrichment_lifecycle" => %{"attemptCount" => value}} when is_integer(value) ->
            value

          %{"enrichment_lifecycle" => %{"attemptCount" => value}} when is_binary(value) ->
            case Integer.parse(value) do
              {parsed, ""} -> parsed
              _ -> 1
            end

          _ ->
            1
        end

      card = %{
        "url" => diagnostics["url"],
        "title" => diagnostics["title"],
        "tags" => diagnostics["tags"]
      }

      contract = Attention.failure_contract(card, error_msg, attempt_count)

      retry_plan =
        Attention.retry_plan(Attention.failure_event(error_msg, contract), attempt_count)

      persist_contract(card_id, contract)
      emit_attention(card_id, nil, [Attention.failure_event(error_msg, contract)], retry_plan)
      maybe_schedule_retry(card_id, nil, retry_plan)
    else
      {:error, reason} ->
        Logger.warning(
          "[Worker] Failed to finalize failure diagnostics for #{safe_id(card_id)}: #{inspect(reason)}"
        )

        :ok
    end

    case failure do
      %{reason: reason} -> {:error, reason}
      _ -> :ok
    end
  end

  defp persist_contract(card_id, contract) do
    case Trace.store_contract(card_id, contract) do
      :ok ->
        :ok

      {:error, reason} ->
        Logger.warning("[Worker] Failed to store contract for #{safe_id(card_id)}: #{reason}")
        :ok
    end
  end

  defp emit_attention(_card_id, _run_id, [], _retry_plan), do: :ok

  defp emit_attention(card_id, run_id, events, retry_plan) do
    Enum.each(events, fn event ->
      enriched_event =
        event
        |> maybe_attach_retry(retry_plan)
        |> put_notification_result(card_id)

      trace_event(card_id, run_id, %{
        "stage" => "attention",
        "status" => enriched_event["code"],
        "details" => %{
          "severity" => enriched_event["severity"],
          "retryable" => enriched_event["retryable"]
        }
      })

      case Trace.append_attention(card_id, enriched_event) do
        :ok ->
          :ok

        {:error, reason} ->
          Logger.warning("[Worker] Failed to append attention for #{safe_id(card_id)}: #{reason}")
      end
    end)

    :ok
  end

  defp build_retry_plan(classification, attempt_count) do
    classification
    |> Attention.success_events(%{})
    |> Enum.find_value(fn event -> Attention.retry_plan(event, attempt_count) end)
  end

  defp maybe_schedule_retry(_card_id, _run_id, nil), do: :ok

  defp maybe_schedule_retry(card_id, run_id, retry_plan) do
    trace_event(card_id, run_id, %{
      "stage" => "auto-retry",
      "status" => "scheduled",
      "details" => retry_plan
    })

    case Trace.record_retry(card_id, retry_plan) do
      :ok ->
        Task.start(fn ->
          Process.sleep(retry_plan["delayMs"] || 0)
          MymindEnrichment.Pipeline.Producer.enqueue(card_id)
        end)

        :ok

      {:error, reason} ->
        Logger.warning("[Worker] Failed to record retry for #{safe_id(card_id)}: #{reason}")
        :ok
    end
  end

  defp maybe_attach_retry(event, nil), do: event
  defp maybe_attach_retry(event, retry_plan), do: Map.put(event, "retryPlan", retry_plan)

  defp put_notification_result(event, card_id) do
    details = %{
      cardId: safe_id(card_id),
      contract: event["contract"],
      retryPlan: event["retryPlan"]
    }

    result =
      case Notifier.notify(card_id, event, details) do
        {:ok, notification} -> Map.put(notification, :status, "ok")
        {:error, notification} -> Map.put(notification, :status, "error")
      end

    Map.put(event, "notification", stringify_keys(result))
  end

  defp stringify_keys(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end
end

defmodule MymindEnrichment.Pipeline.Trace do
  @moduledoc """
  Persists a compact per-run enrichment trace into card metadata so the
  sidecar can explain which route ran, which stages executed, and why a
  replay or failure occurred.
  """

  alias MymindEnrichment.Repo

  def start_run(card_id, mode, details \\ %{}) do
    run_id = build_run_id()
    now = now_iso8601()

    trace = %{
      "runId" => run_id,
      "route" => "phoenix-sidecar",
      "mode" => mode,
      "status" => "running",
      "startedAt" => now,
      "events" => [
        %{
          "stage" => "worker",
          "status" => "started",
          "at" => now,
          "details" => details
        }
      ]
    }

    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              (COALESCE(metadata, '{}'::jsonb)
                - 'enrichmentRequestedMode'
                - 'enrichmentReplayRequestedAt'
                - 'enrichmentReplayRequestedBy'
                - 'enrichmentRetryReason'
                - 'enrichmentRetryDelayMs'),
              '{enrichmentTrace}',
              $2::jsonb,
              true
            ),
            '{enrichmentLifecycle,attemptCount}',
            to_jsonb(COALESCE((metadata->'enrichmentLifecycle'->>'attemptCount')::int, 0) + 1),
            true
          ),
          '{enrichmentLifecycle,lastMode}',
          to_jsonb($3::text),
          true
        ),
        '{enrichmentLifecycle,lastStartedAt}',
        to_jsonb($4::text),
        true
      ),
      '{enrichmentLifecycle,lastRunId}',
      to_jsonb($5::text),
      true
    )
    WHERE id = $1
    RETURNING COALESCE((metadata->'enrichmentLifecycle'->>'attemptCount')::int, 0) AS attempt_count
    """

    case Repo.query_maps(sql, [card_id, Jason.encode!(trace), mode, now, run_id]) do
      {:ok, [%{"attempt_count" => attempt_count}]} ->
        {:ok, %{"runId" => run_id, "attemptCount" => attempt_count, "mode" => mode}}

      {:error, err} ->
        {:error, "Failed to start trace: #{inspect(err)}"}

      _ ->
        {:error, "Failed to start trace: missing attempt count"}
    end
  end

  def append_event(card_id, event) when is_map(event) do
    event_payload = Jason.encode!([Map.put_new(event, "at", now_iso8601())])

    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      COALESCE(metadata, '{}'::jsonb),
      '{enrichmentTrace,events}',
      COALESCE(metadata->'enrichmentTrace'->'events', '[]'::jsonb) || $2::jsonb,
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, event_payload]) do
      {:ok, _} -> :ok
      {:error, err} -> {:error, "Failed to append trace event: #{inspect(err)}"}
    end
  end

  def finish_run(card_id, status, details \\ %{}) do
    now = now_iso8601()
    result = Jason.encode!(details)

    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(
              COALESCE(metadata, '{}'::jsonb),
              '{enrichmentTrace,status}',
              to_jsonb($2::text),
              true
            ),
            '{enrichmentTrace,finishedAt}',
            to_jsonb($3::text),
            true
          ),
          '{enrichmentLifecycle,lastFinishedAt}',
          to_jsonb($3::text),
          true
        ),
        '{enrichmentLifecycle,lastStatus}',
        to_jsonb($2::text),
        true
      ),
      '{enrichmentTrace,result}',
      $4::jsonb,
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, status, now, result]) do
      {:ok, _} -> :ok
      {:error, err} -> {:error, "Failed to finish trace: #{inspect(err)}"}
    end
  end

  def store_contract(card_id, contract) when is_map(contract) do
    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      COALESCE(metadata, '{}'::jsonb),
      '{enrichmentContract}',
      $2::jsonb,
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, Jason.encode!(contract)]) do
      {:ok, _} -> :ok
      {:error, err} -> {:error, "Failed to store enrichment contract: #{inspect(err)}"}
    end
  end

  def append_attention(card_id, event) when is_map(event) do
    event_payload = Jason.encode!([Map.put_new(event, "at", now_iso8601())])

    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        jsonb_set(
          COALESCE(metadata, '{}'::jsonb),
          '{enrichmentAttention,events}',
          COALESCE(metadata->'enrichmentAttention'->'events', '[]'::jsonb) || $2::jsonb,
          true
        ),
        '{enrichmentAttention,latest}',
        ($2::jsonb->0),
        true
      ),
      '{enrichmentAttention,count}',
      to_jsonb(COALESCE((metadata->'enrichmentAttention'->>'count')::int, 0) + 1),
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, event_payload]) do
      {:ok, _} -> :ok
      {:error, err} -> {:error, "Failed to append attention event: #{inspect(err)}"}
    end
  end

  def record_retry(card_id, retry_plan) when is_map(retry_plan) do
    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        jsonb_set(
          jsonb_set(
            COALESCE(metadata, '{}'::jsonb),
            '{enrichmentLifecycle,lastRetryPlan}',
            $2::jsonb,
            true
          ),
          '{enrichmentRequestedMode}',
          to_jsonb($3::text),
          true
        ),
        '{enrichmentRetryReason}',
        to_jsonb($4::text),
        true
      ),
      '{enrichmentRetryDelayMs}',
      to_jsonb($5::int),
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [
           card_id,
           Jason.encode!(retry_plan),
           retry_plan["mode"] || "replay",
           retry_plan["reason"] || "unknown",
           retry_plan["delayMs"] || 0
         ]) do
      {:ok, _} -> :ok
      {:error, err} -> {:error, "Failed to record retry plan: #{inspect(err)}"}
    end
  end

  def request_replay(card_id, requested_by \\ "api") do
    now = now_iso8601()

    sql = """
    UPDATE cards
    SET metadata = jsonb_set(
      jsonb_set(
        jsonb_set(
          COALESCE(metadata, '{}'::jsonb),
          '{enrichmentRequestedMode}',
          to_jsonb('replay'::text),
          true
        ),
        '{enrichmentReplayRequestedAt}',
        to_jsonb($2::text),
        true
      ),
      '{enrichmentReplayRequestedBy}',
      to_jsonb($3::text),
      true
    )
    WHERE id = $1
    """

    case Repo.query(sql, [card_id, now, requested_by]) do
      {:ok, %Postgrex.Result{num_rows: 1}} -> :ok
      {:ok, %Postgrex.Result{num_rows: 0}} -> {:error, :not_found}
      {:error, err} -> {:error, "Failed to mark replay request: #{inspect(err)}"}
    end
  end

  def fetch_diagnostics(card_id) do
    sql = """
    SELECT
      id,
      title,
      url,
      tags,
      metadata->>'enrichmentStage' AS enrichment_stage,
      metadata->>'enrichmentError' AS enrichment_error,
      metadata->>'tagsSource' AS tags_source,
      metadata->'enrichmentTrace' AS enrichment_trace,
      metadata->'enrichmentDispatcher' AS enrichment_dispatcher,
      metadata->'classificationProvenance' AS classification_provenance,
      metadata->'tagDiagnostics' AS tag_diagnostics,
      metadata->'enrichmentLifecycle' AS enrichment_lifecycle,
      metadata->'enrichmentContract' AS enrichment_contract,
      metadata->'enrichmentAttention' AS enrichment_attention
    FROM cards
    WHERE id = $1
    LIMIT 1
    """

    case Repo.query_maps(sql, [card_id]) do
      {:ok, [row]} -> {:ok, row}
      {:ok, []} -> {:error, :not_found}
      {:error, err} -> {:error, "Failed to fetch diagnostics: #{inspect(err)}"}
    end
  end

  defp build_run_id do
    "#{System.system_time(:millisecond)}-#{System.unique_integer([:positive, :monotonic])}"
  end

  defp now_iso8601 do
    DateTime.utc_now() |> DateTime.to_iso8601()
  end
end

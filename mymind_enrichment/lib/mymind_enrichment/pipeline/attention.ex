defmodule MymindEnrichment.Pipeline.Attention do
  @moduledoc """
  Builds deterministic lifecycle and incident payloads for enrichment runs.

  The worker uses these payloads to:
  - persist a compact contract snapshot for each run
  - flag degraded outputs as attention-worthy incidents
  - decide whether a bounded auto-retry is justified
  """

  alias MymindEnrichment.Pipeline.Classifier.Classification

  @default_retry_limit 2
  @default_retry_delay_ms 15_000

  def success_contract(card, content, %Classification{} = classification, attempt_count) do
    recovered? = recovered_tags?(classification)
    attempts = provenance_attempts(classification.provenance)
    issues = success_issues(classification, recovered?)

    %{
      "status" => "complete",
      "route" => "phoenix-sidecar",
      "attemptCount" => attempt_count,
      "source" => classification.source || "unknown",
      "type" => classification.type,
      "url" => card["url"],
      "title" => classification.title || card["title"],
      "titlePresent" => present?(classification.title || card["title"]),
      "summaryPresent" => present?(classification.summary),
      "tagsCount" => length(classification.tags || []),
      "recoveredTags" => recovered?,
      "contentLength" => content_length(content || card["content"]),
      "imagePresent" => present?(card["imageUrl"] || card["image_url"]),
      "modelAttempts" => attempts,
      "issues" => issues
    }
  end

  def failure_contract(card, reason, attempt_count) do
    error_message = if is_binary(reason), do: reason, else: inspect(reason)

    %{
      "status" => "failed",
      "route" => "phoenix-sidecar",
      "attemptCount" => attempt_count,
      "url" => card["url"],
      "title" => card["title"],
      "titlePresent" => present?(card["title"]),
      "summaryPresent" => false,
      "tagsCount" => length(card["tags"] || []),
      "contentLength" => content_length(card["content"]),
      "imagePresent" => present?(card["imageUrl"] || card["image_url"]),
      "issues" => [failure_code(error_message)],
      "failure" => %{
        "code" => failure_code(error_message),
        "reason" => error_message,
        "retryable" => retryable_failure?(error_message)
      }
    }
  end

  def success_events(%Classification{} = classification, contract) do
    []
    |> maybe_add_event(recovered_tags?(classification), %{
      "code" => "tags.recovered",
      "severity" => "warning",
      "summary" => "Recovered tags heuristically after the model output collapsed",
      "retryable" => true
    })
    |> maybe_add_event(classification.source == "fallback", %{
      "code" => "classification.fallback",
      "severity" => "warning",
      "summary" => "Classifier fell back to deterministic heuristics",
      "retryable" => true
    })
    |> Enum.map(&Map.put(&1, "contract", contract))
  end

  def failure_event(reason, contract) do
    error_message = if is_binary(reason), do: reason, else: inspect(reason)

    %{
      "code" => failure_code(error_message),
      "severity" => "error",
      "summary" => "Enrichment pipeline failed before producing a stable output",
      "retryable" => retryable_failure?(error_message),
      "contract" => contract
    }
  end

  def retry_plan(%{"retryable" => true, "code" => code}, attempt_count) do
    if attempt_count < retry_limit() do
      %{
        "mode" => "replay",
        "reason" => code,
        "delayMs" => retry_delay_ms(attempt_count),
        "attemptNumber" => attempt_count + 1
      }
    else
      nil
    end
  end

  def retry_plan(_, _attempt_count), do: nil

  def recovered_tags?(%Classification{provenance: %{"qualityGate" => %{"recovered" => true}}}),
    do: true

  def recovered_tags?(_classification), do: false

  def failure_code(reason) when is_binary(reason) do
    normalized = String.downcase(reason)

    cond do
      String.contains?(normalized, "timeout") -> "pipeline.timeout"
      String.contains?(normalized, "api error 5") -> "provider.http_5xx"
      String.contains?(normalized, "api request failed") -> "provider.request_failed"
      String.contains?(normalized, "not set") -> "provider.misconfigured"
      String.contains?(normalized, "not found") -> "card.not_found"
      String.contains?(normalized, "failed to write") -> "storage.write_failed"
      String.contains?(normalized, "db error") -> "storage.read_failed"
      true -> "pipeline.failed"
    end
  end

  def retryable_failure?(reason) when is_binary(reason) do
    normalized = String.downcase(reason)

    String.contains?(normalized, "timeout") or
      String.contains?(normalized, "api error 5") or
      String.contains?(normalized, "api request failed") or
      String.contains?(normalized, "worker crashed")
  end

  def retryable_failure?(_reason), do: false

  defp success_issues(classification, recovered?) do
    []
    |> maybe_add_issue(recovered?, "tags.recovered")
    |> maybe_add_issue(classification.source == "fallback", "classification.fallback")
  end

  defp provenance_attempts(%{"attempts" => attempts}) when is_list(attempts), do: length(attempts)
  defp provenance_attempts(_), do: 0

  defp content_length(value) when is_binary(value), do: String.length(value)
  defp content_length(_), do: 0

  defp present?(value) when is_binary(value), do: String.trim(value) != ""
  defp present?(value) when is_list(value), do: value != []
  defp present?(value), do: not is_nil(value)

  defp retry_limit do
    case Integer.parse(System.get_env("ENRICHMENT_AUTO_RETRY_LIMIT", "#{@default_retry_limit}")) do
      {value, ""} when value >= 0 -> value
      _ -> @default_retry_limit
    end
  end

  defp retry_delay_ms(attempt_count) do
    base_delay =
      case Integer.parse(
             System.get_env("ENRICHMENT_AUTO_RETRY_DELAY_MS", "#{@default_retry_delay_ms}")
           ) do
        {value, ""} when value > 0 -> value
        _ -> @default_retry_delay_ms
      end

    base_delay * max(1, attempt_count)
  end

  defp maybe_add_event(events, true, event), do: events ++ [event]
  defp maybe_add_event(events, false, _event), do: events

  defp maybe_add_issue(issues, true, code), do: issues ++ [code]
  defp maybe_add_issue(issues, false, _code), do: issues
end

defmodule MymindEnrichment.Pipeline.Notifier do
  @moduledoc """
  Emits enrichment incidents to telemetry, Sentry, and an optional webhook.

  The webhook is intentionally optional so the pipeline remains functional
  without external alerting infrastructure.
  """

  require Logger

  @timeout_ms 5_000

  def notify(card_id, event, details \\ %{}) when is_map(event) do
    event = Map.put_new(event, "cardId", safe_card_id(card_id))

    :telemetry.execute(
      [:enrichment, :attention],
      %{count: 1},
      %{
        code: event["code"] || "unknown",
        severity: event["severity"] || "warning",
        card_id: card_id
      }
    )

    Sentry.capture_message("Enrichment attention: #{event["code"] || "unknown"}",
      extra: %{
        card_id: safe_card_id(card_id),
        event: event,
        details: details
      },
      level: sentry_level(event["severity"])
    )

    maybe_post_webhook(event, details)
  end

  defp maybe_post_webhook(event, details) do
    case System.get_env("ENRICHMENT_ALERT_WEBHOOK_URL") do
      nil ->
        {:ok, %{delivered: false, channel: "sentry"}}

      "" ->
        {:ok, %{delivered: false, channel: "sentry"}}

      url ->
        body =
          %{
            event: event,
            details: details
          }
          |> Jason.encode!()

        request =
          Finch.build(:post, url, [{"Content-Type", "application/json"}], body)

        case Finch.request(request, MymindEnrichment.Finch, receive_timeout: @timeout_ms) do
          {:ok, %Finch.Response{status: status}} when status in 200..299 ->
            {:ok, %{delivered: true, channel: "webhook", status: status}}

          {:ok, %Finch.Response{status: status, body: response_body}} ->
            Logger.warning(
              "[Notifier] Attention webhook failed with status #{status}: #{String.slice(response_body, 0, 200)}"
            )

            {:error, %{delivered: false, channel: "webhook", status: status}}

          {:error, reason} ->
            Logger.warning("[Notifier] Attention webhook request failed: #{inspect(reason)}")
            {:error, %{delivered: false, channel: "webhook", reason: inspect(reason)}}
        end
    end
  end

  defp sentry_level("error"), do: :error
  defp sentry_level("critical"), do: :fatal
  defp sentry_level(_), do: :warning

  defp safe_card_id(card_id) when is_binary(card_id) and byte_size(card_id) == 16 do
    Base.encode16(card_id, case: :lower)
    |> String.replace(~r/(.{8})(.{4})(.{4})(.{4})(.{12})/, "\\1-\\2-\\3-\\4-\\5")
  end

  defp safe_card_id(card_id), do: to_string(card_id)
end

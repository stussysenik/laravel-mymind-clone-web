defmodule MymindEnrichmentWeb.EnrichController do
  use MymindEnrichmentWeb, :controller

  alias MymindEnrichment.Application
  alias MymindEnrichment.Pipeline.Trace

  def enrich(conn, %{"card_id" => card_id}) do
    cond do
      not authorized?(conn) ->
        conn
        |> put_status(:unauthorized)
        |> json(%{status: "unauthorized"})

      Application.background_enrichment_enabled?() ->
      MymindEnrichment.Pipeline.Producer.enqueue(card_id)
      json(conn, %{status: "queued", card_id: card_id})

      true ->
        conn
        |> put_status(:service_unavailable)
        |> json(%{
          status: "disabled",
          card_id: card_id,
          message: "Background enrichment is disabled in DSPy sidecar mode"
        })
    end
  end

  def replay(conn, %{"card_id" => card_id}) do
    cond do
      not authorized?(conn) ->
        conn
        |> put_status(:unauthorized)
        |> json(%{status: "unauthorized"})

      not Application.background_enrichment_enabled?() ->
        conn
        |> put_status(:service_unavailable)
        |> json(%{
          status: "disabled",
          card_id: card_id,
          message: "Background enrichment is disabled in DSPy sidecar mode"
        })

      true ->
        case Trace.request_replay(card_id) do
          :ok ->
            MymindEnrichment.Pipeline.Producer.enqueue(card_id)
            json(conn, %{status: "queued", card_id: card_id, mode: "replay"})

          {:error, :not_found} ->
            conn
            |> put_status(:not_found)
            |> json(%{status: "not_found", card_id: card_id})

          {:error, reason} ->
            conn
            |> put_status(:internal_server_error)
            |> json(%{status: "error", card_id: card_id, message: reason})
        end
    end
  end

  def diagnostics(conn, %{"card_id" => card_id}) do
    cond do
      not authorized?(conn) ->
        conn
        |> put_status(:unauthorized)
        |> json(%{status: "unauthorized"})

      not Application.background_enrichment_enabled?() ->
        conn
        |> put_status(:service_unavailable)
        |> json(%{
          status: "disabled",
          card_id: card_id,
          message: "Background enrichment is disabled in DSPy sidecar mode"
        })

      true ->
        case Trace.fetch_diagnostics(card_id) do
          {:ok, diagnostics} ->
            json(conn, %{status: "ok", card_id: card_id, diagnostics: diagnostics})

          {:error, :not_found} ->
            conn
            |> put_status(:not_found)
            |> json(%{status: "not_found", card_id: card_id})

          {:error, reason} ->
            conn
            |> put_status(:internal_server_error)
            |> json(%{status: "error", card_id: card_id, message: reason})
        end
    end
  end

  defp authorized?(conn) do
    case System.get_env("ENRICHMENT_API_TOKEN") do
      nil -> true
      "" -> true
      expected ->
        case get_req_header(conn, "x-enrichment-token") do
          [provided] -> provided == expected
          _ -> false
        end
    end
  end
end

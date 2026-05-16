defmodule MymindEnrichmentWeb.StatsController do
  use MymindEnrichmentWeb, :controller

  alias MymindEnrichment.Application

  def index(conn, _params) do
    if Application.background_enrichment_enabled?() do
      stats =
        case MymindEnrichment.Repo.query_maps("""
               SELECT
                 metadata->>'tagsSource' as source,
                 metadata->>'enrichmentStage' as stage,
                 COUNT(*) as count
               FROM cards
               WHERE metadata IS NOT NULL
               GROUP BY source, stage
               ORDER BY count DESC
             """) do
          {:ok, rows} -> rows
          {:error, _} -> []
        end

      attention_items =
        case MymindEnrichment.Repo.query_maps("""
               SELECT
                 id,
                 title,
                 url,
                 metadata->>'enrichmentStage' AS stage,
                 metadata->>'tagsSource' AS tags_source,
                 metadata->>'enrichmentError' AS enrichment_error,
                 COALESCE(metadata->'tagDiagnostics'->>'recovered', 'false') AS recovered,
                 metadata->'enrichmentAttention'->'latest'->>'code' AS attention_code,
                 COALESCE(metadata->'enrichmentLifecycle'->>'attemptCount', '0') AS attempt_count,
                 metadata->>'enrichmentRetryReason' AS retry_reason,
                 metadata->'enrichmentContract'->'issues' AS issues
               FROM cards
               WHERE
                 metadata->>'enrichmentStage' = 'failed'
                 OR metadata->>'tagsSource' = 'fallback'
                 OR COALESCE(metadata->'tagDiagnostics'->>'recovered', 'false') = 'true'
               ORDER BY updated_at DESC
               LIMIT 20
             """) do
          {:ok, rows} -> rows
          {:error, _} -> []
        end

      json(conn, %{
        pipeline_stats: stats,
        attention_items: attention_items,
        pending_retries:
          Enum.count(attention_items, fn item ->
            is_binary(item["retry_reason"]) and item["retry_reason"] != ""
          end),
        background_enrichment: true
      })
    else
      json(conn, %{
        pipeline_stats: [],
        attention_items: [],
        pending_retries: 0,
        background_enrichment: false
      })
    end
  end
end

defmodule MymindEnrichment.Pipeline.AttentionTest do
  use ExUnit.Case, async: true

  alias MymindEnrichment.Pipeline.Attention
  alias MymindEnrichment.Pipeline.Classifier.Classification

  test "success contract records degraded fallback outputs and proposes retry" do
    classification = %Classification{
      type: "article",
      title: "Example Domain",
      tags: ["reference", "editorial"],
      summary: "A stable one-line summary.",
      source: "fallback",
      provenance: %{
        "attempts" => [
          %{"stage" => "nim", "status" => "error"},
          %{"stage" => "glm", "status" => "error"}
        ],
        "qualityGate" => %{"recovered" => true}
      }
    }

    contract =
      Attention.success_contract(
        %{"url" => "https://example.com/post", "title" => "", "imageUrl" => nil},
        "Example content body",
        classification,
        1
      )

    assert contract["recoveredTags"] == true
    assert contract["source"] == "fallback"
    assert contract["issues"] == ["tags.recovered", "classification.fallback"]
    assert contract["modelAttempts"] == 2

    [first_event | _rest] = Attention.success_events(classification, contract)
    retry_plan = Attention.retry_plan(first_event, contract["attemptCount"])

    assert retry_plan["mode"] == "replay"
    assert retry_plan["attemptNumber"] == 2
  end

  test "failure event distinguishes retryable timeouts from hard failures" do
    timeout_contract =
      Attention.failure_contract(
        %{"url" => "https://example.com", "title" => "Example"},
        "Pipeline timeout after 120000ms",
        1
      )

    timeout_event = Attention.failure_event("Pipeline timeout after 120000ms", timeout_contract)

    assert timeout_event["code"] == "pipeline.timeout"
    assert timeout_event["retryable"] == true
    assert Attention.retry_plan(timeout_event, 1)["reason"] == "pipeline.timeout"

    hard_contract =
      Attention.failure_contract(
        %{"url" => "https://example.com", "title" => "Example"},
        "NIM_API_KEY not set",
        1
      )

    hard_event = Attention.failure_event("NIM_API_KEY not set", hard_contract)

    assert hard_event["code"] == "provider.misconfigured"
    assert hard_event["retryable"] == false
    assert Attention.retry_plan(hard_event, 1) == nil
  end
end

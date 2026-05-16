defmodule MymindEnrichment.Pipeline.QualityGateTest do
  use ExUnit.Case, async: true

  alias MymindEnrichment.Pipeline.Classifier.Classification
  alias MymindEnrichment.Pipeline.QualityGate

  test "recovers deterministic tags when all model tags are blocked" do
    classification = %Classification{
      type: "article",
      title: "Instagram Post",
      tags: ["instagram", "website", "link"],
      summary: "Fallback summary",
      platform: "instagram",
      source: "fallback",
      provenance: %{"source" => "fallback"}
    }

    assert {:ok, validated} =
             QualityGate.validate("card-1", classification, %{
               "url" => "https://example.com/articles/beam-supervision-patterns",
               "title" => "BEAM supervision patterns for resilient pipelines",
               "content" =>
                 "A practical walkthrough of OTP supervision trees, retries, traces, and pipeline recovery."
             })

    assert length(validated.tags) >= 2
    assert Enum.any?(validated.tags, &(&1 == "editorial"))
    assert Enum.any?(validated.tags, &(&1 in ["beam", "supervision", "pipelines", "recovery"]))
    assert validated.provenance["qualityGate"]["recovered"] == true
  end

  test "preserves non-generic tags and records quality gate diagnostics" do
    classification = %Classification{
      type: "social",
      title: "Useful post",
      tags: ["beam", "otp", "editorial"],
      summary: "Fallback summary",
      platform: "twitter",
      source: "nim",
      provenance: %{"source" => "nim"}
    }

    assert {:ok, validated} =
             QualityGate.validate("card-2", classification, %{
               "url" => "https://x.com/example/status/1",
               "title" => "Useful post",
               "content" => "Beam and OTP notes"
             })

    assert validated.tags == ["beam", "otp", "editorial"]
    assert validated.provenance["qualityGate"]["recovered"] == false
  end
end

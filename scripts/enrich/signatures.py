"""DSPy signatures for the BYOA enrichment pipeline.

TitleSignature and TitleQualitySignature were extracted unchanged from
scripts/nim_titles.py so existing CLI behavior is preserved. The description
signatures are new in the rewrite-titles-and-verify-descriptions change.
"""

import dspy


class TitleSignature(dspy.Signature):
    """
    You are a smart librarian creating a personalized "save-it-later" memory label.
    Generate a crisp, personalized recall title of EXACTLY 2-4 words.
    Rules:
    - Title case (capitalize main words)
    - No punctuation at the end
    - Aim for "recall value": how would the user remember this in their own mind?
    - Avoid literal source titles; transform them into a concise mnemonic.
    - If the item is a tweet/social post, capture the core "brainrot" or insight.
    - Output ONLY the title — nothing else.
    """
    url: str       = dspy.InputField(desc="Source URL of the saved item")
    content: str   = dspy.InputField(desc="Content snippet, AI summary, or caption (may be empty)")
    tags: str      = dspy.InputField(desc="Comma-separated tags as context (may be empty)")
    card_type: str = dspy.InputField(desc="Card type: article | image | note | social | video | book | product | website")
    title: str     = dspy.OutputField(desc="2-4 word personalized recall label")


class TitleQualitySignature(dspy.Signature):
    """
    Score a proposed title for a saved web item on a 0.0–1.0 scale.
    Score 1.0: specific, 2-4 words, feels like a personalized memory label.
    Score 0.5: too literal, too long, or slightly off-topic.
    Score 0.0: generic, wrong length, or just a copy of the raw source title.
    """
    proposed_title: str = dspy.InputField(desc="The proposed title to score")
    url: str            = dspy.InputField(desc="Source URL for context")
    content: str        = dspy.InputField(desc="Content snippet for context")
    score: float        = dspy.OutputField(desc="Float 0.0–1.0")
    critique: str       = dspy.OutputField(desc="One-sentence critique or confirmation")


class TagSignature(dspy.Signature):
    """
    You are an expert indexer for a polymath's personal encyclopedia (DK Encyclopedia style).
    Generate a high-density set of 8-15 tags that exhaust the creative potential of the resource.
    Rules:
    - Include specific subjects, niche interests, and cross-disciplinary connections.
    - Capture the 'vibe', aesthetic, and emotional resonance.
    - Use interdisciplinary terms (e.g., 'computational-design', 'cybernetics', 'behavioral-economics').
    - Aim for "connection-ready" tags that bridge disparate topics.
    - Output ONLY comma-separated tags.
    """
    url: str       = dspy.InputField(desc="Source URL")
    content: str   = dspy.InputField(desc="Content snippet or caption")
    title: str     = dspy.InputField(desc="Personalized recall title")
    card_type: str = dspy.InputField(desc="Card type")
    tags: str      = dspy.OutputField(desc="8-15 comma-separated tags")


class TagQualitySignature(dspy.Signature):
    """
    Score a set of tags for "Polymath Indexing" quality on a 0.0–1.0 scale.
    Score 1.0: 8-15 tags, specific, interdisciplinary, captures vibe, high connection potential.
    Score 0.5: too few tags, too literal, or missing the broader context.
    Score 0.0: generic, repetitive, or duplicates card type/title without adding value.
    """
    tags: str           = dspy.InputField(desc="The proposed tags to score")
    url: str            = dspy.InputField(desc="Source URL for context")
    content: str        = dspy.InputField(desc="Content snippet for context")
    title: str          = dspy.InputField(desc="Card title for context")
    score: float        = dspy.OutputField(desc="Float 0.0–1.0")
    critique: str       = dspy.OutputField(desc="One-sentence critique or confirmation")


class DescriptionSignature(dspy.Signature):
    """
    You are a neutral editorial assistant writing a short description for a
    saved web item. Produce 1-2 present-tense sentences, max 240 characters,
    describing what the source is about. Do not use quotes. Do not start with
    "This...". Do not editorialize. Be specific, not promotional.
    """
    url: str         = dspy.InputField(desc="Source URL")
    content: str     = dspy.InputField(desc="Raw scraped content or existing summary (may be empty)")
    title: str       = dspy.InputField(desc="Current or proposed title for context")
    card_type: str   = dspy.InputField(desc="Card type")
    description: str = dspy.OutputField(desc="1-2 neutral present-tense sentences, max 240 chars, no quotes")


class DescriptionQualitySignature(dspy.Signature):
    """
    Score an existing description for a saved web item on a 0.0-1.0 scale for
    source fidelity and specificity. Think step by step.
    Score 1.0: faithful to source, specific subject, 1-2 sentences, no fluff.
    Score 0.5: directionally correct but vague or padded.
    Score 0.0: hallucinated, off-topic, parrots the title, or reads like SEO filler.
    """
    proposed_description: str = dspy.InputField(desc="Description to score")
    url: str                  = dspy.InputField(desc="Source URL for context")
    content: str              = dspy.InputField(desc="Raw source content for comparison")
    title: str                = dspy.InputField(desc="Current title for context")
    score: float              = dspy.OutputField(desc="Float 0.0-1.0")
    critique: str             = dspy.OutputField(desc="One-sentence critique grounded in the source")

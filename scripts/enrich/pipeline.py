"""DSPy modules — title + description generation and CoT quality scoring."""

import dspy

from .signatures import (
    DescriptionQualitySignature,
    DescriptionSignature,
    TagQualitySignature,
    TitleQualitySignature,
    TitleSignature,
)


# Heuristic blocklist for tag auditing — kept in sync with api/src/lib/semantic.ts
GENERIC_TAG_BLOCKLIST = {
    "bookmark", "loading", "redirect", "saved", "share", "sharing",
    "site", "update", "website",
}


def _truncate(text: str, limit: int) -> str:
    return text[:limit] + "…" if len(text) > limit else text


class TitlePipeline(dspy.Module):
    """Generates a 3–5 word title and scores it with a CoT critic."""

    def __init__(self) -> None:
        self.generate = dspy.Predict(TitleSignature)
        self.score = dspy.ChainOfThought(TitleQualitySignature)

    def forward(self, card: dict) -> dict:
        url = card.get("url") or ""
        content = _truncate(
            card.get("content") or (card.get("metadata") or {}).get("summary") or "",
            300,
        )
        tags_str = ", ".join(card.get("tags") or [])
        ctype = card.get("type") or "website"

        gen = self.generate(url=url, content=content, tags=tags_str, card_type=ctype)
        raw_title = gen.title.strip().strip('"\'').rstrip(".,!?")

        words = raw_title.split()
        if len(words) > 5:
            raw_title = " ".join(words[:5])
        elif len(words) < 2:
            return {"title": None, "score": 0.0, "critique": "Too short"}

        sc = self.score(proposed_title=raw_title, url=url, content=content)
        try:
            score = float(sc.score)
        except (ValueError, TypeError):
            score = 0.5

        return {"title": raw_title, "score": score, "critique": sc.critique}


class DescriptionPipeline(dspy.Module):
    """Generates and/or critiques a 1–2 sentence description.

    `forward` returns both a generated proposal and an optional score for the
    existing description — the worker decides which to write based on gate
    band.
    """

    def __init__(self) -> None:
        self.generate = dspy.Predict(DescriptionSignature)
        self.score = dspy.ChainOfThought(DescriptionQualitySignature)

    def forward(self, card: dict, existing_description: str | None = None) -> dict:
        url = card.get("url") or ""
        content = _truncate(card.get("content") or "", 1200)
        title = card.get("title") or ""
        ctype = card.get("type") or "website"

        if not content and not title:
            return {
                "description": None,
                "score": 0.0,
                "critique": "Empty source — skipping to avoid hallucination.",
            }

        gen = self.generate(url=url, content=content, title=title, card_type=ctype)
        proposed = (gen.description or "").strip().strip('"\'')
        if len(proposed) > 240:
            proposed = proposed[:240].rsplit(" ", 1)[0] + "…"

        target = existing_description if existing_description else proposed
        if not target:
            return {
                "description": None,
                "score": 0.0,
                "critique": "No description available to score.",
            }

        sc = self.score(
            proposed_description=target,
            url=url,
            content=content,
            title=title,
        )
        try:
            score = float(sc.score)
        except (ValueError, TypeError):
            score = 0.5

        return {
            "description": proposed,
            "score": score,
            "critique": sc.critique,
        }


class TagPipeline(dspy.Module):
    """Generates a high-density set of tags and scores them with a CoT critic."""

    def __init__(self) -> None:
        self.generate = dspy.Predict(TagSignature)
        self.score = dspy.ChainOfThought(TagQualitySignature)

    def forward(self, card: dict, title: str | None = None) -> dict:
        url = card.get("url") or ""
        content = _truncate(card.get("content") or "", 600)
        ctype = card.get("type") or "website"
        title = title or card.get("title") or ""

        gen = self.generate(url=url, content=content, title=title, card_type=ctype)
        raw_tags = gen.tags.strip().strip('"\'').rstrip(".")
        
        # Clean up tags: split by comma, strip whitespace, remove empty
        tags = [t.strip().lower() for t in raw_tags.split(",") if t.strip()]
        
        # Heuristic filtering against blocklist
        filtered_tags = [t for t in tags if t not in GENERIC_TAG_BLOCKLIST and len(t) > 2]
        
        # Ensure at least some tags remain
        if not filtered_tags:
            return {"tags": [], "score": 0.0, "critique": "No useful tags generated"}

        sc = self.score(
            tags=", ".join(filtered_tags),
            url=url,
            content=content,
            title=title
        )
        try:
            score = float(sc.score)
        except (ValueError, TypeError):
            score = 0.5

        return {"tags": filtered_tags, "score": score, "critique": sc.critique}


class TagAuditor(dspy.Module):
    """Evaluates existing tags for Polymath Index quality."""

    def __init__(self) -> None:
        self.evaluate = dspy.ChainOfThought(TagQualitySignature)

    def forward(self, tags: list[str], title: str, url: str, content: str) -> dict:
        tags_str = ", ".join(tags)
        try:
            result = self.evaluate(tags=tags_str, title=title, url=url, content=content)
            return {
                "score": float(result.score),
                "critique": result.critique,
                "source": "dspy",
            }
        except Exception:
            return {"score": 0.5, "critique": "Audit failed", "source": "error"}

"""Pydantic schemas for the enrichment pipeline.
Mirrors api/src/lib/semantic.ts for cross-language consistency.
"""

from typing import List, Optional
from pydantic import BaseModel, Field, HttpUrl, validator
from enum import Enum

class CardType(str, Enum):
    ARTICLE = "article"
    IMAGE = "image"
    NOTE = "note"
    PRODUCT = "product"
    BOOK = "book"
    VIDEO = "video"
    AUDIO = "audio"
    SOCIAL = "social"
    MOVIE = "movie"
    WEBSITE = "website"

class AttentionReason(str, Enum):
    MISSING_VISUAL = "missing_visual_review"
    TITLE_DEGRADED = "title_degraded"
    TAGS_RECOVERED = "tags_recovered"
    SUMMARY_MISSING = "summary_missing"
    WEAK_MEDIA = "weak_media"

class EnrichmentResult(BaseModel):
    """The 'Polymath' output for a single card."""
    title: str = Field(..., min_length=1, max_length=120, description="Personalized recall label (2-4 words)")
    tags: List[str] = Field(..., min_items=3, max_items=15, description="High-density interdisciplinary tags")
    summary: str = Field(..., min_length=1, max_length=500, description="Neutral 1-2 sentence description")
    type: CardType = Field(default=CardType.WEBSITE)
    platform: Optional[str] = None
    attention: List[AttentionReason] = Field(default_factory=list)

    @validator("tags", each_item=True)
    def normalize_tag(cls, v):
        import re
        # Basic normalization to match TS layer
        v = v.lower().strip()
        v = re.sub(r"[^a-z0-9]+", "-", v)
        return v.strip("-")

    @validator("title")
    def validate_title_length(cls, v):
        words = v.split()
        if len(words) > 5:
            # We allow up to 5 for safety, but prompt for 2-4
            return " ".join(words[:5])
        return v

<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class CardResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'userId' => $this->user_id,
            'type' => $this->type,
            'status' => $this->status,
            'title' => $this->title,
            'content' => $this->content,
            'url' => $this->url,
            'imageUrl' => $this->image_url,
            'tags' => $this->tags ?? [],
            'metadata' => $this->metadata ?? [],
            'titleConfidence' => $this->title_confidence,
            'tagConfidence' => $this->tag_confidence,
            'createdAt' => $this->created_at,
            'updatedAt' => $this->updated_at,
            'archivedAt' => $this->archived_at,
            'deletedAt' => $this->deleted_at,
        ];
    }
}

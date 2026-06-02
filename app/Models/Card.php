<?php

namespace App\Models;

use Database\Factories\CardFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Card extends Model
{
    /** @use HasFactory<CardFactory> */
    use HasFactory, HasUuids, SoftDeletes;

    protected $table = 'cards';

    protected $fillable = [
        'user_id',
        'type',
        'title',
        'content',
        'url',
        'image_url',
        'metadata',
        'tags',
        'embedding',
        'title_confidence',
        'description_confidence',
        'title_edited_at',
        'description_edited_at',
        'tag_confidence',
        'tags_edited_at',
        'archived_at',
        'deleted_at',
    ];

    protected $attributes = [
        'metadata' => '{}',
        'tags' => '[]',
    ];

    protected $casts = [
        'metadata' => 'array',
        'tags' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
        'deleted_at' => 'datetime',
        'archived_at' => 'datetime',
        'title_edited_at' => 'datetime',
        'description_edited_at' => 'datetime',
        'tags_edited_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    public function enrichmentReviewItems(): HasMany
    {
        return $this->hasMany(EnrichmentReviewItem::class, 'card_id');
    }

    public function scopeArchived($query)
    {
        return $query->whereNotNull('archived_at')->whereNull('deleted_at');
    }

    public function scopeTrashed($query)
    {
        return $query->whereNotNull('deleted_at');
    }
}

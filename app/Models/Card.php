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
        'status',
        'title',
        'content',
        'url',
        'image_url',
        'idempotency_key',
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

    /**
     * Broadcast a single graduation event whenever a card leaves 'processing'
     * for a terminal status — regardless of which path settled it (enrichment
     * job, failed() handler, or the reconciler sweep). This is the one source
     * of truth for the feed's real-time group -> wall migration.
     */
    protected static function booted(): void
    {
        static::updated(function (Card $card): void {
            if ($card->wasChanged('status')
                && $card->getOriginal('status') === 'processing'
                && in_array($card->status, ['complete', 'incomplete'], true)) {
                \App\Events\CardGraduated::dispatch($card);
            }
        });
    }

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

    /**
     * The protected feed shows only complete cards.
     */
    public function scopeComplete($query)
    {
        return $query->where('status', 'complete');
    }

    /**
     * Single source of truth for card completeness.
     *
     * A card is "complete" when it carries enough metadata to render richly in
     * the protected feed. Notes only need text; every other type needs a title
     * AND an image. This is a pure function of the given attributes — the
     * transient 'processing' state (enrichment in flight) is owned by the write
     * paths, not derived here.
     *
     * @param  array{type?: ?string, title?: ?string, content?: ?string, image_url?: ?string}  $attrs
     * @return 'complete'|'incomplete'
     */
    public static function determineStatus(array $attrs): string
    {
        $type = $attrs['type'] ?? null;
        $title = trim((string) ($attrs['title'] ?? ''));
        $content = trim((string) ($attrs['content'] ?? ''));
        $imageUrl = $attrs['image_url'] ?? null;

        if ($type === 'note') {
            return ($title !== '' || $content !== '') ? 'complete' : 'incomplete';
        }

        return ($title !== '' && ! empty($imageUrl)) ? 'complete' : 'incomplete';
    }

    public function toArray(): array
    {
        $array = parent::toArray();

        $camelMap = [
            'user_id' => 'userId',
            'image_url' => 'imageUrl',
            'created_at' => 'createdAt',
            'updated_at' => 'updatedAt',
            'deleted_at' => 'deletedAt',
            'archived_at' => 'archivedAt',
            'title_confidence' => 'titleConfidence',
            'description_confidence' => 'descriptionConfidence',
            'title_edited_at' => 'titleEditedAt',
            'description_edited_at' => 'descriptionEditedAt',
            'tag_confidence' => 'tagConfidence',
            'tags_edited_at' => 'tagsEditedAt',
            'image_path' => 'imagePath',
        ];

        foreach ($camelMap as $snake => $camel) {
            if (array_key_exists($snake, $array)) {
                $array[$camel] = $array[$snake];
            }
        }

        return $array;
    }
}

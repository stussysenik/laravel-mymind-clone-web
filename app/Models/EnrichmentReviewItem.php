<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EnrichmentReviewItem extends Model
{
    use HasUuids;

    protected $table = 'enrichment_review_items';
    public $timestamps = false;

    protected $fillable = [
        'card_id',
        'user_id',
        'kind',
        'proposed_value',
        'current_value',
        'confidence',
        'critique',
        'resolved_at',
        'resolution',
        'edited_value',
    ];

    protected $casts = [
        'confidence' => 'float',
        'created_at' => 'datetime',
        'resolved_at' => 'datetime',
    ];

    public function card(): BelongsTo
    {
        return $this->belongsTo(Card::class, 'card_id');
    }
}

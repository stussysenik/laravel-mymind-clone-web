<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class EnrichmentBatchStats extends Model
{
    use HasUuids;

    protected $table = 'enrichment_batch_stats';
    protected $primaryKey = 'batch_id';
    public $timestamps = false;

    protected $fillable = [
        'started_at',
        'finished_at',
        'cards_processed',
        'auto_applied',
        'queued_for_review',
        'dropped',
        'errors',
    ];

    protected $casts = [
        'started_at' => 'datetime',
        'finished_at' => 'datetime',
        'cards_processed' => 'integer',
        'auto_applied' => 'integer',
        'queued_for_review' => 'integer',
        'dropped' => 'integer',
        'errors' => 'integer',
    ];
}

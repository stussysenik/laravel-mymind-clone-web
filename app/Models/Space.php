<?php

namespace App\Models;

use Database\Factories\SpaceFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;

class Space extends Model
{
    /** @use HasFactory<SpaceFactory> */
    use HasFactory, HasUuids;

    protected $table = 'spaces';
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'name',
        'description',
        'query',
        'is_smart',
    ];

    protected $casts = [
        'is_smart' => 'boolean',
        'created_at' => 'datetime',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'id');
    }

    public function cards()
    {
        return $this->matchedCards();
    }

    public function matchedCards()
    {
        return Card::query()
            ->where('user_id', $this->user_id)
            ->whereNull('deleted_at')
            ->whereNull('archived_at')
            ->where(function ($q) {
                $q->where('tags', 'like', '%"' . $this->query . '"%');
            });
    }
}

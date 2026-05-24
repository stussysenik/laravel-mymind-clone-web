<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class Space extends Model
{
    use HasUuids;

    protected $table = 'spaces';
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'name',
        'query',
        'is_smart',
    ];

    protected $casts = [
        'is_smart' => 'boolean',
        'created_at' => 'datetime',
    ];
}

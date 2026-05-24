<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserPreferences extends Model
{
    protected $table = 'user_preferences';
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    protected $fillable = [
        'user_id',
        'graph_renderer',
        'graph_dimension',
    ];

    protected $casts = [
        'updated_at' => 'datetime',
    ];
}

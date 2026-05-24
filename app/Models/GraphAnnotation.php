<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GraphAnnotation extends Model
{
    protected $table = 'graph_annotations';

    protected $fillable = [
        'user_id',
        'anchor_type',
        'anchor_id',
        'text',
        'offset_x',
        'offset_y',
        'offset_z',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}

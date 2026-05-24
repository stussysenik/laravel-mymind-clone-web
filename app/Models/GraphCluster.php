<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class GraphCluster extends Model
{
    protected $table = 'graph_clusters';

    protected $fillable = [
        'user_id',
        'space_id',
        'name',
        'note',
        'node_ids',
    ];

    protected $casts = [
        'node_ids' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}

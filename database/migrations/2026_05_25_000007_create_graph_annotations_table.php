<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('graph_annotations', function (Blueprint $table) {
            $table->id();
            $table->string('user_id');
            $table->string('anchor_type');
            $table->string('anchor_id');
            $table->string('text', 280);
            $table->float('offset_x')->nullable();
            $table->float('offset_y')->nullable();
            $table->float('offset_z')->nullable();
            $table->timestamp('created_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('updated_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));

            $table->index(['user_id', 'created_at'], 'idx_graph_annotations_user_created');
            $table->index(['user_id', 'anchor_type', 'anchor_id'], 'idx_graph_annotations_user_anchor');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('graph_annotations');
    }
};

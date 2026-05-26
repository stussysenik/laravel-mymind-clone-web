<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $driver = DB::connection()->getDriverName();

        Schema::create('graph_clusters', function (Blueprint $table) {
            $table->id();
            $table->string('user_id');
            $table->string('space_id')->nullable();
            $table->string('name', 60);
            $table->string('note', 280)->nullable();
            $table->timestamp('created_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('updated_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));

            $table->index(['user_id', 'created_at'], 'idx_graph_clusters_user_created');
            $table->index(['user_id', 'space_id'], 'idx_graph_clusters_user_space');
        });

        if ($driver === 'pgsql') {
            DB::statement("ALTER TABLE graph_clusters ADD COLUMN node_ids jsonb NOT NULL DEFAULT '[]'");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('graph_clusters');
    }
};

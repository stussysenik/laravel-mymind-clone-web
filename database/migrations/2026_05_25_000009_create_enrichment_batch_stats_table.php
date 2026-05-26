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

        Schema::create('enrichment_batch_stats', function (Blueprint $table) use ($driver) {
            if ($driver === 'pgsql') {
                $table->uuid('batch_id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('batch_id')->primary();
            }
            $table->timestamp('started_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('finished_at', 6)->nullable();
            $table->integer('cards_processed')->default(0);
            $table->integer('auto_applied')->default(0);
            $table->integer('queued_for_review')->default(0);
            $table->integer('dropped')->default(0);
            $table->integer('errors')->default(0);

            $table->index(['started_at'], 'idx_enrichment_batch_stats_started');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrichment_batch_stats');
    }
};

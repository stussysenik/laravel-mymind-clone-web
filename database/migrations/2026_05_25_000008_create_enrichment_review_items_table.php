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

        Schema::create('enrichment_review_items', function (Blueprint $table) use ($driver) {
            if ($driver === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            } else {
                $table->uuid('id')->primary();
            }
            $table->uuid('card_id');
            $table->string('user_id');
            $table->string('kind');
            $table->text('proposed_value');
            $table->text('current_value')->nullable();
            $table->float('confidence');
            $table->text('critique')->nullable();
            $table->timestamp('created_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('resolved_at', 6)->nullable();
            $table->string('resolution')->nullable();
            $table->text('edited_value')->nullable();

            $table->index(['user_id', 'resolved_at', 'created_at'], 'idx_enrichment_review_pending');
            $table->index(['card_id'], 'idx_enrichment_review_card');
            $table->foreign('card_id')->references('id')->on('cards')->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrichment_review_items');
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spaces', function (Blueprint $table) {
            $driver = DB::connection()->getDriverName();

            if ($driver === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
                $table->timestamp('created_at', 6)->nullable()->default(DB::raw('CURRENT_TIMESTAMP'));
            } else {
                $table->uuid('id')->primary();
                $table->timestamp('created_at', 6)->nullable();
            }

            $table->string('user_id')->default('demo-user');
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('query')->nullable();
            $table->boolean('is_smart')->default(false);

            $table->index(['user_id'], 'idx_spaces_user');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spaces');
    }
};

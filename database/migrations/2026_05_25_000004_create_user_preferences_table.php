<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('user_preferences', function (Blueprint $table) {
            $table->string('user_id')->primary();
            $table->string('graph_renderer')->default('canvas');
            $table->string('graph_dimension', 2)->default('2d');
            $table->string('graph_view_mode')->default('graph');
            $table->string('theme')->default('light');
            $table->timestamp('updated_at')->default(DB::raw('CURRENT_TIMESTAMP'));
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_preferences');
    }
};

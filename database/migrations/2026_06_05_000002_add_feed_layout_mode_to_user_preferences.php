<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_preferences', function (Blueprint $table) {
            // gallery (are.na, default) | masonry (Pinterest) | editorial (Pentagram/NYT)
            $table->string('feed_layout_mode')->default('gallery');
        });
    }

    public function down(): void
    {
        Schema::table('user_preferences', function (Blueprint $table) {
            $table->dropColumn('feed_layout_mode');
        });
    }
};

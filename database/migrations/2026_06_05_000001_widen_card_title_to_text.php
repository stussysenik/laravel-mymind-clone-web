<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            // The real corpus carries titles longer than 255 chars (e.g. YouTube
            // footer dumps, long article headings). The original `string('title')`
            // was Laravel's 255-default, never a deliberate cap — widen to text so
            // the recovery import preserves titles verbatim instead of truncating.
            $table->text('title')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            $table->string('title')->nullable()->change();
        });
    }
};

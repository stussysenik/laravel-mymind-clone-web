<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('cards', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('user_id')->default('demo-user');
            $table->string('type');
            $table->string('title')->nullable();
            $table->text('content')->nullable();
            $table->text('url')->nullable();
            $table->text('image_url')->nullable();
            $table->jsonb('metadata')->default('{}');
            $table->timestamp('created_at', 6)->nullable()->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('updated_at', 6)->nullable()->default(DB::raw('CURRENT_TIMESTAMP'));
            $table->timestamp('deleted_at', 6)->nullable();
            $table->timestamp('archived_at', 6)->nullable();
            $table->float('title_confidence')->nullable();
            $table->float('description_confidence')->nullable();
            $table->timestamp('title_edited_at', 6)->nullable();
            $table->timestamp('description_edited_at', 6)->nullable();
            $table->float('tag_confidence')->nullable();
            $table->timestamp('tags_edited_at', 6)->nullable();

            $table->index(['user_id'], 'idx_cards_user');
            $table->index(['type'], 'idx_cards_type');
            DB::statement('CREATE INDEX idx_cards_created ON cards (created_at DESC)');
            $table->index(['archived_at'], 'idx_cards_archived');
        });

        DB::statement("ALTER TABLE cards ADD COLUMN tags text[] NOT NULL DEFAULT '{}'");
        DB::statement("CREATE INDEX idx_cards_tags ON cards USING GIN (tags)");
        DB::statement("CREATE INDEX idx_cards_metadata ON cards USING GIN (metadata)");
    }

    public function down(): void
    {
        Schema::dropIfExists('cards');
    }
};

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
            $driver = DB::connection()->getDriverName();

            if ($driver === 'pgsql') {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
                $table->jsonb('metadata')->default('{}');
                $table->jsonb('tags')->default('[]');
            } else {
                $table->uuid('id')->primary();
                $table->json('metadata')->default('{}');
                $table->text('tags')->default('[]');
            }

            $table->string('user_id')->default('demo-user');
            $table->string('type');
            $table->string('title')->nullable();
            $table->text('content')->nullable();
            $table->text('url')->nullable();
            $table->text('image_url')->nullable();
            $table->timestamp('created_at', 6)->nullable();
            $table->timestamp('updated_at', 6)->nullable();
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
            $table->index(['archived_at'], 'idx_cards_archived');
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX idx_cards_created ON cards (created_at DESC)');
            DB::statement("CREATE INDEX idx_cards_tags ON cards USING GIN (tags jsonb_path_ops)");
            DB::statement("CREATE INDEX idx_cards_metadata ON cards USING GIN (metadata jsonb_path_ops)");
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('cards');
    }
};

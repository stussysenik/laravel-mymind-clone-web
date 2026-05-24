<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('api_tokens', function (Blueprint $table) {
            $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
            $table->string('user_id');
            $table->string('name');
            $table->string('prefix')->unique();
            $table->string('token_hash');
            $table->timestamp('last_used_at', 6)->nullable();
            $table->timestamp('revoked_at', 6)->nullable();
            $table->timestamp('created_at', 6)->default(DB::raw('CURRENT_TIMESTAMP'));

            $table->index(['user_id'], 'idx_api_tokens_user');
            $table->index(['prefix', 'revoked_at'], 'idx_api_tokens_lookup');
        });

        DB::statement("ALTER TABLE api_tokens ADD COLUMN scopes text[] NOT NULL DEFAULT '{\"cards:write\"}'");
    }

    public function down(): void
    {
        Schema::dropIfExists('api_tokens');
    }
};

<?php

namespace Tests;

use Illuminate\Foundation\Testing\RefreshDatabaseState;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

trait RefreshTestDatabase
{
    public function refreshDatabase()
    {
        if (DB::connection()->getDriverName() !== 'sqlite') {
            if (! RefreshDatabaseState::$migrated) {
                $this->artisan('migrate:fresh');
                RefreshDatabaseState::$migrated = true;
            }
            $this->beginDatabaseTransaction();
            return;
        }

        $this->recreateSqliteTables();
        $this->beginDatabaseTransaction();
    }

    protected function beginDatabaseTransaction()
    {
        if (DB::connection()->transactionLevel() > 0) {
            return;
        }

        $connection = DB::connection();
        $dispatcher = $connection->getEventDispatcher();
        $connection->unsetEventDispatcher();
        $connection->beginTransaction();
        $connection->setEventDispatcher($dispatcher);

        $this->beforeApplicationDestroyed(function () {
            $connection = DB::connection();
            while ($connection->transactionLevel() > 0) {
                $connection->rollBack();
            }
        });
    }

    private function recreateSqliteTables(): void
    {
        $connection = DB::connection();
        $dispatcher = $connection->getEventDispatcher();
        $connection->unsetEventDispatcher();

        Schema::dropAllTables();

        Schema::create('users', function ($table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('email')->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function ($table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function ($table) {
            $table->string('id')->primary();
            $table->string('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });

        Schema::create('cache', function ($table) {
            $table->string('key')->primary();
            $table->text('value');
            $table->integer('expiration');
        });

        Schema::create('jobs', function ($table) {
            $table->id();
            $table->string('queue')->index();
            $table->longText('payload');
            $table->unsignedTinyInteger('attempts');
            $table->unsignedInteger('reserved_at')->nullable();
            $table->unsignedInteger('available_at');
            $table->unsignedInteger('created_at');
        });

        Schema::create('personal_access_tokens', function ($table) {
            $table->id();
            $table->string('tokenable_type');
            $table->string('tokenable_id');
            $table->string('name');
            $table->string('token', 64)->unique();
            $table->text('abilities')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
            $table->index(['tokenable_type', 'tokenable_id']);
        });

        Schema::create('cards', function ($table) {
            $table->uuid('id')->primary();
            $table->string('user_id')->default('demo-user');
            $table->string('type');
            $table->string('status')->default('complete');
            $table->string('title')->nullable();
            $table->text('content')->nullable();
            $table->text('url')->nullable();
            $table->text('image_url')->nullable();
            $table->string('idempotency_key')->nullable();
            $table->json('metadata')->default('{}');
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
            $table->text('tags')->default('[]');
            $table->index(['user_id'], 'idx_cards_user');
            $table->index(['type'], 'idx_cards_type');
            $table->index(['archived_at'], 'idx_cards_archived');
            $table->index(['user_id', 'status'], 'idx_cards_user_status');
            $table->unique(['user_id', 'idempotency_key'], 'uniq_cards_user_idempotency');
        });

        Schema::create('spaces', function ($table) {
            $table->uuid('id')->primary();
            $table->string('user_id')->default('demo-user');
            $table->string('name');
            $table->text('description')->nullable();
            $table->string('query')->nullable();
            $table->boolean('is_smart')->default(false);
            $table->timestamp('created_at', 6)->nullable();
            $table->index(['user_id'], 'idx_spaces_user');
        });

        Schema::create('user_preferences', function ($table) {
            $table->string('user_id')->primary();
            $table->string('graph_renderer')->default('canvas');
            $table->string('graph_dimension', 2)->default('2d');
            $table->string('graph_view_mode')->default('graph');
            $table->string('theme')->default('light');
            $table->string('feed_layout_mode')->default('gallery');
            $table->timestamps();
        });

        $connection->setEventDispatcher($dispatcher);
    }
}

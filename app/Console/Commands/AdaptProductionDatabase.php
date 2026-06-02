<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class AdaptProductionDatabase extends Command
{
    protected $signature = 'byoa:adapt-production-db {--force}';
    protected $description = 'Adapt production Prisma-migrated DB for Laravel';

    public function handle(): int
    {
        if (!$this->option('force') && !$this->confirm('Run production DB adaptation?')) {
            return 0;
        }

        $driver = DB::connection()->getDriverName();
        if ($driver !== 'pgsql') {
            $this->info("Not PostgreSQL, skipping.");
            return 0;
        }

        $this->createMissingTables();
        $this->addMissingColumns();
        $this->createDefaultUser();
        $this->fixTagsColumn();

        $this->info('Production DB adaptation complete.');
        return 0;
    }

    private function createMissingTables(): void
    {
        $this->info('Creating missing tables...');

        if (!Schema::hasTable('users')) {
            Schema::create('users', function ($table) {
                $table->uuid('id')->primary()->default(DB::raw('gen_random_uuid()'));
                $table->string('name');
                $table->string('email')->unique();
                $table->timestamp('email_verified_at')->nullable();
                $table->string('password');
                $table->rememberToken();
                $table->timestamps();
            });
            $this->info('  Created users table');
        }

        if (!Schema::hasTable('password_reset_tokens')) {
            Schema::create('password_reset_tokens', function ($table) {
                $table->string('email')->primary();
                $table->string('token');
                $table->timestamp('created_at')->nullable();
            });
        }

        if (!Schema::hasTable('sessions')) {
            Schema::create('sessions', function ($table) {
                $table->string('id')->primary();
                $table->string('user_id')->nullable()->index();
                $table->string('ip_address', 45)->nullable();
                $table->text('user_agent')->nullable();
                $table->longText('payload');
                $table->integer('last_activity')->index();
            });
            $this->info('  Created sessions table');
        }

        if (!Schema::hasTable('cache')) {
            Schema::create('cache', function ($table) {
                $table->string('key')->primary();
                $table->text('value');
                $table->integer('expiration');
            });
        }

        if (!Schema::hasTable('jobs')) {
            Schema::create('jobs', function ($table) {
                $table->id();
                $table->string('queue')->index();
                $table->longText('payload');
                $table->unsignedTinyInteger('attempts');
                $table->unsignedInteger('reserved_at')->nullable();
                $table->unsignedInteger('available_at');
                $table->unsignedInteger('created_at');
            });
        }

        if (!Schema::hasTable('personal_access_tokens')) {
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
        }
    }

    private function addMissingColumns(): void
    {
        $this->info('Adding missing columns...');

        if (Schema::hasTable('cards')) {
            $existing = array_column(DB::select("SELECT column_name FROM information_schema.columns WHERE table_name='cards'"), 'column_name');

            if (!in_array('tag_confidence', $existing)) {
                Schema::table('cards', fn ($t) => $t->float('tag_confidence')->nullable());
                $this->info('  Added tag_confidence to cards');
            }
            if (!in_array('tags_edited_at', $existing)) {
                Schema::table('cards', fn ($t) => $t->timestamp('tags_edited_at', 6)->nullable());
                $this->info('  Added tags_edited_at to cards');
            }
            if (!in_array('embedding', $existing)) {
                DB::statement('ALTER TABLE cards ADD COLUMN embedding vector(1536) NULL');
                $this->info('  Added embedding column to cards');
            }
        }

        if (Schema::hasTable('user_preferences')) {
            $existing = array_column(DB::select("SELECT column_name FROM information_schema.columns WHERE table_name='user_preferences'"), 'column_name');

            if (!in_array('graph_view_mode', $existing)) {
                Schema::table('user_preferences', fn ($t) => $t->string('graph_view_mode')->default('graph'));
            }
            if (!in_array('theme', $existing)) {
                Schema::table('user_preferences', fn ($t) => $t->string('theme')->default('light'));
            }
            if (!in_array('created_at', $existing)) {
                Schema::table('user_preferences', fn ($t) => $t->timestamp('created_at', 6)->nullable());
            }
            if (!in_array('updated_at', $existing)) {
                Schema::table('user_preferences', fn ($t) => $t->timestamp('updated_at', 6)->nullable());
            }

            $this->info('  Adapted user_preferences');
        }
    }

    private function createDefaultUser(): void
    {
        $this->info('Creating default user...');

        if (DB::table('users')->where('email', 'test@example.com')->exists()) {
            $this->info('  Default user already exists');
            return;
        }

        $userId = DB::table('cards')
            ->select('user_id')
            ->where('user_id', '!=', 'demo-user')
            ->groupBy('user_id')
            ->orderByRaw('COUNT(*) DESC')
            ->first();

        if ($userId) {
            DB::table('users')->insert([
                'id' => $userId->user_id,
                'name' => 'BYOA User',
                'email' => 'test@example.com',
                'password' => bcrypt('password'),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $this->info("  Created user from existing data: {$userId->user_id}");
        } else {
            DB::table('users')->insert([
                'id' => DB::raw('gen_random_uuid()'),
                'name' => 'Test User',
                'email' => 'test@example.com',
                'password' => bcrypt('password'),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            $this->info('  Created new default user');
        }
    }

    private function fixTagsColumn(): void
    {
        $this->info('Checking tags column type...');

        $result = DB::select("SELECT data_type FROM information_schema.columns WHERE table_name='cards' AND column_name='tags'");
        $dataType = $result[0]->data_type ?? null;

        if ($dataType === 'ARRAY') {
            $this->info('  Tags is ARRAY type — converting to jsonb...');
            DB::statement('ALTER TABLE cards ADD COLUMN tags_new JSONB DEFAULT \'[]\'');
            DB::statement("UPDATE cards SET tags_new = to_jsonb(tags) WHERE tags IS NOT NULL");
            DB::statement('ALTER TABLE cards DROP COLUMN tags');
            DB::statement('ALTER TABLE cards RENAME COLUMN tags_new TO tags');
            DB::statement("CREATE INDEX IF NOT EXISTS idx_cards_tags ON cards USING GIN (tags jsonb_path_ops)");
            $this->info('  Tags converted to jsonb');
        } elseif ($dataType === 'jsonb') {
            $this->info('  Tags already jsonb — OK');
        } else {
            $this->warn("  Unknown tags type: $dataType");
        }
    }
}

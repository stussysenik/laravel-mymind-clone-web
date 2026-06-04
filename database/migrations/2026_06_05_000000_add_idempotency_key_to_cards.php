<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            // Deterministic key = sha256(user_id + ':' + normalized_url). Nullable
            // because notes have no URL identity and are never deduped. The unique
            // index makes a repeat save converge to one row even under a race —
            // the loser of the insert catches the violation and returns the winner.
            $table->string('idempotency_key')->nullable()->after('url');
            $table->unique(['user_id', 'idempotency_key'], 'uniq_cards_user_idempotency');
        });
    }

    public function down(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            $table->dropUnique('uniq_cards_user_idempotency');
            $table->dropColumn('idempotency_key');
        });
    }
};

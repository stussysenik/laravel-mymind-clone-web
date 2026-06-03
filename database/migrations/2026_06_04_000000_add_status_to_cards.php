<?php

use App\Models\Card;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            // 'complete' default keeps every existing/seeded row visible in the
            // protected feed; the backfill below demotes genuinely-incomplete rows.
            $table->string('status')->default('complete')->after('type');
            $table->index(['user_id', 'status'], 'idx_cards_user_status');
        });

        // Backfill in PHP via the model's single source of completeness truth,
        // so this stays correct on both pgsql (prod) and sqlite (tests).
        Card::withTrashed()
            ->select('id', 'type', 'title', 'content', 'image_url', 'status')
            ->chunkById(500, function ($cards) {
                foreach ($cards as $card) {
                    $computed = Card::determineStatus([
                        'type' => $card->type,
                        'title' => $card->title,
                        'content' => $card->content,
                        'image_url' => $card->image_url,
                    ]);

                    if ($card->status !== $computed) {
                        $card->updateQuietly(['status' => $computed]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('cards', function (Blueprint $table) {
            $table->dropIndex('idx_cards_user_status');
            $table->dropColumn('status');
        });
    }
};

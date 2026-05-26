<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }

        DB::statement("ALTER TABLE cards ADD COLUMN IF NOT EXISTS embedding vector(1536)");

        DB::statement("CREATE INDEX IF NOT EXISTS idx_cards_embedding ON cards USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)");

        DB::statement('
            CREATE OR REPLACE FUNCTION store_card_embedding(
                p_card_id uuid,
                p_embedding vector(1536)
            ) RETURNS void
            LANGUAGE plpgsql
            AS $$
            BEGIN
                UPDATE cards SET embedding = p_embedding WHERE id = p_card_id;
            END;
            $$;
        ');

        DB::statement('
            CREATE OR REPLACE FUNCTION match_cards(
                p_user_id text,
                p_embedding vector(1536),
                p_match_count int DEFAULT 10,
                p_exclude_id uuid DEFAULT NULL
            ) RETURNS TABLE (
                id uuid,
                similarity real
            )
            LANGUAGE plpgsql
            AS $$
            BEGIN
                RETURN QUERY
                SELECT
                    c.id,
                    1 - (c.embedding <=> p_embedding) AS similarity
                FROM cards c
                WHERE c.user_id = p_user_id
                    AND c.deleted_at IS NULL
                    AND c.embedding IS NOT NULL
                    AND (p_exclude_id IS NULL OR c.id != p_exclude_id)
                ORDER BY c.embedding <=> p_embedding
                LIMIT p_match_count;
            END;
            $$;
        ');
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() !== 'pgsql') {
            return;
        }
        DB::statement('DROP FUNCTION IF EXISTS match_cards');
        DB::statement('DROP FUNCTION IF EXISTS store_card_embedding');
        DB::statement('DROP INDEX IF EXISTS idx_cards_embedding');
        DB::statement('ALTER TABLE cards DROP COLUMN IF EXISTS embedding');
    }
};

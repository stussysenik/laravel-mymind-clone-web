<?php

namespace Database\Seeders;

use App\Models\Card;
use App\Models\Space;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Artisan;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        $user = User::where('email', 'test@example.com')->first();

        if (!$user) {
            $user = User::factory()->create([
                'name' => 'BYOA User',
                'email' => 'test@example.com',
                'password' => bcrypt('password'),
            ]);
        }

        $this->seedSpaces($user);

        // ENFORCED DEFAULT: the dev database is the real ~3,051-card corpus, not
        // placeholder fixtures. Pull it from the legacy Supabase project so a fresh
        // DB (migrate:fresh --seed / db:seed) always lands on the real corpus and
        // never silently reverts to a throwaway fake-card state. page-size is kept
        // small so the batched upsert stays under PHP's default memory_limit.
        $exit = Artisan::call('cards:import-from-supabase', ['--page-size' => 200]);
        $count = Card::query()->count();

        if ($exit === 0 && $count > 0) {
            $this->command?->info("Seeded real corpus: {$count} cards.");
            return;
        }

        // Offline / missing Supabase creds: leave the feed empty rather than
        // reintroducing fake cards. An empty feed is an obvious "import failed"
        // signal; fake cards masquerading as the corpus are not.
        $this->command?->warn(
            'Corpus import unavailable (exit ' . $exit . ', ' . $count . ' cards). '
            . 'Check SUPABASE_URL / SUPABASE_ANON_KEY. Skipping placeholder cards by design.'
        );
    }

    private function seedSpaces(User $user): void
    {
        foreach (['Engineering' => 'engineering', 'Design' => 'design', 'AI' => 'ai'] as $name => $query) {
            Space::updateOrCreate(
                ['user_id' => $user->id, 'name' => $name],
                ['query' => $query, 'is_smart' => false],
            );
        }
    }
}

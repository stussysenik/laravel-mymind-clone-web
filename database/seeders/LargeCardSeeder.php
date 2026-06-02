<?php

namespace Database\Seeders;

use App\Models\Card;
use App\Models\User;
use Illuminate\Database\Seeder;

class LargeCardSeeder extends Seeder
{
    public function run(): void
    {
        $user = User::where('email', 'test@example.com')->first();
        if (!$user) {
            $user = User::factory()->create([
                'name' => 'Test User',
                'email' => 'test@example.com',
                'password' => bcrypt('password'),
            ]);
        }

        $this->command->getOutput()->progressStart(3000);
        
        // Chunk to avoid memory issues
        for ($i = 0; $i < 30; $i++) {
            Card::factory()->count(100)->create([
                'user_id' => $user->id,
            ]);
            $this->command->getOutput()->progressAdvance(100);
        }
        
        $this->command->getOutput()->progressFinish();
    }
}

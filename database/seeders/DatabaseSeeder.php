<?php

namespace Database\Seeders;

use App\Models\Card;
use App\Models\Space;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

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

        $cards = [
            [
                'type' => 'article',
                'title' => 'The Future of AI in Software Development',
                'content' => 'An exploration of how artificial intelligence is transforming the way we write, test, and deploy code, from GitHub Copilot to autonomous agents.',
                'url' => 'https://example.com/ai-software-dev',
                'image_url' => 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=1200&q=80',
                'tags' => ['ai', 'code', 'engineering', 'future'],
                'metadata' => [
                    'author' => 'Dr. Aris Intelligence',
                    'reading_time' => '12 min',
                    'source_domain' => 'example.com',
                    'enrichment_stage' => 'complete',
                    'summary' => 'AI is moving from a tool to a collaborator in software engineering.',
                ]
            ],
            [
                'type' => 'video',
                'title' => 'Building Scalable Web Apps with Laravel 13',
                'content' => 'A comprehensive tutorial covering the new features in Laravel 13 including improved queue management, automatic rehashing, and more.',
                'url' => 'https://youtube.com/watch?v=example1',
                'image_url' => 'https://images.unsplash.com/photo-1593720213428-28a5b9e94613?w=1200&q=80',
                'tags' => ['laravel', 'web', 'video', 'backend'],
                'metadata' => [
                    'author' => 'Taylor Otwell',
                    'duration' => '45:00',
                    'platform' => 'youtube',
                    'enrichment_stage' => 'complete',
                    'video_id' => 'example1',
                ]
            ],
            [
                'type' => 'website',
                'title' => 'Paper.js — Examples',
                'url' => 'https://paperjs.org/examples/',
                'image_url' => 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=1200&q=80',
                'tags' => ['paperjs', 'vector-graphics', 'javascript-library', 'visual'],
                'metadata' => [
                    'platform' => 'unknown',
                    'preview_source' => 'scraper',
                    'enrichment_stage' => 'complete',
                    'source_domain' => 'paperjs.org',
                ]
            ],
            [
                'type' => 'social',
                'title' => 'Supreme®/Mitchell & Ness®. 05/21/2026',
                'content' => 'Supreme has worked with Mitchell & Ness® on a new collection of official MLB and NBA merchandise featuring The Atlanta Braves, Houston Astros, Denver Nuggets and Washington Bullets.',
                'url' => 'https://www.instagram.com/p/DYeglm7gbT-/',
                'image_url' => 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&q=80',
                'tags' => ['fashion', 'supreme', 'sports', 'collaboration'],
                'metadata' => [
                    'platform' => 'instagram',
                    'author' => 'Supreme',
                    'enrichment_stage' => 'complete',
                    'images' => [
                        'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1200&q=80',
                        'https://images.unsplash.com/photo-1551650975-87deedd944c3?w=1200&q=80'
                    ],
                ]
            ],
            [
                'type' => 'website',
                'title' => 'Linear.app — The Issue Tracker for Builders',
                'content' => 'A modern project management tool designed for software teams. Lightning fast, keyboard-first, with powerful workflows and integrations.',
                'url' => 'https://linear.app',
                'image_url' => 'https://images.unsplash.com/photo-1611224923853-80b023f02d71?w=1200&q=80',
                'tags' => ['productivity', 'design', 'software', 'management'],
                'metadata' => [
                    'enrichment_stage' => 'complete',
                    'source_domain' => 'linear.app',
                    'site_name' => 'Linear',
                ]
            ],
            [
                'type' => 'image',
                'title' => 'Modern Architecture in Tokyo',
                'content' => 'A stunning shot of the Nakagin Capsule Tower, a masterpiece of Japanese Metabolism.',
                'url' => 'https://example.com/tokyo-arch',
                'image_url' => 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=1200&q=80',
                'tags' => ['architecture', 'tokyo', 'metabolism', 'design'],
                'metadata' => [
                    'camera' => 'Sony A7R IV',
                    'location' => 'Tokyo, Japan',
                    'enrichment_stage' => 'complete',
                ]
            ],
            [
                'type' => 'note',
                'title' => 'Principles of Minimalist Design',
                'content' => "1. Function over form\n2. Less is more\n3. Negative space is your friend\n4. Intentional typography\n5. Consistent visual rhythm",
                'tags' => ['design', 'minimalism', 'principles'],
                'metadata' => [
                    'enrichment_stage' => 'complete',
                    'word_count' => 25,
                ]
            ],
            [
                'type' => 'article',
                'title' => 'Understanding Quantum Computing',
                'content' => 'Quantum computers use qubits instead of classical bits. This allows them to perform certain calculations exponentially faster than classical computers.',
                'url' => 'https://example.com/quantum',
                'image_url' => 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=1200&q=80',
                'tags' => ['science', 'computing', 'quantum', 'physics'],
                'metadata' => [
                    'author' => 'Quantum Researcher',
                    'enrichment_stage' => 'complete',
                    'source_domain' => 'example.com',
                ]
            ],
            [
                'type' => 'social',
                'title' => 'Vercel Ship 2026 Keynote',
                'content' => 'Everything we announced at Ship 2026: v0-native workflows, instant rollouts, and the new Vercel AI SDK v5.',
                'url' => 'https://twitter.com/vercel/status/example',
                'image_url' => 'https://images.unsplash.com/photo-1614741118887-7a4ee193a5fa?w=1200&q=80',
                'tags' => ['vercel', 'web', 'ai', 'deployment'],
                'metadata' => [
                    'platform' => 'twitter',
                    'author' => 'Vercel',
                    'enrichment_stage' => 'complete',
                ]
            ],
            [
                'type' => 'product',
                'title' => 'Teenage Engineering OP-1 Field',
                'content' => 'The evolution of the original portable synthesizer. Thinner, louder, and 100 times better.',
                'url' => 'https://teenage.engineering/products/op-1',
                'image_url' => 'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?w=1200&q=80',
                'tags' => ['music', 'design', 'synthesizer', 'gear'],
                'metadata' => [
                    'price' => '$1999',
                    'brand' => 'Teenage Engineering',
                    'enrichment_stage' => 'complete',
                ]
            ],
        ];

        foreach ($cards as $data) {
            Card::create(array_merge($data, [
                'user_id' => $user->id,
            ]));
        }

        // Add some more random cards to fill the feed
        Card::factory()->count(20)->create([
            'user_id' => $user->id,
            'image_url' => 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&q=80',
            'metadata' => ['enrichment_stage' => 'complete'],
        ]);

        Space::updateOrCreate(
            ['user_id' => $user->id, 'name' => 'Engineering'],
            [
                'query' => 'engineering',
                'is_smart' => false,
            ]
        );

        Space::updateOrCreate(
            ['user_id' => $user->id, 'name' => 'Design'],
            [
                'query' => 'design',
                'is_smart' => false,
            ]
        );

        Space::updateOrCreate(
            ['user_id' => $user->id, 'name' => 'AI'],
            [
                'query' => 'ai',
                'is_smart' => false,
            ]
        );
    }
}

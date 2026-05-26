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
        $user = User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

        $cards = [
            [
                'type' => 'article', 'title' => 'The Future of AI in Software Development',
                'content' => 'An exploration of how artificial intelligence is transforming the way we write, test, and deploy code, from GitHub Copilot to autonomous agents.',
                'url' => 'https://example.com/ai-software-dev', 'image_url' => 'https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=600',
                'tags' => ['ai', 'code', 'engineering'],
            ],
            [
                'type' => 'video', 'title' => 'Building Scalable Web Apps with Laravel 13',
                'content' => 'A comprehensive tutorial covering the new features in Laravel 13 including improved queue management, automatic rehashing, and more.',
                'url' => 'https://youtube.com/watch?v=example1', 'image_url' => 'https://images.unsplash.com/photo-1593720213428-28a5b9e94613?w=600',
                'tags' => ['laravel', 'web', 'video'],
            ],
            [
                'type' => 'note', 'title' => 'Things to remember about TypeScript generics',
                'content' => 'Generic constraints, conditional types, and mapped types form the foundation of advanced TypeScript patterns. Remember: extends for constraints, infer for extraction.',
                'url' => null, 'image_url' => null,
                'tags' => ['typescript', 'code', 'notes'],
            ],
            [
                'type' => 'website', 'title' => 'React Server Components Explained',
                'content' => 'A deep dive into React Server Components architecture, how they differ from client components, and when to use each in Next.js applications.',
                'url' => 'https://example.com/rsc-explained', 'image_url' => 'https://images.unsplash.com/photo-1633356122544-f134324a6cee?w=600',
                'tags' => ['react', 'web', 'design'],
            ],
            [
                'type' => 'image', 'title' => 'Clean Architecture Diagram',
                'content' => 'A visual reference for hexagonal architecture patterns in modern backend applications, showing dependency inversion and port/adapter relationships.',
                'url' => 'https://example.com/clean-arch', 'image_url' => 'https://images.unsplash.com/photo-1512758017271-d7b84c2113f1?w=600',
                'tags' => ['architecture', 'design', 'engineering'],
            ],
            [
                'type' => 'book', 'title' => "Designing Data-Intensive Applications",
                'content' => 'The big ideas behind reliable, scalable, and maintainable systems. Covers distributed systems, replication, partitioning, transactions, and batch/stream processing.',
                'url' => 'https://example.com/ddia-book', 'image_url' => 'https://images.unsplash.com/photo-1532012197267-da84d127e765?w=600',
                'tags' => ['engineering', 'books', 'data'],
            ],
            [
                'type' => 'article', 'title' => 'Understanding PostgreSQL Vector Search',
                'content' => 'How to use pgvector for semantic search, including indexing strategies, query patterns, and performance tuning for production workloads.',
                'url' => 'https://example.com/pgvector-search', 'image_url' => 'https://images.unsplash.com/photo-1544383835-bda2bc66a55d?w=600',
                'tags' => ['ai', 'engineering', 'data'],
            ],
            [
                'type' => 'product', 'title' => 'Linear.app — The Issue Tracker for Builders',
                'content' => 'A modern project management tool designed for software teams. Lightning fast, keyboard-first, with powerful workflows and integrations.',
                'url' => 'https://linear.app', 'image_url' => 'https://images.unsplash.com/photo-1611224923853-80b023f02d71?w=600',
                'tags' => ['code', 'design', 'engineering'],
            ],
            [
                'type' => 'video', 'title' => 'React Conf 2025 — Keynote Highlights',
                'content' => 'The biggest announcements from React Conf including new compiler optimizations, server component improvements, and the vision for React 20.',
                'url' => 'https://youtube.com/watch?v=example2', 'image_url' => 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600',
                'tags' => ['react', 'web', 'video'],
            ],
            [
                'type' => 'note', 'title' => 'Deployment checklist for production',
                'content' => '- Environment variables verified\n- Database migrations tested\n- Cache clearing strategy\n- SSL certificates valid\n- Monitoring alerts configured\n- Backup schedule active',
                'url' => null, 'image_url' => null,
                'tags' => ['engineering', 'notes'],
            ],
            [
                'type' => 'social', 'title' => 'Jakob Nielsen on AI and UX Paradigms',
                'content' => 'Thread exploring how generative AI creates a new UX paradigm — intent-based interaction replacing command-based interfaces.',
                'url' => 'https://twitter.com/nngroup/status/example', 'image_url' => 'https://images.unsplash.com/photo-1611162617474-5b21e879e113?w=600',
                'tags' => ['ai', 'design'],
            ],
            [
                'type' => 'movie', 'title' => 'The Social Dilemma — Documentary Review',
                'content' => 'Analysis of the documentary exploring the dangerous human impact of social networking, with tech experts sounding the alarm on their own creations.',
                'url' => 'https://example.com/social-dilemma', 'image_url' => 'https://images.unsplash.com/photo-1485846234645-a62644f84728?w=600',
                'tags' => ['ai', 'design', 'social media'],
            ],
            [
                'type' => 'audio', 'title' => 'Syntax.fm — Rust vs Go for Backend Development',
                'content' => 'Wes and Scott discuss the trade-offs between Rust and Go for building backend services, covering performance, developer experience, and ecosystem maturity.',
                'url' => 'https://syntax.fm/episode/rust-vs-go', 'image_url' => null,
                'tags' => ['code', 'engineering', 'podcast'],
            ],
            [
                'type' => 'article', 'title' => 'CSS Grid: The Complete Visual Guide',
                'content' => 'Master CSS Grid with visual examples covering grid-template-areas, auto-fill vs auto-fit, subgrid, and real-world layout patterns.',
                'url' => 'https://example.com/css-grid-guide', 'image_url' => 'https://images.unsplash.com/photo-1507721999472-8ed4421c4af2?w=600',
                'tags' => ['code', 'web', 'design'],
            ],
            [
                'type' => 'website', 'title' => 'Tailwind CSS v4 — What\'s New',
                'content' => 'CSS-first configuration, zero-config content detection, container queries, and the new Lightning CSS integration in Tailwind v4.',
                'url' => 'https://tailwindcss.com', 'image_url' => 'https://images.unsplash.com/photo-1610988343973-a1f7c32d8b19?w=600',
                'tags' => ['code', 'web', 'design'],
            ],
        ];

        foreach ($cards as $data) {
            Card::create(array_merge($data, [
                'user_id' => $user->id,
                'metadata' => [],
            ]));
        }

        Space::create([
            'user_id' => $user->id,
            'name' => 'Engineering',
            'description' => 'Code, architecture, and infrastructure',
            'query' => 'engineering',
            'is_smart' => false,
        ]);

        Space::create([
            'user_id' => $user->id,
            'name' => 'AI & Machine Learning',
            'description' => 'Artificial intelligence articles and research',
            'query' => 'ai',
            'is_smart' => false,
        ]);
    }
}

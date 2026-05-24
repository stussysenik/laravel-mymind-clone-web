<?php

namespace App\Services;

use App\Models\Card;
use Illuminate\Support\Facades\Storage;
use ZipArchive;

class ExportService
{
    public function export(string $format = 'json'): ?string
    {
        $userId = auth()->id() ?? 'demo-user';

        $cards = Card::where('user_id', $userId)
            ->whereNull('deleted_at')
            ->orderBy('created_at', 'desc')
            ->get();

        $tempDir = storage_path('app/temp/export_'.$userId);

        if (! is_dir($tempDir)) {
            mkdir($tempDir, 0755, true);
        }

        $filename = match ($format) {
            'csv' => $this->exportCsv($cards, $tempDir),
            'jsonl' => $this->exportJsonl($cards, $tempDir),
            'markdown' => $this->exportMarkdown($cards, $tempDir),
            default => $this->exportJson($cards, $tempDir),
        };

        $zipPath = $tempDir.'.zip';
        $zip = new ZipArchive;

        if ($zip->open($zipPath, ZipArchive::CREATE) !== true) {
            return null;
        }

        $zip->addFile($tempDir.'/'.$filename, $filename);

        if ($format === 'markdown') {
            foreach (glob($tempDir.'/*.md') as $mdFile) {
                $zip->addFile($mdFile, 'cards/'.basename($mdFile));
            }
        }

        $zip->close();

        $this->cleanup($tempDir);

        return $zipPath;
    }

    private function exportJson($cards, string $dir): string
    {
        $path = $dir.'/cards.json';
        file_put_contents($path, $cards->toJson(JSON_PRETTY_PRINT));

        return 'cards.json';
    }

    private function exportJsonl($cards, string $dir): string
    {
        $path = $dir.'/cards.jsonl';
        $lines = $cards->map(fn ($c) => json_encode($c))->implode("\n");
        file_put_contents($path, $lines);

        return 'cards.jsonl';
    }

    private function exportCsv($cards, string $dir): string
    {
        $path = $dir.'/cards.csv';
        $handle = fopen($path, 'w');

        fputcsv($handle, ['id', 'type', 'title', 'url', 'created_at', 'tags']);

        foreach ($cards as $card) {
            fputcsv($handle, [
                $card->id,
                $card->type,
                $card->title,
                $card->url,
                $card->created_at,
                implode(', ', $card->tags ?? []),
            ]);
        }

        fclose($handle);

        return 'cards.csv';
    }

    private function exportMarkdown($cards, string $dir): string
    {
        $path = $dir.'/cards.md';
        $output = "# Exported Cards\n\n";

        foreach ($cards as $card) {
            $output .= "## {$card->title}\n\n";
            $output .= "- **Type:** {$card->type}\n";
            $output .= "- **URL:** {$card->url}\n";
            $output .= "- **Created:** {$card->created_at}\n";
            if (! empty($card->tags)) {
                $output .= '- **Tags:** '.implode(', ', $card->tags)."\n";
            }
            if ($card->content) {
                $output .= "\n{$card->content}\n";
            }
            $output .= "\n---\n\n";
        }

        file_put_contents($path, $output);

        return 'cards.md';
    }

    private function cleanup(string $dir): void
    {
        foreach (glob($dir.'/*') as $file) {
            unlink($file);
        }
        rmdir($dir);
    }
}

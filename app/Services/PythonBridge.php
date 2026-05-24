<?php

namespace App\Services;

use Symfony\Component\Process\Process;

class PythonBridge
{
    private string $pythonPath;
    private string $scriptsPath;

    public function __construct()
    {
        $this->pythonPath = env('PYTHON_PATH', 'python3');
        $this->scriptsPath = env('PYTHON_SCRIPTS_PATH', base_path('scripts'));
    }

    public function run(string $script, array $args = [], array $input = []): array
    {
        $scriptPath = $this->scriptsPath.'/'.$script;
        if (! file_exists($scriptPath)) {
            return ['success' => false, 'error' => "Script not found: {$scriptPath}"];
        }

        $command = array_merge([$this->pythonPath, $scriptPath], $args);

        $process = new Process($command);
        $process->setTimeout(120);
        $process->setIdleTimeout(60);

        if (! empty($input)) {
            $process->setInput(json_encode($input));
        }

        $process->run();

        if (! $process->isSuccessful()) {
            return [
                'success' => false,
                'error' => $process->getErrorOutput(),
                'exitCode' => $process->getExitCode(),
            ];
        }

        $output = $process->getOutput();
        $decoded = json_decode($output, true);

        return [
            'success' => true,
            'data' => $decoded ?? $output,
            'exitCode' => $process->getExitCode(),
        ];
    }

    public function isAvailable(): bool
    {
        $process = new Process([$this->pythonPath, '--version']);
        $process->run();
        return $process->isSuccessful();
    }
}

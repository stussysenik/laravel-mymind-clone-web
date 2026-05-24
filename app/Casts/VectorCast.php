<?php

namespace App\Casts;

use Illuminate\Contracts\Database\Eloquent\CastsAttributes;

class VectorCast implements CastsAttributes
{
    public function get($model, string $key, mixed $value, array $attributes): ?array
    {
        if (is_null($value)) {
            return null;
        }

        if (is_string($value)) {
            return json_decode($value, true);
        }

        if (is_array($value)) {
            return $value;
        }

        if (is_resource($value)) {
            $contents = stream_get_contents($value);
            if ($contents === false) {
                return null;
            }

            return json_decode('[' . $contents . ']', true);
        }

        return null;
    }

    public function set($model, string $key, mixed $value, array $attributes): ?string
    {
        if (is_null($value)) {
            return null;
        }

        if (is_array($value)) {
            return '[' . implode(',', $value) . ']';
        }

        return $value;
    }
}

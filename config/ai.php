<?php

return [

    'default' => env('AI_PROVIDER', 'nim'),

    'providers' => [

        'nim' => [
            'driver' => 'nim',
            'api_key' => env('NVIDIA_NIM_API_KEY'),
            'base_url' => env('NVIDIA_NIM_BASE_URL', 'https://integrate.api.nvidia.com/v1'),
            'classify_model' => env('NIM_CLASSIFY_MODEL', 'meta/llama-3.1-8b-instruct'),
            'embed_model' => env('NIM_EMBED_MODEL', 'nvidia/nv-embed-qa-4'),
            'timeout' => 30,
        ],

        'zhipu' => [
            'driver' => 'zhipu',
            'api_key' => env('ZHIPU_API_KEY'),
            'base_url' => env('ZHIPU_API_BASE', 'https://open.bigmodel.cn/api/paas/v4'),
            'classify_model' => env('ZHIPU_CLASSIFY_MODEL', 'glm-4-0520'),
            'timeout' => 30,
        ],

        'gemini' => [
            'driver' => 'gemini',
            'api_key' => env('GOOGLE_API_KEY'),
            'embed_model' => env('GEMINI_EMBEDDING_MODEL', 'gemini-embedding-exp-03-07'),
            'timeout' => 15,
        ],

    ],

    'fallback_chain' => [
        'classify' => ['nim', 'zhipu'],
        'embed' => ['nim', 'gemini'],
    ],

    'classification' => [
        'system_prompt' => 'You classify content into types and generate relevant tags. Return JSON with: type (one of: article, image, note, product, book, video, audio, social, movie, website), title, summary, tags (array of 3-5 strings), confidence scores (0-1).',
        'temperature' => 0.1,
        'max_tokens' => 500,
    ],

    'embedding' => [
        'dimension' => 1536,
    ],

];

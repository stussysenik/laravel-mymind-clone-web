<?php

namespace App\Http\Controllers;

use Inertia\Inertia;

class GraphController extends Controller
{
    public function index()
    {
        return Inertia::render('Graph', [
            'graphRenderer' => 'three',
            'graphDimension' => '2d',
        ]);
    }
}

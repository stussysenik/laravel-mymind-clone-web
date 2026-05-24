<?php

namespace App\Actions;

use App\Models\Card;

class BulkCardAction
{
    public function emptyTrash(): int
    {
        return Card::where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('deleted_at')
            ->forceDelete();
    }

    public function restoreAll(): int
    {
        return Card::where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('deleted_at')
            ->restore();
    }

    public function archiveAll(): int
    {
        return Card::where('user_id', auth()->id() ?? 'demo-user')
            ->whereNull('archived_at')
            ->whereNull('deleted_at')
            ->update(['archived_at' => now()]);
    }

    public function unarchiveAll(): int
    {
        return Card::where('user_id', auth()->id() ?? 'demo-user')
            ->whereNotNull('archived_at')
            ->update(['archived_at' => null]);
    }
}

import { useEffect } from 'react'

import { useAuth } from 'src/auth'
import type { FeedCardRecord } from 'src/components/FeedCellShared/FeedCellShared'
import { supabase } from 'src/lib/supabaseClient'
import type { CardRow } from 'src/lib/types'

export function rowToFeedCardRecord(row: CardRow): FeedCardRecord {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    title: row.title,
    content: row.content,
    url: row.url,
    imageUrl: row.image_url,
    metadata: row.metadata,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    deletedAt: row.deleted_at,
  }
}

export function mergeFeedCardRecord<T extends FeedCardRecord>(
  base: T,
  patch: Partial<FeedCardRecord>
): T {
  return {
    ...base,
    ...patch,
    metadata: {
      ...(base.metadata ?? {}),
      ...(patch.metadata ?? {}),
    },
    tags: patch.tags ?? base.tags ?? [],
  }
}

export function useRealtimeCardUpdates(
  onCardUpdate: (card: FeedCardRecord) => void,
  enabled = true
) {
  const { currentUser } = useAuth()

  useEffect(() => {
    if (!enabled || !currentUser?.id) {
      return
    }

    const channel = supabase
      .channel(`cards-live-${currentUser.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'cards',
          filter: `user_id=eq.${currentUser.id}`,
        },
        (payload) => {
          if (!payload.new) {
            return
          }

          onCardUpdate(rowToFeedCardRecord(payload.new as CardRow))
        }
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR') {
          console.error('[RealtimeCards] Supabase channel error for user:', currentUser.id)
        }
      })

    const pollRecentCards = async () => {
      const { data, error } = await supabase
        .from('cards')
        .select('id,user_id,type,title,content,url,image_url,metadata,tags,created_at,updated_at,archived_at,deleted_at')
        .eq('user_id', currentUser.id)
        .order('updated_at', { ascending: false })
        .limit(20)

      if (error || !data) {
        if (error) console.error('[RealtimeCards] Poll error:', error.message)
        return
      }

      for (const row of data) {
        onCardUpdate(rowToFeedCardRecord(row as CardRow))
      }
    }

    void pollRecentCards()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [currentUser?.id, enabled, onCardUpdate])
}

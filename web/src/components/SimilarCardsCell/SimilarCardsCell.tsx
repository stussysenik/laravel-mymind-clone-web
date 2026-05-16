import type {
  SimilarCardsQuery,
  SimilarCardsQueryVariables,
} from 'types/graphql'
import type { CellSuccessProps, CellFailureProps } from '@redwoodjs/web'

import { getBrowserImageUrl } from 'src/lib/imageProxy'
import { resolveCardTitleText } from 'src/lib/cardText'

export const QUERY = gql`
  query SimilarCardsQuery($cardId: String!, $limit: Int) {
    similarCards(cardId: $cardId, limit: $limit) {
      id
      type
      title
      imageUrl
      metadata
      tags
    }
  }
`

export const Loading = () => (
  <div className="flex gap-3 overflow-x-auto hide-scrollbar py-2">
    {Array.from({ length: 3 }).map((_, i) => (
      <div
        key={i}
        className="flex-shrink-0 w-32 h-24 rounded-lg animate-pulse"
        style={{ backgroundColor: 'var(--shimmer-base)' }}
      />
    ))}
  </div>
)

export const Empty = () => (
  <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
    No similar cards found
  </p>
)

export const Failure = ({ error }: CellFailureProps) => (
  <p className="text-xs" style={{ color: 'var(--foreground-muted)' }}>
    {error?.message}
  </p>
)

export const Success = ({
  similarCards,
}: CellSuccessProps<SimilarCardsQuery, SimilarCardsQueryVariables>) => {
  if (!similarCards.length) return <Empty />

  return (
    <div className="flex gap-3 overflow-x-auto hide-scrollbar py-2">
      {similarCards.map((card) => {
        const displayTitle = resolveCardTitleText({
          title: card.title,
          type: card.type,
          metadata:
            card.metadata && typeof card.metadata === 'object'
              ? (card.metadata as Record<string, unknown>)
              : undefined,
        })

        return (
          <div
            key={card.id}
            className="flex-shrink-0 w-32 rounded-lg overflow-hidden cursor-pointer card-base"
          >
            {card.imageUrl && (
              <img
                src={getBrowserImageUrl(card.imageUrl) || card.imageUrl}
                alt={displayTitle}
                className="w-full h-20 object-cover"
                loading="lazy"
              />
            )}
            <div className="p-1.5">
              <p
                className="text-[10px] line-clamp-2"
                style={{ color: 'var(--foreground)' }}
                title={displayTitle}
              >
                {displayTitle}
              </p>
            </div>
          </div>
        )
      })}
    </div>
  )
}

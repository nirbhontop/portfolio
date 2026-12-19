import { Fragment, type ElementType, type ReactNode } from 'react'

interface Props {
  as?: ElementType
  text: string
  className?: string
  /** words (lowercased, punctuation stripped) to render in the accent style */
  emphasis?: string[]
  delay?: number
  id?: string
  after?: ReactNode
}

/** Splits text into masked words for the [data-split] reveal. Screen readers get the plain string. */
export function SplitText({ as: Tag = 'h2', text, className, emphasis = [], delay, id, after }: Props) {
  const words = text.split(' ')
  return (
    <Tag className={className} data-split="" data-delay={delay} aria-label={text} id={id}>
      {words.map((word, i) => {
        const key = word.toLowerCase().replace(/[^a-z]/g, '')
        return (
          <Fragment key={i}>
            <span className={`w${emphasis.includes(key) ? ' em' : ''}`} aria-hidden="true">
              <span>{word}</span>
            </span>
            {i < words.length - 1 ? ' ' : null}
          </Fragment>
        )
      })}
      {after}
    </Tag>
  )
}

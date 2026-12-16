import DOMPurify from 'dompurify'
import { marked } from 'marked'
import { createElement, type ReactNode } from 'react'

export interface MarkdownHeading {
  id: string
  text: string
  level: number
}

function slugifyHeading(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '')
}

function toReactNode(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent
  }
  if (!(node instanceof HTMLElement)) {
    return null
  }

  const tag = node.tagName.toLowerCase()
  const allowedTags = new Set([
    'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'em', 'a',
    'blockquote', 'code', 'pre', 'br', 'hr',
  ])
  if (!allowedTags.has(tag)) {
    return node.textContent
  }

  const children = Array.from(node.childNodes).map((child, index) =>
    toReactNode(child, index),
  )
  const props: Record<string, string | number> = { key }

  if (/^h[2-4]$/.test(tag)) {
    props.id = node.id
  }
  if (tag === 'pre' || tag === 'code') {
    props.className = 'selectable'
  }
  if (tag === 'a') {
    const href = node.getAttribute('href') ?? ''
    if (/^(https?:\/\/|mailto:|\/|#)/i.test(href)) {
      props.href = href
      if (/^https?:\/\//i.test(href)) {
        props.target = '_blank'
        props.rel = 'noopener noreferrer'
      }
    } else {
      return children
    }
  }

  return createElement(tag, props, ...children)
}

export function renderMarkdown(markdown: string): {
  nodes: ReactNode[]
  headings: MarkdownHeading[]
} {
  const generated = marked.parse(markdown, { gfm: true, breaks: false })
  if (typeof generated !== 'string') {
    return { nodes: [], headings: [] }
  }

  const safeHtml = DOMPurify.sanitize(generated, {
    ALLOWED_TAGS: [
      'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'em', 'a',
      'blockquote', 'code', 'pre', 'br', 'hr',
    ],
    ALLOWED_ATTR: ['href'],
    ALLOW_DATA_ATTR: false,
  })
  const parsed = new DOMParser().parseFromString(safeHtml, 'text/html')
  const headingIds = new Map<string, number>()
  const headings = Array.from(parsed.body.querySelectorAll('h2, h3')).map(
    (heading) => {
      const text = heading.textContent?.trim() ?? ''
      const baseId = slugifyHeading(text)
      const occurrence = headingIds.get(baseId) ?? 0
      headingIds.set(baseId, occurrence + 1)
      const id = occurrence === 0 ? baseId : `${baseId}-${occurrence + 1}`
      heading.id = id
      return {
        id,
        text,
        level: Number(heading.tagName.slice(1)),
      }
    },
  )
  const nodes = Array.from(parsed.body.childNodes).map((node, index) =>
    toReactNode(node, index),
  )

  return { nodes, headings }
}

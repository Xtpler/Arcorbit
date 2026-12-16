import { useEffect } from 'react'

const SELECTABLE = 'input, textarea, [contenteditable="true"], .selectable'

function isAllowedTarget(target: EventTarget | null): boolean {
  const element =
    target instanceof Element
      ? target
      : target instanceof Node
        ? target.parentElement
        : null
  if (element?.closest(SELECTABLE)) {
    return true
  }

  const selectionNode = window.getSelection()?.anchorNode
  const selectionElement =
    selectionNode instanceof Element
      ? selectionNode
      : selectionNode?.parentElement
  return Boolean(selectionElement?.closest(SELECTABLE))
}

function blockOutsideSelectable(event: Event) {
  if (!isAllowedTarget(event.target)) {
    event.preventDefault()
  }
}

function preventImageDrag(event: Event) {
  if (event.target instanceof HTMLImageElement) {
    event.preventDefault()
  }
}

export function CopyDeterrent() {
  useEffect(() => {
    if (!import.meta.env.PROD) {
      return undefined
    }

    // This client-side control is only a deterrent, not a content-protection boundary.
    document.body.classList.add('qg-copy-deterrent')
    document.addEventListener('copy', blockOutsideSelectable)
    document.addEventListener('cut', blockOutsideSelectable)
    document.addEventListener('dragstart', blockOutsideSelectable)
    document.addEventListener('dragstart', preventImageDrag)
    document.addEventListener('contextmenu', blockOutsideSelectable)
    document.querySelectorAll('img').forEach((image) => {
      image.draggable = false
    })

    return () => {
      document.body.classList.remove('qg-copy-deterrent')
      document.removeEventListener('copy', blockOutsideSelectable)
      document.removeEventListener('cut', blockOutsideSelectable)
      document.removeEventListener('dragstart', blockOutsideSelectable)
      document.removeEventListener('dragstart', preventImageDrag)
      document.removeEventListener('contextmenu', blockOutsideSelectable)
    }
  }, [])

  return null
}

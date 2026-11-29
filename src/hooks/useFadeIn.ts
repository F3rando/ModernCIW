'use client'

import { useEffect, useRef, RefObject } from 'react'

// Safety net in case IntersectionObserver is delayed or never fires.
const FALLBACK_CHECK_MS = 1500

/**
 * Fade-in on scroll as a progressive enhancement: content is visible by default
 * and is only hidden (.fade-pending) once JS runs, for elements that are below
 * the fold. It is always revealed on intersection, on timeout, or if
 * IntersectionObserver is unavailable.
 */
export function useFadeIn<T extends HTMLElement = HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    // Already on screen (or no observer support): just leave it visible.
    const alreadyVisible = element.getBoundingClientRect().top < window.innerHeight
    if (alreadyVisible || typeof IntersectionObserver === 'undefined') {
      element.classList.add('is-visible')
      return
    }

    const reveal = () => {
      element.classList.add('is-visible')
      cleanup()
    }
    // Observer-independent check: reveal once the element is actually in view.
    const checkInView = () => {
      if (element.getBoundingClientRect().top < window.innerHeight - 50) reveal()
    }
    const cleanup = () => {
      window.clearTimeout(timer)
      window.removeEventListener('scroll', checkInView)
      window.removeEventListener('resize', checkInView)
      observer.disconnect()
    }

    element.classList.add('fade-pending')
    const timer = window.setTimeout(checkInView, FALLBACK_CHECK_MS)
    window.addEventListener('scroll', checkInView, { passive: true })
    window.addEventListener('resize', checkInView)

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            reveal()
          }
        })
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px',
      }
    )

    observer.observe(element)

    return cleanup
  }, [])

  return ref
}

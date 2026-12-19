'use client'

import { useEffect, useRef, useState } from 'react'

export default function AnimatedSection({ children, style, delay = 0 }) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  const [reduceMotion, setReduceMotion] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) {
      const raf = requestAnimationFrame(() => {
        setReduceMotion(true)
        setVisible(true)
      })
      return () => cancelAnimationFrame(raf)
    }

    let timeoutId = null
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          timeoutId = setTimeout(() => setVisible(true), delay)
          observer.disconnect()
        }
      },
      { threshold: 0.1 }
    )
    if (ref.current) observer.observe(ref.current)
    return () => {
      observer.disconnect()
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [delay])

  return (
    <div
      ref={ref}
      style={{
        ...style,
        opacity: visible || reduceMotion ? 1 : 0,
        transform: visible || reduceMotion ? 'translateY(0)' : 'translateY(20px)',
        transition: reduceMotion ? 'none' : 'opacity 0.55s ease, transform 0.55s ease',
      }}
    >
      {children}
    </div>
  )
}

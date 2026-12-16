import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

interface Particle {
  x: number
  y: number
  radius: number
  speedX: number
  speedY: number
  alpha: number
  color: string
}

const PARTICLE_COUNT = 76

export function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const canvasValue = canvasRef.current
    if (canvasValue === null) {
      return undefined
    }
    const canvas: HTMLCanvasElement = canvasValue
    const contextValue = canvas.getContext('2d')
    if (contextValue === null) {
      return undefined
    }
    const context: CanvasRenderingContext2D = contextValue

    let width = 0
    let height = 0
    let frame = 0
    let particles: Particle[] = []

    function resize() {
      const bounds = canvas.getBoundingClientRect()
      width = bounds.width
      height = bounds.height
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5)
      canvas.width = Math.round(width * pixelRatio)
      canvas.height = Math.round(height * pixelRatio)
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
      particles = Array.from({ length: PARTICLE_COUNT }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 0.7 + Math.random() * 1.5,
        speedX: (Math.random() - 0.5) * 0.16,
        speedY: (Math.random() - 0.5) * 0.16,
        alpha: 0.12 + Math.random() * 0.35,
        color:
          Math.random() > 0.5
            ? '124, 58, 237'
            : '34, 211, 238',
      }))
    }

    function draw(animate: boolean) {
      context.clearRect(0, 0, width, height)
      for (const particle of particles) {
        if (animate) {
          particle.x += particle.speedX
          particle.y += particle.speedY
          if (particle.x < 0) particle.x = width
          if (particle.x > width) particle.x = 0
          if (particle.y < 0) particle.y = height
          if (particle.y > height) particle.y = 0
        }
        context.beginPath()
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2)
        context.fillStyle = `rgba(${particle.color}, ${particle.alpha})`
        context.fill()
      }
      if (animate && document.visibilityState === 'visible') {
        frame = window.requestAnimationFrame(() => draw(true))
      }
    }

    function syncVisibility() {
      window.cancelAnimationFrame(frame)
      if (document.visibilityState === 'visible' && !reduceMotion) {
        frame = window.requestAnimationFrame(() => draw(true))
      } else {
        draw(false)
      }
    }

    resize()
    draw(false)
    if (!reduceMotion && document.visibilityState === 'visible') {
      frame = window.requestAnimationFrame(() => draw(true))
    }
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', syncVisibility)

    return () => {
      window.cancelAnimationFrame(frame)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', syncVisibility)
    }
  }, [reduceMotion])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 size-full"
    />
  )
}

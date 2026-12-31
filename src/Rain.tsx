import { useEffect, useRef } from 'react'

type Drop = { x: number, y: number, depth: number, lean: number }
type Ripple = { x: number, y: number, age: number, size: number }

const LAYERS = 4 // drops are drawn in batches, from far to near
const FADE_MS = 900 // matches the opacity transition in App.css
const random = (min: number, max: number) => min + Math.random() * (max - min)

/** Sideways travel per pixel fallen. Overlapping slow waves, so gusts never look regular. */
function windAt(seconds: number): number {
  return -0.2 - 0.09 * Math.sin(seconds * 0.43) - 0.06 * Math.sin(seconds * 1.13 + 1.7) - 0.03 * Math.sin(seconds * 2.7 + 0.4)
}

/** Falling rain with depth, gusts and ripples on the lake. Draws nothing while inactive. */
export function Rain({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !active || typeof matchMedia !== 'function') return
    const context = canvas.getContext('2d')
    if (!context) return

    const still = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0
    let height = 0
    let lakeTop = 0
    let drops: Drop[] = []
    let ripples: Ripple[] = []
    let frame = 0
    let last = 0

    function resize() {
      width = canvas!.clientWidth
      height = canvas!.clientHeight
      const ratio = Math.min(devicePixelRatio || 1, 2)
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      // The picture is anchored to the bottom and covers the scene; the lake is its lowest 7%.
      lakeTop = height - 0.07 * Math.max(height, width * 0.5625)
      const count = Math.min(900, Math.round((width * height) / 1300))
      drops = Array.from({ length: count }, () => ({
        x: random(-0.1, 1.35) * width,
        y: random(-0.1, 1) * height,
        depth: Math.random() ** 1.8, // many far drops, few near ones
        lean: random(-0.045, 0.045),
      }))
    }

    function draw(seconds: number, step: number) {
      const wind = windAt(seconds)
      context!.clearRect(0, 0, width, height)
      context!.lineCap = 'round'

      for (let layer = 0; layer < LAYERS; layer++) {
        const near = (layer + 0.5) / LAYERS
        const streak = new Path2D()
        const tip = new Path2D()
        for (const drop of drops) {
          if (Math.min(LAYERS - 1, Math.floor(drop.depth * LAYERS)) !== layer) continue
          const slope = wind + drop.lean
          const fall = (520 + 880 * drop.depth) * step
          drop.y += fall
          drop.x += fall * slope
          if (drop.y > height + 40) {
            drop.y = random(-80, -10)
            drop.x = random(-0.1, 1.35) * width
          }
          const length = 9 + 30 * drop.depth
          const topX = drop.x - slope * length
          streak.moveTo(topX, drop.y - length)
          streak.lineTo(drop.x, drop.y)
          // A brighter lower end makes each streak taper instead of looking like a ruled line.
          tip.moveTo(drop.x - slope * length * 0.4, drop.y - length * 0.4)
          tip.lineTo(drop.x, drop.y)
        }
        context!.lineWidth = 0.6 + near * 1.1
        context!.strokeStyle = `rgba(206, 220, 238, ${0.1 + near * 0.13})`
        context!.stroke(streak)
        context!.strokeStyle = `rgba(226, 236, 248, ${0.08 + near * 0.24})`
        context!.stroke(tip)
      }

      if (Math.random() < step * (14 + width / 45)) {
        const y = random(lakeTop, height - 4)
        ripples.push({ x: random(0, width), y, age: 0, size: 3 + (9 * (y - lakeTop)) / (height - lakeTop) })
      }
      ripples = ripples.filter((ripple) => (ripple.age += step) < 0.7)
      context!.lineWidth = 0.9
      for (const { x, y, age, size } of ripples) {
        const life = age / 0.7
        context!.beginPath()
        context!.ellipse(x, y, size * (0.25 + life), size * (0.25 + life) * 0.28, 0, 0, Math.PI * 2)
        context!.strokeStyle = `rgba(196, 212, 230, ${0.42 * (1 - life)})`
        context!.stroke()
      }
    }

    function tick(now: number) {
      // Cap the step so rain doesn't jump after the tab was in the background.
      draw(now / 1000, last ? Math.min(0.05, (now - last) / 1000) : 0)
      last = now
      frame = requestAnimationFrame(tick)
    }

    function start() {
      cancelAnimationFrame(frame)
      last = 0
      if (still.matches) draw(0, 0) // one quiet, motionless frame
      else frame = requestAnimationFrame(tick)
    }

    const observer = new ResizeObserver(() => {
      resize()
      if (still.matches) draw(0, 0)
    })
    resize()
    observer.observe(canvas)
    still.addEventListener('change', start)
    start()

    return () => {
      observer.disconnect()
      still.removeEventListener('change', start)
      // Keep falling while the scene fades to the next mood.
      setTimeout(() => cancelAnimationFrame(frame), FADE_MS)
    }
  }, [active])

  return <canvas ref={canvasRef} className="scene-rain" />
}

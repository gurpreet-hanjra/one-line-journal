import { useEffect, useRef } from 'react'

type Drop = { x: number, y: number, depth: number, lean: number, pace: number, glint: number, land: number }
type Ripple = { x: number, y: number, age: number, size: number }
type Veil = { x: number, width: number, pace: number, phase: number }

const FADE_MS = 900 // matches the opacity transition in App.css
const RIPPLE_SECONDS = 1.3
const random = (min: number, max: number) => min + Math.random() * (max - min)

/** Sideways travel per pixel fallen. Overlapping slow waves, so the wind never looks regular. */
function windAt(seconds: number): number {
  return -0.11 - 0.045 * Math.sin(seconds * 0.21) - 0.03 * Math.sin(seconds * 0.53 + 1.7) - 0.012 * Math.sin(seconds * 1.3 + 0.4)
}

function sprite(width: number, height: number, paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (context) paint(context)
  return canvas
}

/** One soft drop: blurred sides, fading out towards the top like motion blur. */
function dropSprite(): HTMLCanvasElement {
  return sprite(12, 96, (context) => {
    const along = context.createLinearGradient(0, 0, 0, 96)
    along.addColorStop(0, 'rgba(222, 232, 245, 0)')
    along.addColorStop(0.55, 'rgba(222, 232, 245, 0.35)')
    along.addColorStop(0.9, 'rgba(236, 243, 251, 1)')
    along.addColorStop(1, 'rgba(236, 243, 251, 0)')
    context.fillStyle = along
    context.fillRect(0, 0, 12, 96)
    context.globalCompositeOperation = 'destination-in'
    const across = context.createLinearGradient(0, 0, 12, 0)
    across.addColorStop(0, 'rgba(0, 0, 0, 0)')
    across.addColorStop(0.5, 'rgba(0, 0, 0, 1)')
    across.addColorStop(1, 'rgba(0, 0, 0, 0)')
    context.fillStyle = across
    context.fillRect(0, 0, 12, 96)
  })
}

/** A pale, blurry curtain: rain too far away to see as drops. */
function veilSprite(): HTMLCanvasElement {
  return sprite(128, 128, (context) => {
    const glow = context.createRadialGradient(64, 64, 0, 64, 64, 64)
    glow.addColorStop(0, 'rgba(190, 206, 226, 1)')
    glow.addColorStop(0.5, 'rgba(190, 206, 226, 0.4)')
    glow.addColorStop(1, 'rgba(190, 206, 226, 0)')
    context.fillStyle = glow
    context.fillRect(0, 0, 128, 128)
  })
}

/** Falling rain with depth, gentle wind and ripples on the lake. Draws nothing while inactive. */
export function Rain({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !active || typeof matchMedia !== 'function') return
    const context = canvas.getContext('2d')
    if (!context) return

    const still = matchMedia('(prefers-reduced-motion: reduce)')
    const dropImage = dropSprite()
    const veilImage = veilSprite()
    let width = 0
    let height = 0
    let ratio = 1
    let lakeTop = 0
    let drops: Drop[] = []
    let veils: Veil[] = []
    let ripples: Ripple[] = []
    let frame = 0
    let last = 0

    function newDrop(y: number): Drop {
      const depth = Math.random() ** 2 // mostly fine, distant rain; few near drops
      return {
        x: random(-0.05, 1.2) * width,
        y,
        depth,
        lean: random(-0.022, 0.022),
        pace: random(0.82, 1.18),
        glint: random(0.55, 1),
        // Distant drops meet the far side of the lake; near ones fall past the bottom edge.
        land: lakeTop + (height - lakeTop) * (depth * 2.4 + random(0, 0.35)),
      }
    }

    function resize() {
      width = canvas!.clientWidth
      height = canvas!.clientHeight
      ratio = Math.min(devicePixelRatio || 1, 2)
      canvas!.width = Math.round(width * ratio)
      canvas!.height = Math.round(height * ratio)
      // The lake is the lowest 157 of the drawing's 460 units; see Scene.tsx.
      const drawing = canvas!.parentElement?.querySelector('.landscape')?.clientHeight || height
      lakeTop = height - 157 * Math.max(drawing / 460, width / 1600)
      const count = Math.min(1000, Math.round((width * height) / 1050))
      drops = Array.from({ length: count }, () => newDrop(random(-0.1, 1) * height))
      veils = Array.from({ length: 4 }, (_, i) => ({
        x: (i / 4 + random(0, 0.2)) * width, width: random(0.35, 0.7) * width, pace: random(7, 16), phase: random(0, 6),
      }))
      ripples = []
    }

    function draw(seconds: number, step: number) {
      const wind = windAt(seconds)
      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      context!.clearRect(0, 0, width, height)

      for (const veil of veils) {
        veil.x -= veil.pace * step
        if (veil.x < -veil.width) veil.x = width
        context!.globalAlpha = 0.07 + 0.035 * Math.sin(seconds * 0.3 + veil.phase)
        context!.drawImage(veilImage, veil.x, height * 0.1, veil.width, height * 0.95)
      }

      for (const drop of drops) {
        const slope = wind + drop.lean
        const fall = (190 + 330 * drop.depth) * drop.pace * step
        drop.y += fall
        drop.x += fall * slope
        if (drop.y > drop.land) {
          if (drop.land < height && Math.random() < 0.55) {
            const nearness = (drop.land - lakeTop) / (height - lakeTop)
            ripples.push({ x: drop.x, y: drop.land, age: 0, size: 3 + 8 * nearness })
          }
          Object.assign(drop, newDrop(random(-70, -5)))
          continue
        }
        const length = 11 + 21 * drop.depth
        const thickness = 1.5 + 1.9 * drop.depth
        const across = Math.hypot(1, slope)
        const cos = ratio / across
        const sin = (-slope * ratio) / across
        // Rotate the drop so it points the way it is falling.
        context!.setTransform(cos, sin, -sin, cos, drop.x * ratio, drop.y * ratio)
        context!.globalAlpha = (0.2 + 0.34 * drop.depth) * drop.glint
        context!.drawImage(dropImage, -thickness / 2, -length, thickness, length)
      }

      context!.setTransform(ratio, 0, 0, ratio, 0, 0)
      ripples = ripples.filter((ripple) => (ripple.age += step) < RIPPLE_SECONDS)
      context!.strokeStyle = 'rgb(196, 212, 230)'
      context!.lineWidth = 0.8
      for (const { x, y, age, size } of ripples) {
        const life = age / RIPPLE_SECONDS
        const radius = size * (0.2 + Math.sqrt(life))
        context!.globalAlpha = 0.36 * (1 - life) ** 1.5
        context!.beginPath()
        context!.ellipse(x, y, radius, radius * 0.26, 0, 0, Math.PI * 2)
        context!.stroke()
      }
      context!.globalAlpha = 1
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
      if (canvas.clientWidth === width && canvas.clientHeight === height) return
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

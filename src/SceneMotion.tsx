import { useEffect, useRef } from 'react'
import type { Mood } from './journal'

/*
 * Small movements laid over the rendered picture: water, chimney smoke and distant birds.
 * All positions are pixels in the large picture. The small one is the same picture, cropped.
 */
const PICTURE = { width: 2400, height: 1350 }
const SMALL_CROP_LEFT = 652
const ANCHOR_X = 0.62 // object-position in App.css
const LAKE_TOP = 1236
const LAKE_DEPTH = PICTURE.height - LAKE_TOP
const SMOKE = { left: 1610, top: 870, width: 260, height: 240, chimneyX: 1661, chimneyY: 1106 }
const BIRD_HEIGHT = 720 // above the bottom edge: just over the ridge
const FRAME_MS = 1000 / 30
const EASE_IN_SECONDS = 1.5
// Setting up the water blocks a phone for a moment, so it waits until every transition is over.
const SETTLE_MS = 1100
// A device that can't keep up gets the still picture back, which costs nothing.
const SLOW_FRAME_MS = 50
const SLOW_FRAMES = 45

// Where the water begins, left to right.
const SHORE: [x: number, y: number][] = [
  [0, 1247], [700, 1245], [900, 1251], [1100, 1258], [1200, 1266], [1320, 1274], [1500, 1279], [1590, 1280],
  [1690, 1276], [1790, 1269], [1840, 1262], [2030, 1264], [2060, 1247], [2400, 1246],
]
// The jetty stands still: its deck, and each post down to the water (left edge, top, bottom).
const DECK: [x: number, y: number][] = [
  [1555, 1248], [1600, 1253], [1700, 1276], [1770, 1293], [1815, 1303], [1815, 1310], [1760, 1310], [1700, 1294], [1600, 1268], [1555, 1260],
]
const POSTS: [x: number, top: number, bottom: number][] = [
  [1584, 1254, 1304], [1600, 1256, 1310], [1615, 1261, 1314], [1632, 1265, 1322], [1652, 1269, 1328], [1673, 1275, 1336],
  [1696, 1270, 1336], [1721, 1275, 1350], [1749, 1281, 1350], [1771, 1286, 1322], [1802, 1292, 1332],
]

const VERTEX = `
attribute vec2 corner;
varying vec2 at;
void main() { at = vec2(corner.x, 1.0 - corner.y); gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0); }`

// Shifts the picture's own reflections along slow waves, which get finer towards the far shore.
const FRAGMENT = `
precision highp float;
varying vec2 at;
uniform sampler2D picture;
uniform sampler2D water;
uniform vec2 view;    // left edge and width of the visible part, in picture pixels
uniform vec2 crop;    // the same for the loaded picture
uniform float seconds;
uniform float strength;
void main() {
  float x = view.x + at.x * view.y;
  float near = at.y;
  float row = 15.0 / (near + 0.28);
  float a = sin(row * 1.7 + seconds * 1.15 + x * 0.011 + 1.3 * sin(x * 0.0043 + seconds * 0.23));
  float b = sin(row * 3.1 - seconds * 0.85 - x * 0.019);
  float c = sin(row * 5.3 + seconds * 1.9 + x * 0.047);
  float wave = (a * 0.5 + b * 0.3 + c * 0.2) * strength;
  vec2 shift = vec2(wave * (0.8 + 7.0 * near), (b * 0.6 + c * 0.4) * strength * (0.2 + 2.2 * near));
  vec2 here = vec2((x - crop.x) / crop.y, at.y);
  vec2 from = here + shift / vec2(crop.y, ${LAKE_DEPTH}.0);
  vec3 colour = texture2D(picture, clamp(from, vec2(0.001, 0.01), vec2(0.999, 0.99))).rgb;
  float light = dot(colour, vec3(0.3, 0.6, 0.1));
  colour *= 1.0 + wave * (0.1 + 0.5 * light);
  float cover = texture2D(water, here).a;
  gl_FragColor = vec4(colour * cover, cover);
}`

type Water = { resize: (left: number, width: number) => void, draw: (seconds: number, strength: number) => void, stop: () => void }

function lakeCanvas(width: number, paint: (context: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = LAKE_DEPTH
  const context = canvas.getContext('2d')
  if (context) paint(context)
  return canvas
}

function trace(context: CanvasRenderingContext2D, points: [number, number][]) {
  context.beginPath()
  for (const [x, y] of points) context.lineTo(x, y)
  context.closePath()
  context.fill()
}

// Where there is water, for each of the two picture sizes. Drawn once.
const masks: Record<number, HTMLCanvasElement> = {}

function waterMask(width: number, cropLeft: number): HTMLCanvasElement {
  return lakeCanvas(width, (context) => {
    context.translate(-cropLeft, -LAKE_TOP)
    context.filter = 'blur(2px)'
    trace(context, [...SHORE, [PICTURE.width + 20, PICTURE.height + 20], [-20, PICTURE.height + 20]])
    context.filter = 'blur(0.7px)'
    context.globalCompositeOperation = 'destination-out'
    trace(context, DECK)
    for (const [x, top, bottom] of POSTS) context.fillRect(x - 1, top, 11, bottom - top)
  })
}

/** Returns null where WebGL is missing or the picture can't be read; the lake then stays still. */
function createWater(canvas: HTMLCanvasElement, image: HTMLImageElement): Water | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, powerPreference: 'low-power' })
  const program = gl?.createProgram()
  if (!gl || !program) return null
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)

  const width = image.naturalWidth
  const cropLeft = width < PICTURE.width ? SMALL_CROP_LEFT : 0
  const picture = lakeCanvas(width, (context) => context.drawImage(image, 0, -LAKE_TOP))
  const water = (masks[width] ??= waterMask(width, cropLeft))

  try {
    ;[picture, water].forEach((source, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    })
  } catch {
    return null
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'corner')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  gl.uniform1i(uniform('picture'), 0)
  gl.uniform1i(uniform('water'), 1)
  gl.uniform2f(uniform('crop'), cropLeft, width)
  const view = uniform('view')
  const time = uniform('seconds')
  const amount = uniform('strength')

  return {
    resize(left, visible) {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(view, left, visible)
    },
    draw(seconds, strength) {
      gl.uniform1f(time, seconds)
      gl.uniform1f(amount, strength)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    },
    // Frees the graphics memory, unless React is only re-running the effect on the same canvas.
    stop: () => setTimeout(() => {
      if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext()
    }),
  }
}

const PUFFS = 40
const PUFF_SECONDS = 9

/** Every puff is a function of time alone, so nothing needs to be kept between frames. */
function drawSmoke(context: CanvasRenderingContext2D, puff: HTMLCanvasElement, seconds: number, strength: number) {
  context.clearRect(0, 0, SMOKE.width, SMOKE.height)
  for (let i = 0; i < PUFFS; i++) {
    const turn = seconds / PUFF_SECONDS + i / PUFFS
    const age = turn % 1
    const seed = Math.sin((Math.floor(turn) * 7.3 + i) * 12.9) // steady per puff, different each time round
    const size = 13 + 50 * age
    const x = SMOKE.chimneyX - SMOKE.left + 95 * age ** 1.6 + (9 * seed + 7 * Math.sin(seconds * 0.5 + age * 5)) * age
    const y = SMOKE.chimneyY - SMOKE.top - 185 * age ** 0.85
    context.globalAlpha = strength * 0.17 * Math.min(1, age * 9) * (1 - age) ** 1.5
    context.drawImage(puff, x - size / 2, y - size / 2, size, size)
  }
}

function puffSprite(colour: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')
  if (!context) return canvas
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32)
  glow.addColorStop(0, `rgba(${colour}, 1)`)
  glow.addColorStop(0.5, `rgba(${colour}, 0.5)`)
  glow.addColorStop(1, `rgba(${colour}, 0)`)
  context.fillStyle = glow
  context.fillRect(0, 0, 64, 64)
  return canvas
}

const SMOKE_COLOUR: Partial<Record<Mood, string>> = { calm: '244, 218, 214', meh: '226, 231, 234' }
const HAS_BIRDS: Mood[] = ['happy', 'calm']
const FLOCK: [x: number, y: number, size: number][] = [[0, 16, 1], [26, 7, 0.85], [44, 20, 0.95], [66, 2, 0.75], [88, 15, 0.8]]

/** Lies over the picture; expects to share a parent with its <img>. */
export function SceneMotion({ mood, paused }: { mood: Mood, paused: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const waterRef = useRef<HTMLCanvasElement>(null)
  const smokeRef = useRef<HTMLCanvasElement>(null)
  const smokeColour = SMOKE_COLOUR[mood]
  const pausedRef = useRef(paused)
  const runRef = useRef<() => void>(undefined)

  useEffect(() => {
    const root = rootRef.current
    const image = root?.parentElement?.querySelector('img')
    if (!root || !image || typeof matchMedia !== 'function') return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const smokeContext = smokeRef.current?.getContext('2d')
    const puff = smokeColour ? puffSprite(smokeColour) : null
    let water: Water | null = null
    let frame = 0
    let last = 0
    let began = 0
    let onScreen = true
    let previous = 0
    let slowFrames = 0
    let tooSlow = false
    let ready = false
    let settle: ReturnType<typeof setTimeout> | undefined

    function draw(seconds: number, strength: number) {
      water?.draw(seconds, strength)
      if (smokeContext && puff) drawSmoke(smokeContext, puff, seconds, strength)
    }

    function layout() {
      const { clientWidth: width, clientHeight: height } = root!
      const loadedWidth = image!.naturalWidth || PICTURE.width
      const scale = Math.max(width / loadedWidth, height / PICTURE.height)
      const cropLeft = loadedWidth < PICTURE.width ? SMALL_CROP_LEFT : 0
      // Left edge of the visible part, in picture pixels.
      const left = cropLeft + ((loadedWidth * scale - width) * ANCHOR_X) / scale
      const ratio = Math.min(devicePixelRatio || 1, 2)
      root!.style.setProperty('--bird-height', `${Math.round(BIRD_HEIGHT * scale)}px`)

      const lake = waterRef.current
      if (lake) {
        lake.style.height = `${LAKE_DEPTH * scale}px`
        lake.width = Math.round(width * ratio)
        lake.height = Math.round(LAKE_DEPTH * scale * ratio)
        water?.resize(left, width / scale)
      }
      const smoke = smokeRef.current
      if (smoke) {
        smoke.style.left = `${(SMOKE.left - left) * scale}px`
        smoke.style.bottom = `${(PICTURE.height - SMOKE.top - SMOKE.height) * scale}px`
        smoke.style.width = `${SMOKE.width * scale}px`
        smoke.style.height = `${SMOKE.height * scale}px`
        smoke.width = Math.round(SMOKE.width * scale * ratio)
        smoke.height = Math.round(SMOKE.height * scale * ratio)
        smokeContext?.setTransform(smoke.width / SMOKE.width, 0, 0, smoke.height / SMOKE.height, 0, 0)
      }
      // Resizing wipes the canvases, and a paused scene has no next frame to fill them.
      if (began) draw(last / 1000, 1)
    }

    function tick(now: number) {
      // Counts up on late frames and down on good ones, so one hiccup doesn't stop it.
      if (previous && now - previous > SLOW_FRAME_MS) slowFrames += 1
      else slowFrames = Math.max(0, slowFrames - 1)
      previous = now
      if (slowFrames > SLOW_FRAMES) {
        tooSlow = true
        root!.classList.add('is-still')
        return
      }
      frame = requestAnimationFrame(tick)
      // Slow movement looks the same at half the frames, for half the work.
      if (now - last < FRAME_MS - 4) return
      last = now
      began ||= now
      const seconds = now / 1000
      const strength = Math.min(1, (now - began) / 1000 / EASE_IN_SECONDS)
      draw(seconds, strength)
    }

    function run() {
      cancelAnimationFrame(frame)
      previous = 0
      if (ready && onScreen && !tooSlow && !pausedRef.current && image!.complete && image!.naturalWidth) frame = requestAnimationFrame(tick)
    }

    function begin() {
      if (pausedRef.current || !image!.complete || !image!.naturalWidth) return
      ready = true
      if (waterRef.current) water = createWater(waterRef.current, image!)
      root!.classList.toggle('has-water', water !== null)
      layout()
      run()
    }

    function beginSoon() {
      clearTimeout(settle)
      settle = setTimeout(begin, SETTLE_MS)
    }

    // A scene that was paused before it got going starts once it is back.
    runRef.current = () => (ready || pausedRef.current ? run() : beginSoon())
    const sizes = new ResizeObserver(layout)
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting
      run()
    })
    // Loads again if turning the phone swaps the small picture for the large one.
    image.addEventListener('load', beginSoon)
    beginSoon()
    sizes.observe(root)
    visibility.observe(root)

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      image.removeEventListener('load', beginSoon)
      sizes.disconnect()
      visibility.disconnect()
      water?.stop()
    }
  }, [smokeColour])

  // Pausing keeps the last frame on screen.
  useEffect(() => {
    pausedRef.current = paused
    runRef.current?.()
  }, [paused])

  return (
    <div ref={rootRef} className="scene-motion">
      <canvas ref={waterRef} className="scene-water" />
      {smokeColour && <canvas ref={smokeRef} className="scene-smoke" />}
      {HAS_BIRDS.includes(mood) && (
        <svg className="scene-birds" viewBox="0 0 110 36">
          {FLOCK.map(([x, y, size], i) => (
            <g key={x} transform={`translate(${x} ${y}) scale(${size})`}>
              <path style={{ animationDelay: `${i * -0.37}s`, animationDuration: `${2.6 + i * 0.23}s` }} d="M0 2Q5 0 8 6Q11 0 16 2Q11.5 2.5 8 8Q4.5 2.5 0 2Z" />
            </g>
          ))}
        </svg>
      )}
    </div>
  )
}

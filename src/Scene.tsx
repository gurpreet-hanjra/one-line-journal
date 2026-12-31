import type { Mood } from './journal'
import { Rain } from './Rain'

const STARS: [x: number, y: number, r: number][] = [
  [628, 128, 1.4], [668, 34, 1], [702, 158, 1.1], [738, 118, 1.7], [790, 62, 1.1], [812, 150, 1.3], [852, 112, 1], [866, 40, 1.6],
  [902, 92, 1.1], [968, 60, 1.4], [990, 118, 1], [60, 90, 1.4], [150, 40, 1], [230, 150, 1.6], [330, 70, 1.2], [410, 130, 1],
  [480, 50, 1.6], [545, 100, 1.1], [1060, 50, 1.5], [1130, 120, 1], [1210, 60, 1.3], [1290, 140, 1.6], [1370, 40, 1], [1450, 110, 1.4], [1540, 70, 1.1],
]

// Pines on the far shore: position, foot, height.
const FAR_PINES: [x: number, y: number, h: number][] = [
  [600, 304, 34], [618, 305, 44], [637, 305, 30], [655, 306, 38], [1010, 303, 42], [1030, 303, 54], [1052, 303, 38], [1076, 303, 48],
  [40, 303, 40], [64, 303, 52], [92, 303, 36], [180, 303, 46], [206, 303, 34], [330, 303, 50], [356, 303, 38], [470, 304, 44], [494, 304, 32],
  [1190, 303, 40], [1216, 303, 52], [1320, 303, 36], [1346, 303, 48], [1470, 303, 42], [1496, 303, 54], [1560, 303, 38],
]
const NEAR_PINES: [x: number, y: number, h: number][] = [
  [606, 446, 118], [648, 450, 82], [380, 446, 130], [426, 450, 92], [120, 448, 124], [1236, 446, 126], [1284, 448, 88], [1500, 448, 116],
]

function Pine({ x, y, h, className }: { x: number, y: number, h: number, className: string }) {
  const w = h * 0.24
  return (
    <g className={className}>
      <path className="trunk" d={`M${x - h * 0.03} ${y}V${y - h * 0.2}h${h * 0.06}V${y}Z`} />
      <path d={`M${x} ${y - h}L${x + w * 0.62} ${y - h * 0.6}H${x + w * 0.32}L${x + w * 0.85} ${y - h * 0.34}H${x + w * 0.45}L${x + w} ${y - h * 0.1}H${x - w}L${x - w * 0.45} ${y - h * 0.34}H${x - w * 0.85}L${x - w * 0.32} ${y - h * 0.6}H${x - w * 0.62}Z`} />
    </g>
  )
}

function Cloud({ x, y, scale = 1, className = '' }: { x: number, y: number, scale?: number, className?: string }) {
  return (
    <g className={`cloud ${className}`}>
      <path
        transform={`translate(${x} ${y}) scale(${scale})`}
        d="M14 40a14 14 0 0 1 2-28a25 25 0 0 1 46-4a18 18 0 0 1 28 10a11.5 11.5 0 0 1 2 22Z"
      />
    </g>
  )
}

/**
 * A lake by the mountains. The mood sets the weather and the hour sets the light, both through
 * the colours in App.css. Phones see the middle of the picture, wide screens all of it.
 * Purely decorative; the mood is always also available as text.
 */
export function Scene({ mood, night }: { mood: Mood, night: boolean }) {
  return (
    <div className="scene" data-mood={mood} data-time={night ? 'night' : 'day'} aria-hidden="true">
      <svg className="landscape" viewBox="0 0 1600 460" preserveAspectRatio="xMidYMax slice">
        <g className="stars">
          {STARS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
          <path className="shooting-star" d="M826 142L892 116" />
        </g>
        <g className="orb">
          <circle className="halo" cx="936" cy="168" r="50" />
          <circle className="halo" cx="936" cy="168" r="37" />
          <circle cx="936" cy="168" r="24" />
        </g>
        <Cloud x={612} y={172} scale={0.9} />
        <Cloud x={1130} y={110} scale={1.3} className="is-slow" />
        <Cloud x={280} y={130} scale={1.4} className="is-slow" />
        <g className="overcast">
          <Cloud x={700} y={104} scale={1.5} className="is-slow" />
          <Cloud x={860} y={132} scale={1.7} />
          <Cloud x={480} y={110} scale={1.6} />
          <Cloud x={60} y={90} scale={1.7} />
          <Cloud x={1300} y={120} scale={1.8} />
        </g>

        <path className="mountain-far" d="M0 304V236L90 196L170 240L290 168L400 238L500 200L590 246L668 206L742 250L850 196L930 244L1010 204L1090 240L1200 164L1310 236L1400 196L1500 242L1600 206V304Z" />
        <path className="mountain" d="M0 304V270L120 226L230 282L350 214L470 286L560 262L640 288L752 196L812 246L836 236L920 288L1040 250L1130 286L1260 206L1380 280L1480 236L1600 284V304Z" />
        <path className="snow" d="M752 196L776 216L765 226L754 216L742 228L729 215ZM350 214L372 228L358 236L348 229L338 236L326 230ZM1260 206L1284 221L1270 230L1259 222L1247 231L1236 222Z" />
        <path className="far-shore" d="M0 306V288Q200 276 420 290T800 298T1180 288T1600 290V306Z" />
        {FAR_PINES.map(([x, y, h]) => <Pine key={x} x={x} y={y} h={h} className="pine-far" />)}

        <rect className="lake" y="303" width="1600" height="160" />
        <g className="glimmer">
          <path d="M912 316h48M920 327h38M906 339h52M922 352h30M912 366h44" />
        </g>
        <path className="ripples" d="M640 330h46M700 346h30M800 324h36M846 374h44M620 366h32M1080 334h60M1160 362h44M480 340h54M360 366h40M200 334h60M90 362h44M1340 338h58M1440 366h40" />

        {/* The red house on its own spit of land. */}
        <path className="spit" d="M800 326Q838 304 900 306Q1000 296 1120 300Q1250 300 1330 304Q1180 314 1090 326Q960 344 800 326Z" />
        <g className="smoke">
          <circle cx="887" cy="246" r="4" /><circle cx="891" cy="237" r="5.5" /><circle cx="889" cy="225" r="7" />
        </g>
        <path className="chimney" d="M882 254h9v22h-9Z" />
        <path className="house-side" d="M880 280H916V312H880Z" />
        <path className="house" d="M846 312V281L863 262L880 281V312Z" />
        <path className="roof" d="M863 257H899L920 282H883L863 260L845 282L841 279Z" />
        <path className="window" d="M857 284h12v11h-12ZM888 288h9v10h-9ZM902 288h9v10h-9Z" />
        <path className="jetty" d="M826 325h26M832 325v10M845 325v10" />
        <path className="window-light" d="M858 336h12M888 338h22M860 346h9" />

        <g className="boat">
          <path className="boat-light" d="M704 392h34M711 400h20" />
          <path className="sail" d="M722 336V376H748Q744 350 722 336Z" />
          <path className="sail is-front" d="M718 344V376H702Q706 356 718 344Z" />
          <path className="mast" d="M720 332V380" />
          <path className="hull" d="M694 379H752Q747 392 737 392H708Q698 392 694 379Z" />
        </g>

        <path className="near-shore" d="M0 462V428Q160 408 330 426T640 428T960 438T1240 424T1600 430V462Z" />
        {NEAR_PINES.map(([x, y, h]) => <Pine key={x} x={x} y={y} h={h} className="pine" />)}
        <path className="reeds" d="M962 440q-2-20-9-30M968 440q0-26 2-40M974 440q3-18 10-26M790 438q-1-12-6-19M795 438q1-14 3-22" />
      </svg>
      <Rain active={mood === 'sad'} />
    </div>
  )
}

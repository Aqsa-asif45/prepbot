import { motion, useReducedMotion } from 'motion/react'

// Small moving pictures for the Tips page. Each one goes from the problem to the fix, then starts again.
// They are decoration (the tip is written next to them), so screen readers skip them.

const CREAM = '#fff0d9'
const ORANGE = '#e58f4f'
const GLOW = '#ffb877'
const MINT = '#9fe8c5'
const DIM = '#2b5550'

// Returns the animation values for "from problem to fix". People who ask for less motion see only the fix.
function useStory(delay = 0) {
  const still = useReducedMotion()
  return {
    to: (problem, fix) => (still ? fix : [problem, problem, fix, fix, problem]),
    transition: still
      ? { duration: 0 }
      : { duration: 6, times: [0, 0.18, 0.4, 0.9, 1], ease: 'easeInOut', repeat: Infinity, delay },
  }
}

function Picture({ children }) {
  return (
    <svg viewBox="0 0 280 170" aria-hidden className="block w-full bg-[#0f4140]">
      {children}
    </svg>
  )
}

function Head({ x, y, ...circle }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <motion.path d="M-36 62C-36 38-20 28 0 28S36 38 36 62V90H-36Z" {...circle} />
      <motion.circle r="22" {...circle} />
    </g>
  )
}

// Loud, messy sound waves become calm.
export function QuietPicture() {
  const { to, transition } = useStory()
  return (
    <Picture>
      {Array.from({ length: 17 }, (_, i) => {
        const height = 34 + Math.abs(Math.sin(i * 2.3) * 62) + (i % 3) * 10
        return (
          <motion.rect
            key={i}
            x={32 + i * 13}
            y={85 - height / 2}
            width="6"
            height={height}
            rx="3"
            initial={false}
            animate={{ scaleY: to(1, 0.1 + 0.05 * Math.sin(i)), fill: to(ORANGE, MINT) }}
            transition={{ ...transition, delay: i * 0.03 }}
          />
        )
      })}
    </Picture>
  )
}

// A lamp comes on in front of a person sitting in the dark.
export function LightPicture() {
  const { to, transition } = useStory()
  return (
    <Picture>
      <motion.path d="M86 58 284 8V170H150Z" fill={GLOW} initial={false} animate={{ opacity: to(0, 0.22) }} transition={transition} />
      <Head x={196} y={80} initial={false} animate={{ fill: to(DIM, CREAM) }} transition={transition} />
      <path d="M52 150V96L74 62" fill="none" stroke={CREAM} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 151H72" stroke={CREAM} strokeWidth="7" strokeLinecap="round" />
      <path d="M62 50 84 36 98 68 74 74Z" fill={ORANGE} stroke={ORANGE} strokeWidth="6" strokeLinejoin="round" />
      <motion.circle cx="89" cy="55" r="9" fill="#fff6e6" initial={false} animate={{ opacity: to(0.15, 1) }} transition={transition} />
    </Picture>
  )
}

// Books lift the laptop until its camera is level with the eyes.
export function CameraPicture() {
  const { to, transition } = useStory()
  const books = [
    { x: 38, width: 92, fill: ORANGE },
    { x: 46, width: 80, fill: MINT },
    { x: 34, width: 88, fill: GLOW },
  ]
  return (
    <Picture>
      <path d="M18 152H262" stroke={DIM} strokeWidth="6" strokeLinecap="round" />
      {books.map((book, i) => (
        <motion.rect
          key={book.x}
          {...book}
          y={135 - i * 15}
          height="13"
          rx="3"
          initial={false}
          animate={{ opacity: to(0, 1), x: to(-60, 0) }}
          transition={transition}
        />
      ))}
      <motion.line
        x1="96"
        x2="190"
        y2="58"
        stroke={GLOW}
        strokeWidth="3"
        strokeDasharray="2 9"
        strokeLinecap="round"
        initial={false}
        animate={{ y1: to(103, 58) }}
        transition={transition}
      />
      <motion.g initial={false} animate={{ y: to(45, 0) }} transition={transition}>
        <path d="M48 100 60 52H104L92 100Z" fill={CREAM} />
        <path d="M34 101H132" stroke={CREAM} strokeWidth="7" strokeLinecap="round" />
        <circle cx="96" cy="58" r="3.5" fill="#0c3a3a" />
      </motion.g>
      <Head x={214} y={62} fill={CREAM} />
    </Picture>
  )
}

// The cable goes in and the battery fills.
export function ChargePicture() {
  const { to, transition } = useStory()
  return (
    <Picture>
      <rect x="116" y="50" width="122" height="70" rx="15" fill="none" stroke={CREAM} strokeWidth="6" />
      <path d="M249 74V96" stroke={CREAM} strokeWidth="8" strokeLinecap="round" />
      <motion.rect
        x="126"
        y="60"
        width="102"
        height="50"
        rx="7"
        style={{ originX: 0 }}
        initial={false}
        animate={{ scaleX: to(0.16, 1), fill: to(ORANGE, MINT) }}
        transition={transition}
      />
      <motion.g initial={false} animate={{ x: to(-34, 0) }} transition={transition}>
        <path d="M-40 128C10 128 20 85 62 85" fill="none" stroke={GLOW} strokeWidth="6" strokeLinecap="round" />
        <rect x="60" y="66" width="32" height="38" rx="9" fill={GLOW} />
        <path d="M92 77H108M92 93H108" stroke={GLOW} strokeWidth="6" strokeLinecap="round" />
      </motion.g>
    </Picture>
  )
}

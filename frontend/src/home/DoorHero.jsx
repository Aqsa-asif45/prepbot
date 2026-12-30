import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

const WALK_IN_TO = '/tips'

const rise = (delay) => ({
  initial: { opacity: 0, y: 26 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: [0.2, 0.8, 0.2, 1] },
})

const wantsLessMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The top of the home page. Pressing the button walks through the door, then opens the Tips page.
// Without WebGL, or for people who ask for less motion, the button is an ordinary link.
export default function DoorHero() {
  const navigate = useNavigate()
  const holder = useRef(null)
  const scene = useRef(null)
  const timer = useRef(0)
  const [ready, setReady] = useState(false)
  const [walking, setWalking] = useState(false)

  useEffect(() => {
    let left = false
    import('./doorScene.js')
      .then(({ createDoorScene, WALK_MS }) => {
        if (left) return
        const still = wantsLessMotion()
        scene.current = { ...createDoorScene(holder.current, { still }), still, walkMs: WALK_MS }
        setReady(true)
      })
      .catch((error) => {
        console.warn('The 3D picture could not start. The page works without it.', error)
      })
    return () => {
      left = true
      clearTimeout(timer.current)
      scene.current?.dispose()
      scene.current = null
    }
  }, [])

  function start(event) {
    const newTab = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0
    if (newTab || !scene.current || scene.current.still) return
    event.preventDefault()
    if (walking) return
    setWalking(true)
    scene.current.walkIn()
    // A timer, not the animation, opens the next page, so a slow laptop never gets stuck here.
    timer.current = setTimeout(() => navigate(WALK_IN_TO), scene.current.walkMs)
  }

  const hideText = walking ? 'opacity-0' : 'opacity-100'

  return (
    <section className="relative flex min-h-[max(100svh,36rem)] items-end overflow-hidden bg-room md:items-center">
      <div
        ref={holder}
        aria-hidden
        className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
      />
      <div
        className={`relative mx-auto w-full max-w-7xl px-6 pb-14 transition-opacity duration-300 md:px-12 md:pb-0 ${hideText}`}
      >
        <div className="max-w-xl md:max-w-[42%]">
          <motion.h1
            {...rise(0.1)}
            className="text-5xl font-semibold leading-none tracking-tight text-cream lg:text-7xl"
          >
            Walk in ready.
          </motion.h1>
          <motion.p {...rise(0.22)} className="mt-5 max-w-md text-lg leading-relaxed text-mist">
            Practise your interview out loud with an AI interviewer. See what you said, how you said it, and what to
            work on.
          </motion.p>
          <motion.div {...rise(0.34)} className="mt-8">
            <Link
              to={WALK_IN_TO}
              onClick={start}
              className="inline-block rounded-2xl bg-glow px-7 py-4 text-lg font-semibold text-bark transition hover:-translate-y-0.5 hover:bg-[#ffc793] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream motion-reduce:transform-none"
            >
              Start practising
            </Link>
          </motion.div>
        </div>
      </div>
      {/* Fades to the next page's background at the end of the walk, so the page change does not flash. */}
      <div
        aria-hidden
        className={`pointer-events-none absolute inset-0 bg-slate-50 transition-opacity delay-1000 duration-500 ${walking ? 'opacity-100' : 'opacity-0'}`}
      />
    </section>
  )
}

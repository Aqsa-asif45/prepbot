import { MotionConfig, motion } from 'motion/react'
import { Link } from 'react-router-dom'
import { ContentIcon, EyeContactIcon, FillersIcon, PaceIcon, PausesIcon, PitchIcon } from '../components/icons.js'
import DoorHero from '../home/DoorHero.jsx'

const linkClass = 'font-medium text-glow underline underline-offset-4 hover:text-cream'

const MEASURES = [
  { Icon: PaceIcon, name: 'Speaking speed', text: 'How many words you say each minute.' },
  { Icon: FillersIcon, name: 'Fillers', text: 'How often you say "um" and "uh", highlighted in your own words.' },
  { Icon: PausesIcon, name: 'Long pauses', text: 'Silences of more than 2 seconds.' },
  { Icon: PitchIcon, name: 'Pitch variation', text: 'Whether your voice moves or stays flat.' },
  { Icon: ContentIcon, name: 'Your answer', text: 'AI scores for accuracy, clarity and completeness, with quotes.' },
  { Icon: EyeContactIcon, name: 'Eye contact', text: 'How often you look at the camera, and how steady your head is.' },
]

// Landing page (FR-30).
export default function Landing() {
  return (
    <MotionConfig reducedMotion="user">
      <DoorHero />

      <div className="mx-auto max-w-7xl space-y-16 px-6 py-20 md:px-12">
        <section>
          <h2 className="text-3xl font-semibold tracking-tight text-cream md:text-4xl">What it measures</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MEASURES.map(({ Icon, name, text }, i) => (
              <motion.li
                key={name}
                initial={{ opacity: 0, y: 28 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.6, delay: (i % 3) * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
                className="rounded-3xl bg-panel p-6"
              >
                <Icon className="h-6 w-6 text-glow" aria-hidden />
                <h3 className="mt-5 text-xl font-semibold text-cream">{name}</h3>
                <p className="mt-1.5 leading-relaxed text-mist">{text}</p>
              </motion.li>
            ))}
          </ul>
        </section>

        <p className="text-mist">
          New here? See <Link to="/how-it-works" className={linkClass}>how it works</Link>,{' '}
          <Link to="/privacy" className={linkClass}>what happens to your data</Link>, and{' '}
          <Link to="/about" className={linkClass}>who made PrepBot</Link>.
        </p>
      </div>
    </MotionConfig>
  )
}

import { MotionConfig, motion } from 'motion/react'
import { PLANS } from '../session/pickQuestions.js'

const NAMES = {
  opening: 'Warm-up',
  knowledge: 'Role knowledge',
  situation: 'Situation',
  behaviour: 'Your experience',
}
const COLUMNS = {
  3: 'sm:grid-cols-3',
  5: 'sm:grid-cols-3 lg:grid-cols-5',
  7: 'sm:grid-cols-4 lg:grid-cols-7',
}

const stepName = (kinds) =>
  kinds.map((kind, i) => (i ? NAMES[kind].toLowerCase() : NAMES[kind])).join(' or ')

// Shows what the chosen session will contain. Every bar in a sound wave stands for 10 seconds of answer time.
export default function InterviewPlan({ count, timeLimit, followUps }) {
  const steps = PLANS[count].map(stepName)
  const minutes = (steps.length * timeLimit) / 60

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="plan-title" className="rounded-3xl bg-panel p-6 md:p-8">
        <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
          <h2 id="plan-title" className="text-xl font-semibold">
            Your interview
          </h2>
          <p className="text-mist">
            Up to {minutes} {minutes === 1 ? 'minute' : 'minutes'} of speaking{followUps ? ', plus any follow-up questions' : ''}
          </p>
        </div>
        <ol className={`mt-6 grid grid-cols-2 gap-x-5 gap-y-7 ${COLUMNS[count]}`}>
          {steps.map((name, step) => (
            <motion.li
              key={step}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: step * 0.04 }}
            >
              <div aria-hidden className="flex h-14 items-center gap-1">
                {Array.from({ length: timeLimit / 10 }, (_, i) => (
                  <motion.span
                    key={i}
                    className={`w-1.5 rounded-full ${step === 0 ? 'bg-[#9fe8c5]' : 'bg-glow'}`}
                    style={{ height: `${22 + Math.abs(Math.sin(i * 1.7 + step * 2.1)) * 78}%` }}
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 18, delay: step * 0.04 + i * 0.025 }}
                  />
                ))}
              </div>
              <p className="mt-3 font-semibold leading-snug">{name}</p>
              <p className="text-sm text-mist">Up to {timeLimit} seconds</p>
            </motion.li>
          ))}
        </ol>
      </section>
    </MotionConfig>
  )
}

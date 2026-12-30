// Shared styles, so every page has the same titles, buttons and messages.
export const pageTitle = 'text-4xl font-semibold tracking-tight md:text-5xl'

export const primaryButton =
  'inline-block rounded-2xl bg-glow px-7 py-3.5 text-lg font-semibold text-bark transition hover:-translate-y-0.5 hover:bg-[#ffc793] ' +
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream ' +
  'disabled:translate-y-0 disabled:opacity-60 motion-reduce:transform-none'

// A choice the user can press. The real checkbox or radio button is inside it.
export const choice = (selected) =>
  `cursor-pointer rounded-2xl border transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream ${
    selected ? 'border-glow bg-glow/15 text-cream' : 'border-white/15 bg-panel text-cream hover:border-white/40'
  }`

export const field =
  'mt-2 block w-full rounded-xl border border-white/25 bg-panel px-4 py-3 text-cream placeholder:text-mist/80 ' +
  'focus:border-glow focus:outline-none focus:ring-1 focus:ring-glow'

export const secondaryButton =
  'inline-block rounded-2xl border border-white/30 px-6 py-3 font-semibold text-cream transition-colors ' +
  'hover:border-white/70 hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ' +
  'focus-visible:outline-cream'

export const textLink = 'font-medium text-glow underline underline-offset-4 hover:text-cream'

// Something the user should know, but that does not stop them.
export const notice = 'rounded-2xl border border-alert/40 bg-alert/10 px-4 py-3 text-cream'

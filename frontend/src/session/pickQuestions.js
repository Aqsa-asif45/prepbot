// Chooses the questions for one session: in the order of a real interview, and new ones before old ones.

// What a session contains. Each entry lists the kinds that fit there; one is chosen at random.
export const PLANS = {
  3: [['opening'], ['knowledge'], ['situation', 'behaviour']],
  5: [['opening'], ['knowledge'], ['knowledge'], ['situation'], ['behaviour']],
  7: [['opening'], ['knowledge'], ['knowledge'], ['knowledge'], ['situation'], ['situation'], ['behaviour']],
}

const SEEN_BANK = 'prepbot-seen-questions'
export const SEEN_FRESH = 'prepbot-seen-fresh-questions'

const pickOne = (list, random) => list[Math.floor(random() * list.length)]

// `seen` holds the ids of earlier questions, oldest first. `fresh` are new knowledge questions from the AI,
// which take the last knowledge places, so at least one question always comes from our own bank.
export function pickQuestions(bank, count, { seen = [], fresh = [], random = Math.random } = {}) {
  const chosen = []
  const take = (kinds) => {
    const kind = pickOne(kinds, random)
    const left = bank.filter((question) => !chosen.includes(question))
    const fitting = left.filter((question) => question.kind === kind)
    const options = fitting.length ? fitting : left
    if (!options.length) return
    const unseen = options.filter((question) => !seen.includes(question.id))
    // Everything was asked before: repeat the one from the longest time ago.
    chosen.push(unseen.length ? pickOne(unseen, random) : options.reduce((a, b) => (seen.indexOf(b.id) < seen.indexOf(a.id) ? b : a)))
  }
  PLANS[count].forEach(take)

  const places = chosen.flatMap((question, i) => (question.kind === 'knowledge' ? [i] : []))
  // In a 3-question session the only knowledge question may be a new one, about half of the time.
  const free = count === 3 ? (random() < 0.5 ? places : []) : places.slice(1)
  free.slice(Math.max(0, free.length - fresh.length)).forEach((place, i) => {
    if (fresh[i]) chosen[place] = fresh[i]
  })
  return chosen
}

// Without a key it returns the ids of bank questions; with SEEN_FRESH, the texts of the AI's questions. Oldest first.
export function loadSeen(key = SEEN_BANK) {
  try {
    const seen = JSON.parse(localStorage.getItem(key))
    return Array.isArray(seen) ? seen : []
  } catch {
    return [] // blocked storage or broken data only means that a question can come back sooner
  }
}

function remember(key, items, limit) {
  try {
    localStorage.setItem(key, JSON.stringify([...loadSeen(key).filter((item) => !items.includes(item)), ...items].slice(-limit)))
  } catch {
    // Storage is blocked.
  }
}

export function saveSeen(questions) {
  const isFresh = (question) => question.id.startsWith('fresh-')
  remember(SEEN_FRESH, questions.filter(isFresh).map((question) => question.text), 30) // the backend takes 30
  // q1 to q5 belong to a custom role, whose questions never come back.
  remember(SEEN_BANK, questions.map((question) => question.id).filter((id) => !/^(q\d+$|fresh-)/.test(id)), 400)
}

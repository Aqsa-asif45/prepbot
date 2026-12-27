// The interviewer's own words around the questions. When the AI reacts to an answer, its sentence comes first.

const THANKS = ['Thank you.', 'Okay, thank you.', 'Alright, thanks for that.', 'Thanks, I have noted that.']
const MOVES = {
  knowledge: ['Here is my next question.', 'Let us move on.', 'Next, something about the work itself.'],
  situation: ['Now imagine this at work.', 'Let me give you a situation.', 'Now a practical one.'],
  behaviour: ['Now I would like to hear about you.', 'Let us talk about your own experience.', 'Next, a question about your past.'],
}

const pickOne = (list, random) => list[Math.floor(random() * list.length)]
const move = (next, random) => (next ? ` ${pickOne(MOVES[next.kind] ?? MOVES.knowledge, random)}` : '')

export const greeting = (title) => `Hello, and welcome to your ${title} interview. Take your time with each answer. Let us start.`

// `reaction` is empty when the AI is off or did not reply. `next` is null after the last question.
export const moveOn = (reaction, next, random = Math.random) => (reaction || pickOne(THANKS, random)) + move(next, random)

export const skipped = (next, random = Math.random) => `No problem.${move(next, random)}`

export const closing = () => 'That was my last question. Thank you for your time today.'

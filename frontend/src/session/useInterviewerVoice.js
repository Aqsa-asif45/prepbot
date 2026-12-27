import { useCallback, useEffect, useRef, useState } from 'react'

const synth = window.speechSynthesis

// The interviewer is drawn as a woman (InterviewerTile.jsx), so her voice should match.
// Browsers do not say if a voice is male or female, so these are the names on Windows, Mac and iPhone.
const FEMALE = /\b(zira|jenny|aria|michelle|hazel|susan|libby|sonia|heera|neerja|catherine|linda|samantha|karen|moira|tessa|female)\b/i

// Only voices installed on this device: the others send the text to the browser's maker.
function pickVoice() {
  const voices = synth?.getVoices().filter((voice) => voice.localService && voice.lang.startsWith('en')) ?? []
  const isAmerican = (voice) => voice.lang.replace('_', '-') === 'en-US'
  const female = voices.filter((voice) => FEMALE.test(voice.name))
  return female.find(isAmerican) ?? female[0] ?? voices.find(isAmerican) ?? voices[0] ?? null
}

// Reads text aloud with the browser's own free voice. voice is null when this device has no English voice.
export function useInterviewerVoice() {
  const [voice, setVoice] = useState(pickVoice)
  const [speaking, setSpeaking] = useState(false)
  // Kept in a ref, because Chrome can drop an utterance nothing points to and then never ends it.
  const utteranceRef = useRef(null)

  // Chrome loads its list of voices a moment after the page.
  useEffect(() => {
    if (!synth) return undefined
    const update = () => setVoice((current) => current ?? pickVoice())
    synth.addEventListener('voiceschanged', update)
    return () => synth.removeEventListener('voiceschanged', update)
  }, [])

  const stop = useCallback(() => {
    utteranceRef.current = null
    synth?.cancel()
    setSpeaking(false)
  }, [])

  const say = useCallback(
    (text) => {
      if (!voice) return
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.voice = voice
      utterance.lang = voice.lang
      // Events from an older, cancelled utterance are ignored.
      const show = (value) => () => utteranceRef.current === utterance && setSpeaking(value)
      utterance.onstart = show(true)
      utterance.onend = show(false)
      utterance.onerror = show(false)
      utteranceRef.current = utterance
      synth.speak(utterance)
    },
    [voice],
  )

  return { voice, speaking, say, stop }
}

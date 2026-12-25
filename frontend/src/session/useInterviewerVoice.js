import { useCallback, useEffect, useRef, useState } from 'react'

const synth = window.speechSynthesis

// Only voices installed on this device: the others send the text to the browser's maker.
function pickVoice() {
  const voices = synth?.getVoices().filter((voice) => voice.localService && voice.lang.startsWith('en')) ?? []
  return voices.find((voice) => voice.lang.replace('_', '-') === 'en-US') ?? voices[0] ?? null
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

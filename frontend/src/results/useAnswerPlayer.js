import { useCallback, useRef, useState } from 'react'

// Shares one audio element between the player, the timeline and the transcript.
export function useAnswerPlayer() {
  const audioRef = useRef(null)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(null) // null until known

  // Browser recordings do not say how long they are. Jumping far past the end makes the browser find out.
  function findDuration({ currentTarget: audio }) {
    if (Number.isFinite(audio.duration)) setDuration(audio.duration)
    else audio.currentTime = 1e6
  }

  function onDurationChange({ currentTarget: audio }) {
    if (!Number.isFinite(audio.duration)) return
    setDuration(audio.duration)
    if (audio.currentTime >= audio.duration) audio.currentTime = 0
  }

  // Only one answer plays at a time.
  function onPlay({ currentTarget }) {
    document.querySelectorAll('audio').forEach((audio) => audio !== currentTarget && audio.pause())
  }

  const playFrom = useCallback((seconds) => {
    const audio = audioRef.current
    audio.currentTime = Math.max(0, seconds)
    setTime(audio.currentTime)
    audio.play().catch(() => {}) // stopped again before it started
  }, [])

  return {
    time,
    duration,
    playFrom,
    audioProps: {
      ref: audioRef,
      onLoadedMetadata: findDuration,
      onDurationChange,
      onPlay,
      onTimeUpdate: (event) => setTime(event.currentTarget.currentTime),
    },
  }
}

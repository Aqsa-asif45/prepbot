import { useEffect, useRef } from 'react'

const BARS = [0.5, 0.8, 1, 0.8, 0.5] // how strongly each bar moves
const FULL = 0.15 // loudness (RMS) of a clear voice close to the mic, which fills the bars

// Bars that move with the user's voice, so they can see that the mic works.
// The level is written straight to the page: rendering on every frame would slow down the face tracking.
export default function MicMeter({ stream }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!stream) return undefined
    const context = new AudioContext()
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)
    let level = 0
    let frame = requestAnimationFrame(function draw() {
      analyser.getFloatTimeDomainData(samples)
      const loudness = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
      // Up at once, down slowly, so the bars do not flicker between words. The root makes quiet speech visible.
      level = Math.max(Math.sqrt(Math.min(1, loudness / FULL)), level * 0.9)
      ref.current?.style.setProperty('--level', level.toFixed(2))
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      context.close()
    }
  }, [stream])

  return (
    <span ref={ref} role="img" aria-label="Microphone level" className="flex h-4 items-center gap-0.5">
      {BARS.map((strength, i) => (
        <span
          key={i}
          className="h-full w-1 rounded-full bg-green-400"
          style={{ transform: `scaleY(calc(0.2 + 0.8 * ${strength} * var(--level, 0)))` }}
        />
      ))}
    </span>
  )
}

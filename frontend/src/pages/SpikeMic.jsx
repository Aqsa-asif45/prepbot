import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '../api/client.js'

// Phase 0 spike (member A): record the mic with MediaRecorder and upload it to FastAPI.
// Open it at /spike/mic. Remove this page and its route once /api/analyze exists.
export default function SpikeMic() {
  const [status, setStatus] = useState('idle') // idle | starting | recording | uploading | done | error
  const [seconds, setSeconds] = useState(0)
  const [clip, setClip] = useState(null) // { url, type, bytes }
  const [reply, setReply] = useState(null)
  const [error, setError] = useState('')
  const recorderRef = useRef(null)
  const streamRef = useRef(null)
  const mountedRef = useRef(true)

  // Turn the mic off if the user leaves the page while recording.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  useEffect(() => {
    if (status !== 'recording') return undefined
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [status])

  // Free the previous recording's memory when it is replaced.
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip])

  async function start() {
    setStatus('starting')
    setError('')
    setReply(null)
    setClip(null)
    setSeconds(0)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      streamRef.current = stream
      const recorder = new MediaRecorder(stream)
      const chunks = []
      recorder.ondataavailable = (event) => chunks.push(event.data)
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        if (mountedRef.current) upload(new Blob(chunks, { type: recorder.mimeType }))
      }
      recorderRef.current = recorder
      recorder.start()
      setStatus('recording')
    } catch (err) {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      setError(
        err.name === 'NotAllowedError'
          ? 'The browser blocked the microphone. Allow it from the icon next to the address bar, then try again.'
          : `Could not start recording: ${err.message}`,
      )
      setStatus('error')
    }
  }

  async function upload(blob) {
    setStatus('uploading')
    setClip({ url: URL.createObjectURL(blob), type: blob.type, bytes: blob.size })
    try {
      const form = new FormData()
      form.append('audio', blob, blob.type.includes('mp4') ? 'answer.mp4' : 'answer.webm')
      const res = await fetch(`${API_BASE}/api/spike/upload`, { method: 'POST', body: form })
      if (!res.ok) throw new Error(`the backend answered ${res.status}`)
      setReply(await res.json())
      setStatus('done')
    } catch (err) {
      setError(`Upload failed: ${err.message}. Is the backend running on ${API_BASE}?`)
      setStatus('error')
    }
  }

  const passed = reply && clip && clip.bytes > 0 && reply.bytes === clip.bytes
  const busy = status === 'starting' || status === 'uploading'

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-slate-900">Mic recording test</h1>
        <p className="text-sm text-slate-600">
          Record about 10 seconds, then stop. The clip is sent to the backend on this laptop and is not saved.
        </p>
      </div>

      {status === 'recording' ? (
        <button
          type="button"
          onClick={() => recorderRef.current.stop()}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
        >
          Stop and upload ({seconds} s)
        </button>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={busy}
          className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {status === 'starting' ? 'Waiting for the mic…' : status === 'uploading' ? 'Uploading…' : 'Start recording'}
        </button>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {clip && (
        <div className="space-y-3">
          <audio controls src={clip.url} />
          <dl className="grid max-w-md grid-cols-2 gap-y-1 text-sm">
            <dt className="text-slate-500">Recorded type</dt>
            <dd>{clip.type || 'unknown'}</dd>
            <dt className="text-slate-500">Bytes sent</dt>
            <dd>{clip.bytes}</dd>
            <dt className="text-slate-500">Bytes received</dt>
            <dd>{reply ? reply.bytes : '…'}</dd>
          </dl>
          {reply && (
            <p role="status" className={`text-sm font-medium ${passed ? 'text-green-700' : 'text-red-700'}`}>
              {passed ? 'Works: the backend received the whole recording.' : 'Problem: the sizes do not match.'}
            </p>
          )}
        </div>
      )}
    </section>
  )
}

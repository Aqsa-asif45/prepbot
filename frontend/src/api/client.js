// Backend client. Contracts are in SRS section 6.
export const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8000'

// GET /api/health. Resolves to the JSON body, or rejects after `timeoutMs`.
export async function getHealth(timeoutMs = 3000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: controller.signal })
    if (!res.ok) throw new Error(`Health check failed: ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

// GET /api/roles/presets. Resolves to a list of RoleConfig.
export async function getPresets() {
  const res = await fetch(`${API_BASE}/api/roles/presets`)
  if (!res.ok) throw new Error(`Loading presets failed: ${res.status}`)
  return res.json()
}

// POST /api/roles/generate. Resolves to a RoleConfig made for a custom role.
export async function generateRole(title, jobDescription) {
  const res = await fetch(`${API_BASE}/api/roles/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, job_description: jobDescription || null }),
  })
  if (!res.ok) throw new Error(`Generating the role failed: ${res.status}`)
  return res.json()
}

// Long, because the first answer after the backend starts also waits for the models to load.
const ANALYZE_TIMEOUT_MS = 5 * 60 * 1000

// POST /api/analyze. Resolves to an AnswerResult for one recorded answer.
export async function analyzeAnswer({ audio, questionId, role, scoreContent, vision, signal }) {
  const form = new FormData()
  form.append('audio', audio, 'answer')
  form.append('question_id', questionId)
  form.append('role', JSON.stringify(role))
  // When false, the transcript is not sent to the AI (FR-19).
  form.append('score_content', String(scoreContent))
  if (vision) form.append('vision', JSON.stringify(vision))
  const res = await fetch(`${API_BASE}/api/analyze`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.any([signal, AbortSignal.timeout(ANALYZE_TIMEOUT_MS)]),
  })
  if (!res.ok) {
    const error = new Error(`Analysing the answer failed: ${res.status}`)
    error.badRecording = res.status === 422 || res.status === 413
    throw error
  }
  return res.json()
}

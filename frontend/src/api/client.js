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

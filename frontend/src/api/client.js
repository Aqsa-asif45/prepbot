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

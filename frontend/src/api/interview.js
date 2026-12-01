const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

// TODO: flip to false to go back to real Gemini calls (kept off for now to
// avoid burning the free-tier daily quota while testing other pieces, e.g.
// the silence-based debounce before sending the candidate's speech).
const USE_STATIC_REPLY = true

const STATIC_REPLY =
  "That's a solid approach. Can you walk me through a time you had to " +
  'debug a tricky issue in production, and how you went about diagnosing it?'

async function simulateStream(text, onChunk) {
  const words = text.split(' ')
  for (const word of words) {
    await new Promise((resolve) => setTimeout(resolve, 60))
    onChunk(`${word} `)
  }
}

export async function streamInterviewResponse({
  roleId,
  history,
  message,
  token,
  onChunk,
}) {
  if (USE_STATIC_REPLY) {
    await simulateStream(STATIC_REPLY, onChunk)
    return
  }

  const res = await fetch(`${API_BASE_URL}/api/interview/respond`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ role_id: roleId, history, message }),
  })

  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.detail ?? `Request failed (${res.status})`)
  }

  const reader = res.body.getReader()
  const decoder = new TextDecoder()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    onChunk(decoder.decode(value, { stream: true }))
  }
}

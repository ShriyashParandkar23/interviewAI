const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

const USE_STATIC_REPLY = false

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

async function handleResponse(res) {
  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new Error(data?.detail ?? `Request failed (${res.status})`)
  }
  return res.json()
}

export async function startInterview(roleId, token) {
  const res = await fetch(`${API_BASE_URL}/api/interview/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ role_id: roleId }),
  })
  return handleResponse(res)
}

// keepalive lets the request finish even if the page is closing (tab closed,
// browser back), so the interview still gets ended and scored server-side.
export async function endInterview(interviewId, token, { keepalive = false } = {}) {
  const res = await fetch(
    `${API_BASE_URL}/api/interview/${interviewId}/end`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      keepalive,
    }
  )
  return handleResponse(res)
}

export async function fetchInterview(interviewId, token) {
  const res = await fetch(`${API_BASE_URL}/api/interview/${interviewId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return handleResponse(res)
}

export async function fetchInterviews(token) {
  const res = await fetch(`${API_BASE_URL}/api/interview`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return handleResponse(res)
}

export async function streamInterviewResponse({
  roleId,
  interviewId,
  isIntro = false,
  history,
  message,
  token,
  onChunk,
  signal,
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
    body: JSON.stringify({
      role_id: roleId,
      interview_id: interviewId,
      is_intro: isIntro,
      history,
      message,
    }),
    signal,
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

const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

export async function fetchRoles() {
  const res = await fetch(`${API_BASE_URL}/api/roles`)
  if (!res.ok) {
    throw new Error(`Failed to load roles (${res.status})`)
  }
  return res.json()
}

export async function fetchRole(roleId) {
  const res = await fetch(`${API_BASE_URL}/api/roles/${roleId}`)
  if (res.status === 404) {
    return null
  }
  if (!res.ok) {
    throw new Error(`Failed to load role (${res.status})`)
  }
  return res.json()
}

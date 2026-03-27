const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === 'true'

async function safeJson(res) {
  try {
    return await res.json()
  } catch {
    return {}
  }
}

export const api = {
  demoMode: DEMO_MODE,

  async get(path) {
    if (DEMO_MODE) return { demo: true }

    try {
      const res = await fetch(`${API_URL}${path}`, {
        credentials: 'include',
      })
      return await safeJson(res)
    } catch (error) {
      console.warn('GET failed:', path, error)
      return { error: true, message: 'Backend unavailable' }
    }
  },

  async post(path, data) {
    if (DEMO_MODE) return { demo: true, success: true }

    try {
      const res = await fetch(`${API_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      return await safeJson(res)
    } catch (error) {
      console.warn('POST failed:', path, error)
      return { error: true, message: 'Backend unavailable' }
    }
  },

  async put(path, data) {
    if (DEMO_MODE) return { demo: true, success: true }

    try {
      const res = await fetch(`${API_URL}${path}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data),
      })
      return await safeJson(res)
    } catch (error) {
      console.warn('PUT failed:', path, error)
      return { error: true, message: 'Backend unavailable' }
    }
  },

  async delete(path) {
    if (DEMO_MODE) return { demo: true, success: true }

    try {
      const res = await fetch(`${API_URL}${path}`, {
        method: 'DELETE',
        credentials: 'include',
      })
      return await safeJson(res)
    } catch (error) {
      console.warn('DELETE failed:', path, error)
      return { error: true, message: 'Backend unavailable' }
    }
  },
}
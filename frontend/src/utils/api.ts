const API_BASE = 'http://localhost:8000/api'

export interface Preset {
  id: number
  name: string
  instrument: string
  config: Record<string, any>
  is_default: boolean
  created_at: string
}

export interface Session {
  id: number
  name: string
  instrument: string
  duration_ms: number
  events: Array<{
    note: string
    time: number // milliseconds offset from start
    freq?: number
  }>
  preset_id?: number
  created_at: string
}

export const api = {
  // Presets
  async getPresets(instrument: string): Promise<Preset[]> {
    const res = await fetch(`${API_BASE}/presets/?instrument=${instrument}`)
    if (!res.ok) throw new Error('Failed to fetch presets')
    return res.json()
  },

  async createPreset(name: string, instrument: string, config: Record<string, any>): Promise<Preset> {
    const res = await fetch(`${API_BASE}/presets/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, instrument, config }),
    })
    if (!res.ok) throw new Error('Failed to save preset')
    return res.json()
  },

  async deletePreset(id: number): Promise<void> {
    const res = await fetch(`${API_BASE}/presets/${id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('Failed to delete preset')
  },

  // Sessions
  async getSessions(): Promise<Session[]> {
    const res = await fetch(`${API_BASE}/sessions/`)
    if (!res.ok) throw new Error('Failed to fetch sessions')
    return res.json()
  },

  async createSession(session: Omit<Session, 'id' | 'created_at'>): Promise<Session> {
    const res = await fetch(`${API_BASE}/sessions/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(session),
    })
    if (!res.ok) throw new Error('Failed to save recording')
    return res.json()
  },

  async deleteSession(id: number): Promise<void> {
    const res = await fetch(`${API_BASE}/sessions/${id}`, { method: 'DELETE' })
    if (!res.ok) throw new Error('Failed to delete session')
  },

  async updateSession(id: number, name: string): Promise<Session> {
    const res = await fetch(`${API_BASE}/sessions/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    })
    if (!res.ok) throw new Error('Failed to update session')
    return res.json()
  },
}

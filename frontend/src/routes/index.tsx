import { createFileRoute, Link } from '@tanstack/react-router'
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../utils/api'
import type { Session } from '../utils/api'
import { playInstrumentSound } from '../utils/synthesis'

export const Route = createFileRoute('/')({ component: HomePage })

const instruments = [
  {
    id: 'drums',
    name: 'Virtual Drum Kit',
    emoji: '🥁',
    description: 'Hit virtual drums with your hand gestures. Snare, kick, hi-hat, toms, and cymbals.',
    gradient: 'from-purple-600 to-violet-500',
    color: '#6c5ce7',
    glowColor: 'rgba(108, 92, 231, 0.3)',
    cardClass: 'instrument-card--drums',
    to: '/drums',
  },
  {
    id: 'piano',
    name: 'Air Piano',
    emoji: '🎹',
    description: 'Press virtual piano keys with your fingertips. Two octaves of melodic expression.',
    gradient: 'from-cyan-500 to-blue-500',
    color: '#00d2ff',
    glowColor: 'rgba(0, 210, 255, 0.3)',
    cardClass: 'instrument-card--piano',
    to: '/piano',
  },
  {
    id: 'guitar',
    name: 'Air Guitar',
    emoji: '🎸',
    description: 'Strum chords with one hand while selecting notes with the other.',
    gradient: 'from-pink-500 to-rose-500',
    color: '#ff6b9d',
    glowColor: 'rgba(255, 107, 157, 0.3)',
    cardClass: 'instrument-card--guitar',
    to: '/guitar',
  },
  {
    id: 'theremin',
    name: 'Hand Theremin',
    emoji: '🎵',
    description: 'Control pitch and volume by moving your hands in space. Futuristic sound control.',
    gradient: 'from-emerald-500 to-green-500',
    color: '#00f5a0',
    glowColor: 'rgba(0, 245, 160, 0.3)',
    cardClass: 'instrument-card--theremin',
    to: '/theremin',
  },
  {
    id: 'beatpad',
    name: 'Gesture Beat Pad',
    emoji: '🪘',
    description: 'Trigger samples on a 4×4 grid pad with hand gestures. Loop and mix beats.',
    gradient: 'from-yellow-500 to-amber-500',
    color: '#ffd93d',
    glowColor: 'rgba(255, 217, 61, 0.3)',
    cardClass: 'instrument-card--beatpad',
    to: '/beatpad',
  },
]

function HomePage() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [playingSessionId, setPlayingSessionId] = useState<number | null>(null)
  const [editingSession, setEditingSession] = useState<Session | null>(null)
  const [editName, setEditName] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const playbackTimersRef = useRef<number[]>([])

  const loadSessions = async () => {
    try {
      const data = await api.getSessions()
      // Sort sessions by date descending
      data.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      setSessions(data)
    } catch (err) {
      console.error('Error fetching sessions:', err)
    } finally {
      setLoading(false)
    }
  }

  const saveRename = async () => {
    if (!editingSession || !editName.trim()) return
    setIsUpdating(true)
    try {
      const updated = await api.updateSession(editingSession.id, editName)
      setSessions(prev => prev.map(s => s.id === editingSession.id ? updated : s))
      setEditingSession(null)
    } catch (err) {
      console.error('Error updating session:', err)
    } finally {
      setIsUpdating(false)
    }
  }

  useEffect(() => {
    loadSessions()
    return () => {
      // Clear timers on unmount
      playbackTimersRef.current.forEach(timer => clearTimeout(timer))
    }
  }, [])

  const getAudioCtx = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    return audioCtxRef.current
  }

  const stopPlayback = () => {
    playbackTimersRef.current.forEach(timer => clearTimeout(timer))
    playbackTimersRef.current = []
    setPlayingSessionId(null)
  }

  const playSession = (session: Session) => {
    stopPlayback()
    setPlayingSessionId(session.id)
    const audioCtx = getAudioCtx()

    // Resume context if suspended
    if (audioCtx.state === 'suspended') {
      audioCtx.resume()
    }

    session.events.forEach((event) => {
      // Schedule standard setTimeout for UI triggers and audio synthesis scheduling
      const timer = window.setTimeout(() => {
        playInstrumentSound(audioCtx, session.instrument, event.note, event.freq)
      }, event.time)
      playbackTimersRef.current.push(timer)
    })

    // Schedule stop after session duration ends
    const endTimer = window.setTimeout(() => {
      setPlayingSessionId(null)
    }, session.duration_ms || 2000)
    playbackTimersRef.current.push(endTimer)
  }

  const deleteSession = async (id: number) => {
    if (!confirm('Are you sure you want to delete this recording?')) return
    try {
      await api.deleteSession(id)
      setSessions(prev => prev.filter(s => s.id !== id))
    } catch (err) {
      console.error('Error deleting session:', err)
    }
  }

  const formatDuration = (ms: number) => {
    if (!ms) return '0.0s'
    return `${(ms / 1000).toFixed(1)}s`
  }

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr)
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  return (
    <div className="px-4 pb-16 pt-12">
      {/* Hero Section */}
      <section className="page-wrap rise-in mb-16 text-center">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--bm-border)] bg-[var(--bm-surface)] px-4 py-1.5 text-xs font-medium text-[var(--bm-text-secondary)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--bm-success)] animate-pulse-glow" />
          Computer Vision · Real-time · Browser-based
        </div>

        <h1 className="mx-auto mb-6 max-w-4xl text-5xl font-extrabold leading-tight tracking-tight sm:text-7xl">
          Play Music with{' '}
          <span className="glow-text">Your Hands</span>
        </h1>

        <p className="mx-auto mb-10 max-w-2xl text-lg text-[var(--bm-text-secondary)]">
          BeatMotion transforms your webcam into a musical instrument. 
          Move your hands to play drums, piano, guitar, theremin, and beat pads — 
          all powered by real-time computer vision.
        </p>

        <div className="flex flex-wrap justify-center gap-4">
          <Link to="/drums" className="bm-btn bm-btn-primary text-base no-underline">
            🥁 Start Playing
          </Link>
          <a href="#sessions-history" className="bm-btn bm-btn-outline text-base no-underline">
            📂 View Recordings
          </a>
        </div>
      </section>

      {/* Stats */}
      <section className="page-wrap mb-16">
        <div className="rise-in grid grid-cols-2 gap-4 sm:grid-cols-4" style={{ animationDelay: '150ms' }}>
          {[
            ['5', 'Instruments'],
            ['21', 'Hand Landmarks'],
            ['<50ms', 'Latency'],
            ['30+', 'FPS Tracking'],
          ].map(([value, label]) => (
            <div key={label} className="bm-glass p-5 text-center">
              <p className="m-0 text-2xl font-bold glow-text sm:text-3xl">{value}</p>
              <p className="m-0 mt-1 text-xs text-[var(--bm-text-muted)] sm:text-sm">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Instruments Grid */}
      <section id="instruments" className="page-wrap mb-16">
        <div className="mb-8 text-center">
          <h2 className="mb-3 text-3xl font-bold tracking-tight">Choose Your Instrument</h2>
          <p className="text-[var(--bm-text-secondary)]">Each instrument uses a different gesture detection approach</p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {instruments.map((inst, i) => (
            <Link
              key={inst.id}
              to={inst.to}
              className="bm-card instrument-card rise-in block p-6 no-underline"
              style={{ animationDelay: `${i * 100 + 200}ms` }}
            >
              <div
                className={`instrument-card ${inst.cardClass}`}
                style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none' }}
              />
              <div className="relative z-10">
                <div className="mb-4 flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl"
                    style={{
                      background: `linear-gradient(135deg, ${inst.color}22, ${inst.color}11)`,
                      boxShadow: `0 0 20px ${inst.glowColor}`,
                    }}
                  >
                    {inst.emoji}
                  </div>
                  <h3 className="m-0 text-lg font-bold text-[var(--bm-text)]">{inst.name}</h3>
                </div>
                <p className="m-0 text-sm leading-relaxed text-[var(--bm-text-secondary)]">
                  {inst.description}
                </p>
                <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold" style={{ color: inst.color }}>
                  Play now
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Sessions History Dashboard */}
      <section id="sessions-history" className="page-wrap mb-16 scroll-mt-20">
        <div className="mb-8 text-center">
          <h2 className="mb-3 text-3xl font-bold tracking-tight">📁 Recordings & Jam Sessions</h2>
          <p className="text-[var(--bm-text-secondary)]">Listen to recordings saved from the virtual instrument sessions</p>
        </div>

        <div className="bm-card p-6 min-h-[150px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--bm-primary)] border-t-transparent mb-4" />
              <p className="text-sm text-[var(--bm-text-muted)]">Loading your recordings...</p>
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-3xl mb-3">🎵</p>
              <p className="text-sm font-semibold text-[var(--bm-text-secondary)] mb-1">No recordings found</p>
              <p className="text-xs text-[var(--bm-text-muted)] mb-5">Start playing any instrument and click "Record" to make your first jam!</p>
              <Link to="/drums" className="bm-btn bm-btn-primary text-xs no-underline">
                Go to Drums Page
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--bm-border)]">
                    <th className="pb-3 text-xs font-bold text-[var(--bm-text-muted)] uppercase tracking-wider">Session Info</th>
                    <th className="pb-3 text-xs font-bold text-[var(--bm-text-muted)] uppercase tracking-wider">Instrument</th>
                    <th className="pb-3 text-xs font-bold text-[var(--bm-text-muted)] uppercase tracking-wider">Duration</th>
                    <th className="pb-3 text-xs font-bold text-[var(--bm-text-muted)] uppercase tracking-wider">Notes Count</th>
                    <th className="pb-3 text-xs font-bold text-[var(--bm-text-muted)] uppercase tracking-wider text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--bm-border)]/50">
                  {sessions.map((session) => {
                    const isPlaying = playingSessionId === session.id
                    const instMeta = instruments.find(i => i.id === session.instrument) || { emoji: '🎵', name: session.instrument }

                    return (
                      <tr key={session.id} className="group hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 pr-3">
                          <p className="m-0 font-semibold text-sm text-[var(--bm-text)] group-hover:text-[var(--bm-primary)] transition-colors">{session.name}</p>
                          <p className="m-0 text-[10px] text-[var(--bm-text-muted)] mt-0.5">{formatDate(session.created_at)}</p>
                        </td>
                        <td className="py-4">
                          <div className="flex items-center gap-1.5">
                            <span>{instMeta.emoji}</span>
                            <span className="text-xs text-[var(--bm-text-secondary)]">{instMeta.name}</span>
                          </div>
                        </td>
                        <td className="py-4 font-mono text-xs text-[var(--bm-text-muted)]">
                          {formatDuration(session.duration_ms)}
                        </td>
                        <td className="py-4 font-mono text-xs text-[var(--bm-text-muted)]">
                          {session.events.length} notes
                        </td>
                        <td className="py-4 text-right">
                          <div className="flex justify-end gap-2">
                            {isPlaying ? (
                              <button
                                key={`stop-${session.id}`}
                                onClick={stopPlayback}
                                className="bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30 text-[10px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all duration-150"
                              >
                                <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping" />
                                <span>⏹️ Stop</span>
                              </button>
                            ) : (
                              <button
                                key={`play-${session.id}`}
                                onClick={() => playSession(session)}
                                className="bm-glass hover:bg-[var(--bm-primary)]/20 border-[var(--bm-primary)]/30 text-[var(--bm-primary)] text-[10px] font-bold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-all duration-150"
                              >
                                <span>▶️ Play back</span>
                              </button>
                            )}
                            <button
                              onClick={() => {
                                setEditingSession(session)
                                setEditName(session.name)
                              }}
                              className="bg-yellow-500/10 hover:bg-yellow-500/20 border border-yellow-500/20 hover:border-yellow-500/40 text-yellow-400 text-[10px] font-bold px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-150"
                              title="Rename Session"
                            >
                              ✏️ Edit
                            </button>

                            <button
                              onClick={() => deleteSession(session.id)}
                              className="bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-400 text-[10px] font-bold px-2 py-1.5 rounded-lg cursor-pointer transition-all duration-150"
                              title="Delete Session"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="page-wrap mt-16">
        <div className="mb-8 text-center">
          <h2 className="mb-3 text-3xl font-bold tracking-tight">How It Works</h2>
          <p className="text-[var(--bm-text-secondary)]">Three simple steps to start playing</p>
        </div>

        <div className="grid gap-6 sm:grid-cols-3">
          {[
            ['📷', 'Enable Camera', 'Allow webcam access so MediaPipe can detect your hand movements in real-time.'],
            ['✋', 'Move Your Hands', 'Our CV engine tracks 21 landmarks per hand at 30+ FPS to detect gestures.'],
            ['🎶', 'Make Music', 'Gestures are mapped to notes, beats, and sounds — all rendered in the browser.'],
          ].map(([emoji, title, desc], i) => (
            <div
              key={title}
              className="bm-glass rise-in p-6 text-center"
              style={{ animationDelay: `${i * 120 + 400}ms` }}
            >
              <div className="mb-3 text-3xl">{emoji}</div>
              <h3 className="mb-2 text-base font-bold text-[var(--bm-text)]">{title}</h3>
              <p className="m-0 text-sm text-[var(--bm-text-secondary)]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Edit Modal Dialog */}
      {editingSession && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/70 backdrop-blur-sm p-4 pt-24 md:pt-32" style={{ zIndex: 99999 }}>
          <div className="bm-card p-6 w-full max-w-md border border-[var(--bm-border)] shadow-2xl relative rise-in">
            <h3 className="text-lg font-bold mb-1">Rename Recording</h3>
            <p className="text-xs text-[var(--bm-text-muted)] mb-4">Edit the name of your jam session.</p>
            
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full bg-gray-900 border border-[var(--bm-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--bm-text)] focus:border-[var(--bm-primary)] outline-none transition-all mb-4"
              placeholder="Session Name"
              disabled={isUpdating}
            />

            <div className="flex justify-end gap-3">
              <button
                onClick={() => setEditingSession(null)}
                className="bm-glass px-4 py-2 text-xs font-semibold rounded-xl cursor-pointer"
                disabled={isUpdating}
              >
                Cancel
              </button>
              <button
                onClick={saveRename}
                className="bm-btn-primary px-5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                disabled={isUpdating || !editName.trim()}
              >
                {isUpdating ? 'Saving...' : '💾 Save Changes'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  )
}

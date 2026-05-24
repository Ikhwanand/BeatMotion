import { createFileRoute } from '@tanstack/react-router'
import { useState, useRef, useCallback, useEffect } from 'react'
import WebcamFeed from '../components/WebcamFeed'
import type { HandTrackingResults } from '../hooks/useHandTracking'
import SessionRecorder from '../components/SessionRecorder'
import type { SessionRecorderHandle } from '../components/SessionRecorder'

export const Route = createFileRoute('/beatpad')({ component: BeatPadPage })

const PAD_COLORS = [
  '#6c5ce7', '#a855f7', '#ec4899', '#ff6b9d',
  '#00d2ff', '#0ea5e9', '#06b6d4', '#14b8a6',
  '#00f5a0', '#10b981', '#84cc16', '#eab308',
  '#ffd93d', '#f97316', '#ef4444', '#e11d48',
]

const PAD_SOUNDS: { type: OscillatorType; freq: number; duration: number }[] = [
  { type: 'sine', freq: 261, duration: 0.3 },
  { type: 'square', freq: 330, duration: 0.2 },
  { type: 'triangle', freq: 392, duration: 0.4 },
  { type: 'sawtooth', freq: 440, duration: 0.25 },
  { type: 'sine', freq: 523, duration: 0.3 },
  { type: 'square', freq: 587, duration: 0.2 },
  { type: 'triangle', freq: 659, duration: 0.35 },
  { type: 'sawtooth', freq: 698, duration: 0.2 },
  { type: 'sine', freq: 150, duration: 0.4 },
  { type: 'square', freq: 200, duration: 0.15 },
  { type: 'triangle', freq: 180, duration: 0.5 },
  { type: 'sawtooth', freq: 120, duration: 0.3 },
  { type: 'sine', freq: 800, duration: 0.1 },
  { type: 'square', freq: 1000, duration: 0.08 },
  { type: 'triangle', freq: 1200, duration: 0.15 },
  { type: 'sawtooth', freq: 900, duration: 0.12 },
]

const KEY_MAP = '1234qwerasdfzxcv'

function playPad(audioCtx: AudioContext, index: number) {
  const sound = PAD_SOUNDS[index]
  if (!sound) return
  const now = audioCtx.currentTime
  const osc = audioCtx.createOscillator()
  const gain = audioCtx.createGain()
  osc.type = sound.type
  osc.frequency.setValueAtTime(sound.freq, now)
  gain.gain.setValueAtTime(0.3, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + sound.duration)
  osc.connect(gain).connect(audioCtx.destination)
  osc.start(now)
  osc.stop(now + sound.duration)
}

function BeatPadPage() {
  const [activePads, setActivePads] = useState<Set<number>>(new Set())
  const [hitCount, setHitCount] = useState(0)
  const [cameraActive, setCameraActive] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const recorderRef = useRef<SessionRecorderHandle>(null)
  
  // Track occupied pads to avoid double triggers
  const occupiedPadsRef = useRef<Set<number>>(new Set())

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    return audioCtxRef.current
  }, [])

  const triggerPad = useCallback((index: number) => {
    playPad(getAudioCtx(), index)
    setHitCount((c) => c + 1)
    
    // Record pad trigger event
    recorderRef.current?.recordEvent(`Pad ${index + 1}`)

    setActivePads((prev) => new Set(prev).add(index))
    setTimeout(() => {
      setActivePads((prev) => {
        const next = new Set(prev)
        next.delete(index)
        return next
      })
    }, 200)
  }, [getAudioCtx])

  // Hand tracking algorithm for air beat pad
  const handleHandResults = useCallback((results: HandTrackingResults) => {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      occupiedPadsRef.current.clear()
      return
    }

    const currentOccupied = new Set<number>()

    results.multiHandLandmarks.forEach((landmarks) => {
      // Track index fingertip (landmark 8) and middle fingertip (landmark 12)
      const tips = [landmarks[8], landmarks[12]]

      tips.forEach((tip) => {
        if (!tip) return

        // Mirrored coordinates (0 - 100)
        const mirroredX = (1 - tip.x) * 100
        const yPercent = tip.y * 100

        // Divide screen into 4x4 grid zones
        const col = Math.floor(mirroredX / 25) // 0, 1, 2, 3
        const row = Math.floor(yPercent / 25) // 0, 1, 2, 3

        if (col >= 0 && col < 4 && row >= 0 && row < 4) {
          const padIdx = row * 4 + col
          currentOccupied.add(padIdx)

          // Trigger hit ONLY IF it transitioned from outside this pad (edge trigger)
          if (!occupiedPadsRef.current.has(padIdx)) {
            triggerPad(padIdx)
          }
        }
      })
    })

    occupiedPadsRef.current = currentOccupied
  }, [triggerPad])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.repeat) return
      const idx = KEY_MAP.indexOf(e.key.toLowerCase())
      if (idx !== -1) triggerPad(idx)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [triggerPad])

  return (
    <div className="px-4 pb-12 pt-8">
      <div className="page-wrap">
        {/* Header */}
        <div className="rise-in mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="mb-1 text-3xl font-bold">🪘 Gesture Beat Pad</h1>
            <p className="m-0 text-sm text-[var(--bm-text-secondary)]">
              Play with hand gestures using camera, click pads, or use keyboard (1-4, Q-R, A-F, Z-V)
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SessionRecorder instrument="beatpad" ref={recorderRef} />
            
            <button
              onClick={() => {
                setCameraActive(!cameraActive)
                getAudioCtx()
              }}
              className={`bm-btn text-xs sm:text-sm transition-all duration-200 ${
                cameraActive 
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30' 
                  : 'bm-btn-primary'
              }`}
            >
              {cameraActive ? '📷 Turn Camera Off' : '📷 Play with Camera (Beta)'}
            </button>

            <div className="bm-glass px-4 py-1.5 text-center min-w-[70px]">
              <p className="m-0 text-xl font-bold glow-text">{hitCount}</p>
              <p className="m-0 text-[10px] text-[var(--bm-text-muted)]">Hits</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
          {/* 4x4 Grid */}
          <div
            className="rise-in bm-card grid grid-cols-4 gap-3 p-6 w-full"
            style={{ animationDelay: '150ms' }}
          >
            {Array.from({ length: 16 }).map((_, i) => {
              const isActive = activePads.has(i)
              const color = PAD_COLORS[i]
              return (
                <button
                  key={i}
                  onClick={() => triggerPad(i)}
                  className="relative flex flex-col items-center justify-center rounded-2xl border transition-all duration-100"
                  style={{
                    aspectRatio: '1',
                    background: isActive
                      ? `linear-gradient(135deg, ${color}44, ${color}22)`
                      : `linear-gradient(135deg, ${color}11, ${color}08)`,
                    borderColor: isActive ? `${color}88` : `${color}22`,
                    boxShadow: isActive
                      ? `0 0 24px ${color}55, 0 0 48px ${color}22, inset 0 0 12px ${color}22`
                      : 'none',
                    transform: isActive ? 'scale(0.95)' : 'scale(1)',
                    cursor: 'pointer',
                  }}
                >
                  {isActive && (
                    <div
                      className="absolute inset-0 rounded-2xl"
                      style={{
                        background: `radial-gradient(circle, ${color}33, transparent 70%)`,
                      }}
                    />
                  )}
                  <span
                    className="relative z-10 text-sm font-bold animate-pulse"
                    style={{ color: isActive ? color : `${color}88` }}
                  >
                    {i + 1}
                  </span>
                  <span
                    className="relative z-10 mt-0.5 font-mono text-[9px]"
                    style={{ color: `${color}44` }}
                  >
                    {KEY_MAP[i].toUpperCase()}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Camera feed column */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '200ms' }}>
            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-xs font-semibold text-[var(--bm-text-secondary)]">Webcam Feed Overlay</p>
                <WebcamFeed onHandResults={handleHandResults} isActive={cameraActive} />
                <div className="bm-glass p-4 text-xs text-[var(--bm-text-muted)] space-y-1.5">
                  <p className="m-0 font-semibold text-[var(--bm-text-secondary)]">How to play air beat pad:</p>
                  <ul className="m-0 pl-4 list-disc space-y-1">
                    <li>Activate camera mode and let model load</li>
                    <li>Move fingertips in front of the lens</li>
                    <li>The screen is divided into 16 grid zones (4 columns, 4 rows)</li>
                    <li>Strike any zone in the air to trigger the corresponding pad sound!</li>
                  </ul>
                </div>
              </div>
            ) : (
              <div className="bm-card p-5">
                <h3 className="mb-3 text-sm font-semibold text-[var(--bm-text-secondary)]">Interactive Play Guide</h3>
                <div className="space-y-4 text-xs">
                  <div className="flex gap-3">
                    <span className="text-lg">⌨️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Keyboard Keys</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">1-4 (row 1), Q-R (row 2), A-F (row 3), Z-V (row 4)</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">🖱️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Mouse / Touch</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Directly click on any colored pad grid to trigger sound samples.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">📷</span>
                    <div>
                      <p className="m-0 font-semibold text-emerald-400">Play with Camera</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Toggle camera mode. Use hands to trigger pads in the air matching the 4x4 spatial zones!</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

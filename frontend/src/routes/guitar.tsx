import { createFileRoute } from '@tanstack/react-router'
import { useState, useRef, useCallback, useEffect } from 'react'
import WebcamFeed from '../components/WebcamFeed'
import type { HandTrackingResults } from '../hooks/useHandTracking'
import SessionRecorder from '../components/SessionRecorder'
import type { SessionRecorderHandle } from '../components/SessionRecorder'

export const Route = createFileRoute('/guitar')({ component: GuitarPage })

const CHORDS: Record<string, { name: string; notes: number[]; color: string }> = {
  C: { name: 'C Major', notes: [261.63, 329.63, 392.0], color: '#6c5ce7' },
  D: { name: 'D Major', notes: [293.66, 369.99, 440.0], color: '#00d2ff' },
  E: { name: 'E Major', notes: [329.63, 415.3, 493.88], color: '#ff6b9d' },
  F: { name: 'F Major', notes: [349.23, 440.0, 523.25], color: '#00f5a0' },
  G: { name: 'G Major', notes: [392.0, 493.88, 587.33], color: '#ffd93d' },
  A: { name: 'A Major', notes: [440.0, 554.37, 659.25], color: '#a855f7' },
  Am: { name: 'A Minor', notes: [440.0, 523.25, 659.25], color: '#f472b6' },
  Em: { name: 'E Minor', notes: [329.63, 392.0, 493.88], color: '#34d399' },
}

const CHORD_KEYS = Object.keys(CHORDS)

function strumChord(audioCtx: AudioContext, notes: number[]) {
  notes.forEach((freq, i) => {
    setTimeout(() => {
      const now = audioCtx.currentTime
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(freq, now)
      gain.gain.setValueAtTime(0.25, now)
      gain.gain.setValueAtTime(0.25, now + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(now)
      osc.stop(now + 1.5)

      const osc2 = audioCtx.createOscillator()
      const gain2 = audioCtx.createGain()
      osc2.type = 'sawtooth'
      osc2.frequency.setValueAtTime(freq, now)
      gain2.gain.setValueAtTime(0.05, now)
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.8)
      osc2.connect(gain2).connect(audioCtx.destination)
      osc2.start(now)
      osc2.stop(now + 0.8)
    }, i * 40)
  })
}

function GuitarPage() {
  const [selectedChord, setSelectedChord] = useState('C')
  const [isStrumming, setIsStrumming] = useState(false)
  const [strumCount, setStrumCount] = useState(0)
  const [cameraActive, setCameraActive] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const recorderRef = useRef<SessionRecorderHandle>(null)
  
  // Ref to track last Y position for strum cross-over detection
  const lastStrumYRef = useRef<number | null>(null)

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    return audioCtxRef.current
  }, [])

  const handleStrum = useCallback(() => {
    const chord = CHORDS[selectedChord]
    if (!chord) return
    strumChord(getAudioCtx(), chord.notes)
    setStrumCount((c) => c + 1)
    
    // Record chord strum event
    recorderRef.current?.recordEvent(selectedChord)

    setIsStrumming(true)
    setTimeout(() => setIsStrumming(false), 300)
  }, [selectedChord, getAudioCtx])

  // Hand tracking algorithm for air guitar
  const handleHandResults = useCallback((results: HandTrackingResults) => {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      lastStrumYRef.current = null
      return
    }

    results.multiHandLandmarks.forEach((landmarks, index) => {
      // Find hand side
      const isLeftHand = results.multiHandedness[index]?.label === 'Left'
      const wrist = landmarks[0]
      if (!wrist) return

      // Mirrored coordinates (0 - 100)
      const mirroredX = (1 - wrist.x) * 100
      const yPercent = wrist.y * 100

      if (isLeftHand || mirroredX < 45) {
        // 1. Left hand (or hand on the left) selects the chord based on Y height
        const chordIndex = Math.floor((yPercent / 100) * CHORD_KEYS.length)
        const safeIndex = Math.max(0, Math.min(CHORD_KEYS.length - 1, chordIndex))
        setSelectedChord(CHORD_KEYS[safeIndex])
      } else {
        // 2. Right hand (or hand on the right) strums by crossing the horizontal center strings (Y = 50%)
        const indexTip = landmarks[8]
        if (!indexTip) return
        
        const currentY = indexTip.y * 100
        const prevY = lastStrumYRef.current

        if (prevY !== null) {
          // Strum is triggered when hand crosses Y = 50% line upwards or downwards
          const crossedCenter = (prevY < 50 && currentY >= 50) || (prevY > 50 && currentY <= 50)
          const velocity = Math.abs(currentY - prevY)
          
          if (crossedCenter && velocity > 2) {
            handleStrum()
          }
        }

        lastStrumYRef.current = currentY
      }
    })
  }, [handleStrum])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault()
        handleStrum()
      }
      const num = parseInt(e.key)
      if (num >= 1 && num <= CHORD_KEYS.length) {
        setSelectedChord(CHORD_KEYS[num - 1])
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [handleStrum])

  const chord = CHORDS[selectedChord]

  return (
    <div className="px-4 pb-12 pt-8">
      <div className="page-wrap">
        {/* Header */}
        <div className="rise-in mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="mb-1 text-3xl font-bold">🎸 Air Guitar</h1>
            <p className="m-0 text-sm text-[var(--bm-text-secondary)]">
              Play with hand gestures using camera, select a chord (1-8) and press SPACE to strum, or click buttons
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SessionRecorder instrument="guitar" ref={recorderRef} />
            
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
              <p className="m-0 text-xl font-bold" style={{ color: chord.color }}>{strumCount}</p>
              <p className="m-0 text-[10px] text-[var(--bm-text-muted)]">Strums</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
          {/* Main area */}
          <div className="rise-in grid gap-4 w-full" style={{ animationDelay: '150ms' }}>
            <div className="bm-card relative flex flex-col items-center justify-center overflow-hidden p-8" style={{ minHeight: 320 }}>
              {/* Strings */}
              <div className="absolute inset-x-8 top-1/2 -translate-y-1/2 space-y-6">
                {[1, 2, 3, 4, 5, 6].map((s) => (
                  <div
                    key={s}
                    className="h-px w-full transition-all duration-300"
                    style={{
                      background: isStrumming
                        ? `linear-gradient(90deg, transparent, ${chord.color}, transparent)`
                        : 'rgba(255,255,255,0.08)',
                      boxShadow: isStrumming ? `0 0 8px ${chord.color}66` : 'none',
                      transform: isStrumming ? `scaleY(${2 + Math.random() * 2})` : 'scaleY(1)',
                    }}
                  />
                ))}
              </div>

              {/* Chord Display */}
              <div className="relative z-10 text-center">
                <p
                  className="m-0 text-6xl font-black transition-all duration-200 sm:text-8xl"
                  style={{
                    color: chord.color,
                    textShadow: isStrumming ? `0 0 40px ${chord.color}88` : 'none',
                    transform: isStrumming ? 'scale(1.1)' : 'scale(1)',
                  }}
                >
                  {selectedChord}
                </p>
                <p className="m-0 mt-2 text-sm text-[var(--bm-text-muted)]">{chord.name}</p>
              </div>

              {/* Strum button */}
              <button
                onClick={handleStrum}
                className="relative z-10 mt-8 rounded-2xl px-10 py-4 text-lg font-bold text-white transition-all duration-200"
                style={{
                  background: `linear-gradient(135deg, ${chord.color}, ${chord.color}cc)`,
                  boxShadow: isStrumming
                    ? `0 0 32px ${chord.color}66, 0 8px 32px ${chord.color}44`
                    : `0 4px 16px ${chord.color}33`,
                  transform: isStrumming ? 'scale(0.95)' : 'scale(1)',
                  cursor: 'pointer',
                  border: 'none',
                }}
              >
                🎸 Strum (SPACE)
              </button>
            </div>

            {/* Chord Selector Buttons */}
            <div className="bm-card p-5">
              <h3 className="mb-4 text-sm font-semibold text-[var(--bm-text-secondary)]">Chords</h3>
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {CHORD_KEYS.map((key, i) => {
                  const c = CHORDS[key]
                  const isSelected = selectedChord === key
                  return (
                    <button
                      key={key}
                      onClick={() => setSelectedChord(key)}
                      className="flex flex-col items-center rounded-xl border p-2.5 transition-all duration-200"
                      style={{
                        background: isSelected ? `${c.color}22` : 'transparent',
                        borderColor: isSelected ? `${c.color}66` : 'rgba(255,255,255,0.06)',
                        boxShadow: isSelected ? `0 0 16px ${c.color}22` : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <span className="text-base font-bold" style={{ color: c.color }}>{key}</span>
                      <span className="text-[9px] text-[var(--bm-text-muted)]">{i + 1}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Camera / Play guide column */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '200ms' }}>
            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-xs font-semibold text-[var(--bm-text-secondary)]">Webcam Feed Overlay</p>
                <WebcamFeed onHandResults={handleHandResults} isActive={cameraActive} />
                <div className="bm-glass p-4 text-xs text-[var(--bm-text-muted)] space-y-1.5">
                  <p className="m-0 font-semibold text-[var(--bm-text-secondary)]">How to play air guitar:</p>
                  <ul className="m-0 pl-4 list-disc space-y-1">
                    <li>Left Hand: Move hand up and down on the left side of camera to select chords (C, D, E, F, G, A, Am, Em)</li>
                    <li>Right Hand: Strum up and down across the center line (horizontal strings level) to play!</li>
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
                      <p className="m-0 text-[var(--bm-text-muted)]">Numbers 1 to 8 select Chords respectively.</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">SPACE or ENTER to strum the selected chord.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">🖱️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Mouse / Touch</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Click on any chord button to select it, then click Strum.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">📷</span>
                    <div>
                      <p className="m-0 font-semibold text-emerald-400">Play with Camera</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Toggle camera mode. Use left hand to select chords and right hand to strum in the air!</p>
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

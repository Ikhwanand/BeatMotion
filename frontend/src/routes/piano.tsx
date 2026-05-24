import { createFileRoute } from '@tanstack/react-router'
import { useState, useRef, useCallback, useEffect } from 'react'
import WebcamFeed from '../components/WebcamFeed'
import type { HandTrackingResults } from '../hooks/useHandTracking'
import SessionRecorder from '../components/SessionRecorder'
import type { SessionRecorderHandle } from '../components/SessionRecorder'

export const Route = createFileRoute('/piano')({ component: PianoPage })

interface NoteData {
  note: string
  freq: number
  isBlack: boolean
}

const NOTES: NoteData[] = [
  { note: 'C4', freq: 261.63, isBlack: false },
  { note: 'C#4', freq: 277.18, isBlack: true },
  { note: 'D4', freq: 293.66, isBlack: false },
  { note: 'D#4', freq: 311.13, isBlack: true },
  { note: 'E4', freq: 329.63, isBlack: false },
  { note: 'F4', freq: 349.23, isBlack: false },
  { note: 'F#4', freq: 369.99, isBlack: true },
  { note: 'G4', freq: 392.0, isBlack: false },
  { note: 'G#4', freq: 415.3, isBlack: true },
  { note: 'A4', freq: 440.0, isBlack: false },
  { note: 'A#4', freq: 466.16, isBlack: true },
  { note: 'B4', freq: 493.88, isBlack: false },
  { note: 'C5', freq: 523.25, isBlack: false },
  { note: 'C#5', freq: 554.37, isBlack: true },
  { note: 'D5', freq: 587.33, isBlack: false },
  { note: 'D#5', freq: 622.25, isBlack: true },
  { note: 'E5', freq: 659.25, isBlack: false },
  { note: 'F5', freq: 698.46, isBlack: false },
  { note: 'F#5', freq: 739.99, isBlack: true },
  { note: 'G5', freq: 783.99, isBlack: false },
  { note: 'G#5', freq: 830.61, isBlack: true },
  { note: 'A5', freq: 880.0, isBlack: false },
  { note: 'A#5', freq: 932.33, isBlack: true },
  { note: 'B5', freq: 987.77, isBlack: false },
]

const KEY_MAP: Record<string, string> = {
  a: 'C4', w: 'C#4', s: 'D4', e: 'D#4', d: 'E4', f: 'F4',
  t: 'F#4', g: 'G4', y: 'G#4', h: 'A4', u: 'A#4', j: 'B4',
  k: 'C5', o: 'C#5', l: 'D5', p: 'D#5',
}

function playNote(audioCtx: AudioContext, freq: number) {
  const now = audioCtx.currentTime
  const osc = audioCtx.createOscillator()
  const gain = audioCtx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, now)

  const osc2 = audioCtx.createOscillator()
  osc2.type = 'triangle'
  osc2.frequency.setValueAtTime(freq, now)
  const gain2 = audioCtx.createGain()
  gain2.gain.setValueAtTime(0.15, now)
  gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.2)
  osc2.connect(gain2).connect(audioCtx.destination)
  osc2.start(now)
  osc2.stop(now + 1.2)

  gain.gain.setValueAtTime(0.4, now)
  gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5)
  osc.connect(gain).connect(audioCtx.destination)
  osc.start(now)
  osc.stop(now + 1.5)
}

function PianoPage() {
  const [activeNotes, setActiveNotes] = useState<Set<string>>(new Set())
  const [lastNote, setLastNote] = useState<string>('')
  const [cameraActive, setCameraActive] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const recorderRef = useRef<SessionRecorderHandle>(null)
  
  // Track currently active notes triggered by fingers to avoid machine-gunning
  const activeFingersRef = useRef<Record<string, string>>({})

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) audioCtxRef.current = new AudioContext()
    return audioCtxRef.current
  }, [])

  const triggerNote = useCallback((note: string, freq: number) => {
    playNote(getAudioCtx(), freq)
    setLastNote(note)
    
    // Record note event
    recorderRef.current?.recordEvent(note, freq)

    setActiveNotes((prev) => new Set(prev).add(note))
    setTimeout(() => {
      setActiveNotes((prev) => {
        const next = new Set(prev)
        next.delete(note)
        return next
      })
    }, 300)
  }, [getAudioCtx])

  // Process hand tracking landmarks for air piano keys
  const handleHandResults = useCallback((results: HandTrackingResults) => {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      activeFingersRef.current = {}
      return
    }

    const currentFingers: Record<string, string> = {}
    const whiteNotes = NOTES.filter((n) => !n.isBlack)
    const whiteWidth = 100 / whiteNotes.length

    results.multiHandLandmarks.forEach((landmarks, handIdx) => {
      // Use all 5 fingertips for maximum expression
      const fingertips = [4, 8, 12, 16, 20]

      fingertips.forEach((tipIdx) => {
        const tip = landmarks[tipIdx]
        if (!tip) return

        const fingerKey = `${handIdx}_${tipIdx}`
        const mirroredX = (1 - tip.x) * 100 // 0 to 100
        const yPercent = tip.y * 100 // 0 to 100

        // Fingertip must be pressed down (lower part of screen) to trigger piano key
        if (yPercent > 55) {
          let detectedNote: NoteData | null = null

          // 1. First check if it hits a black key (which sits on top of white keys)
          if (yPercent < 80) { // Black keys are shorter
            let tempWhiteIdx = -1
            for (let i = 0; i < NOTES.length; i++) {
              const note = NOTES[i]
              if (!note.isBlack) {
                tempWhiteIdx++
              } else {
                const blackCenter = (tempWhiteIdx + 0.65) * whiteWidth
                const leftBound = blackCenter - whiteWidth * 0.3
                const rightBound = blackCenter + whiteWidth * 0.3

                if (mirroredX >= leftBound && mirroredX <= rightBound) {
                  detectedNote = note
                  break
                }
              }
            }
          }

          // 2. If it did not hit a black key, check white keys
          if (!detectedNote) {
            const whiteIdx = Math.floor(mirroredX / whiteWidth)
            if (whiteIdx >= 0 && whiteIdx < whiteNotes.length) {
              detectedNote = whiteNotes[whiteIdx]
            }
          }

          if (detectedNote) {
            currentFingers[fingerKey] = detectedNote.note

            // Trigger note ONLY IF this finger transitioned to a new note (edge trigger)
            if (activeFingersRef.current[fingerKey] !== detectedNote.note) {
              triggerNote(detectedNote.note, detectedNote.freq)
            }
          }
        }
      })
    })

    activeFingersRef.current = currentFingers
  }, [triggerNote])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.repeat) return
      const noteName = KEY_MAP[e.key.toLowerCase()]
      if (noteName) {
        const noteData = NOTES.find((n) => n.note === noteName)
        if (noteData) triggerNote(noteData.note, noteData.freq)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [triggerNote])

  const whiteNotes = NOTES.filter((n) => !n.isBlack)
  const whiteWidth = 100 / whiteNotes.length

  return (
    <div className="px-4 pb-12 pt-8">
      <div className="page-wrap">
        {/* Header */}
        <div className="rise-in mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="mb-1 text-3xl font-bold">🎹 Air Piano</h1>
            <p className="m-0 text-sm text-[var(--bm-text-secondary)]">
              Play with hand gestures using camera, click keys, or use keyboard (A-L for white keys, sharps above)
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SessionRecorder instrument="piano" ref={recorderRef} />
            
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

            <div className="bm-glass px-4 py-1.5 text-center min-w-[80px]">
              <p className="m-0 text-lg font-bold text-cyan-400">{lastNote || '—'}</p>
              <p className="m-0 text-[10px] text-[var(--bm-text-muted)]">Last Note</p>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
          {/* Piano Keyboard Component */}
          <div
            className="rise-in bm-card relative w-full overflow-hidden"
            style={{ height: 280, animationDelay: '150ms' }}
          >
            {/* White keys */}
            <div className="absolute inset-0 flex">
              {whiteNotes.map((note) => {
                const isActive = activeNotes.has(note.note)
                return (
                  <button
                    key={note.note}
                    onClick={() => triggerNote(note.note, note.freq)}
                    className="relative flex flex-col items-center justify-end border-r pb-4 transition-all duration-100"
                    style={{
                      width: `${whiteWidth}%`,
                      height: '100%',
                      background: isActive
                        ? 'linear-gradient(180deg, #1a1a3e, #2a2a5e)'
                        : 'linear-gradient(180deg, #2a2a3e, #1a1a2e)',
                      borderColor: 'rgba(255,255,255,0.06)',
                      boxShadow: isActive ? `inset 0 0 20px rgba(0, 210, 255, 0.3), 0 0 12px rgba(0, 210, 255, 0.2)` : 'none',
                      cursor: 'pointer',
                    }}
                  >
                    <span className="text-[9px] text-[var(--bm-text-muted)]">{note.note}</span>
                  </button>
                )
              })}
            </div>

            {/* Black keys overlay */}
            {(() => {
              let whiteIdx = -1
              return NOTES.map((note) => {
                if (!note.isBlack) {
                  whiteIdx++
                  return null
                }
                const isActive = activeNotes.has(note.note)
                const leftPos = (whiteIdx + 0.65) * whiteWidth
                return (
                  <button
                    key={note.note}
                    onClick={() => triggerNote(note.note, note.freq)}
                    className="absolute top-0 z-10 flex items-end justify-center rounded-b-lg pb-3 transition-all duration-100"
                    style={{
                      left: `${leftPos}%`,
                      width: `${whiteWidth * 0.6}%`,
                      height: '58%',
                      background: isActive
                        ? 'linear-gradient(180deg, #1a1a3e, #0a0a2a)'
                        : 'linear-gradient(180deg, #0e0e1e, #060612)',
                      boxShadow: isActive
                        ? `0 0 16px rgba(108, 92, 231, 0.5), inset 0 0 8px rgba(108, 92, 231, 0.3)`
                        : '0 4px 8px rgba(0,0,0,0.5)',
                      cursor: 'pointer',
                      border: `1px solid ${isActive ? 'rgba(108,92,231,0.4)' : 'rgba(255,255,255,0.04)'}`,
                    }}
                  >
                    <span className="text-[8px] text-[var(--bm-text-muted)]">{note.note}</span>
                  </button>
                )
              })
            })()}
          </div>

          {/* Camera / Play guide column */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '200ms' }}>
            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-xs font-semibold text-[var(--bm-text-secondary)]">Webcam Feed Overlay</p>
                <WebcamFeed onHandResults={handleHandResults} isActive={cameraActive} />
                <div className="bm-glass p-4 text-xs text-[var(--bm-text-muted)] space-y-1.5">
                  <p className="m-0 font-semibold text-[var(--bm-text-secondary)]">How to play air piano:</p>
                  <ul className="m-0 pl-4 list-disc space-y-1">
                    <li>Keep hands visible inside camera frame</li>
                    <li>Move any of your 5 fingertips down towards the bottom area to press piano keys</li>
                    <li>Move fingertips back up to release the keys</li>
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
                      <p className="m-0 text-[var(--bm-text-muted)]">A, S, D, F, G, H, J, K, L (White keys)</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">W, E, T, Y, U, O, P (Black sharps/flats)</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">🖱️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Mouse / Touch</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Directly click on the visual piano keys to play them.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">📷</span>
                    <div>
                      <p className="m-0 font-semibold text-cyan-400">Play with Camera</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Toggle camera mode. Use all 10 fingers in the air to play like a real pianist!</p>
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

import { createFileRoute } from '@tanstack/react-router'
import { useState, useRef, useEffect, useCallback } from 'react'
import WebcamFeed from '../components/WebcamFeed'
import type { HandTrackingResults } from '../hooks/useHandTracking'
import SessionRecorder from '../components/SessionRecorder'
import type { SessionRecorderHandle } from '../components/SessionRecorder'

export const Route = createFileRoute('/drums')({ component: DrumsPage })

const DRUM_ZONES = [
  { id: 'crash', name: 'Crash', key: 'Q', freq: 0, x: 10, y: 5, w: 18, h: 20, color: '#ffd93d' },
  { id: 'hihat', name: 'Hi-Hat', key: 'W', freq: 0, x: 32, y: 8, w: 16, h: 18, color: '#00d2ff' },
  { id: 'ride', name: 'Ride', key: 'E', freq: 0, x: 72, y: 5, w: 18, h: 20, color: '#ffd93d' },
  { id: 'tom-high', name: 'Tom Hi', key: 'A', freq: 300, x: 25, y: 30, w: 20, h: 22, color: '#6c5ce7' },
  { id: 'snare', name: 'Snare', key: 'S', freq: 200, x: 50, y: 28, w: 20, h: 22, color: '#ff6b9d' },
  { id: 'tom-low', name: 'Tom Lo', key: 'D', freq: 150, x: 75, y: 30, w: 20, h: 22, color: '#a855f7' },
  { id: 'kick', name: 'Kick', key: 'SPACE', freq: 80, x: 40, y: 60, w: 30, h: 28, color: '#00f5a0' },
]

function createDrumSound(audioCtx: AudioContext, type: string) {
  const now = audioCtx.currentTime

  if (type === 'kick') {
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(150, now)
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.15)
    gain.gain.setValueAtTime(1, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.4)
  } else if (type === 'snare') {
    const noise = audioCtx.createBufferSource()
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.15, audioCtx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noise.buffer = buf
    const noiseGain = audioCtx.createGain()
    noiseGain.gain.setValueAtTime(0.8, now)
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15)
    const filter = audioCtx.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = 1000
    noise.connect(filter).connect(noiseGain).connect(audioCtx.destination)
    noise.start(now)
    const osc = audioCtx.createOscillator()
    const oscGain = audioCtx.createGain()
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(180, now)
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.08)
    oscGain.gain.setValueAtTime(0.7, now)
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08)
    osc.connect(oscGain).connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.15)
  } else if (type === 'hihat' || type === 'ride') {
    const noise = audioCtx.createBufferSource()
    const duration = type === 'ride' ? 0.4 : 0.08
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * duration, audioCtx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noise.buffer = buf
    const gain = audioCtx.createGain()
    gain.gain.setValueAtTime(0.3, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
    const bandpass = audioCtx.createBiquadFilter()
    bandpass.type = 'bandpass'
    bandpass.frequency.value = type === 'ride' ? 6000 : 10000
    bandpass.Q.value = 1
    noise.connect(bandpass).connect(gain).connect(audioCtx.destination)
    noise.start(now)
  } else if (type === 'crash') {
    const noise = audioCtx.createBufferSource()
    const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 0.8, audioCtx.sampleRate)
    const data = buf.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    noise.buffer = buf
    const gain = audioCtx.createGain()
    gain.gain.setValueAtTime(0.5, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8)
    const hp = audioCtx.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 4000
    noise.connect(hp).connect(gain).connect(audioCtx.destination)
    noise.start(now)
  } else {
    // Tom
    const freq = type === 'tom-high' ? 240 : 140
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.2)
    gain.gain.setValueAtTime(0.8, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.3)
  }
}

function DrumsPage() {
  const [activeZones, setActiveZones] = useState<Set<string>>(new Set())
  const [hitCount, setHitCount] = useState(0)
  const [cameraActive, setCameraActive] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const recorderRef = useRef<SessionRecorderHandle>(null)
  
  // Track occupied zones to prevent machine-gun double triggers
  const occupiedZonesRef = useRef<Set<string>>(new Set())

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext()
    }
    return audioCtxRef.current
  }, [])

  const triggerDrum = useCallback((zoneId: string) => {
    const ctx = getAudioCtx()
    createDrumSound(ctx, zoneId)
    setHitCount((c) => c + 1)
    
    // Record hit event
    recorderRef.current?.recordEvent(zoneId)

    setActiveZones((prev) => new Set(prev).add(zoneId))
    setTimeout(() => {
      setActiveZones((prev) => {
        const next = new Set(prev)
        next.delete(zoneId)
        return next
      })
    }, 200)
  }, [getAudioCtx])

  // Process hand tracking landmarks for drum hits
  const handleHandResults = useCallback((results: HandTrackingResults) => {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      // Clear occupied zones if no hands detected
      occupiedZonesRef.current.clear()
      return
    }

    const currentOccupied = new Set<string>()

    results.multiHandLandmarks.forEach((landmarks) => {
      // We track both the Index fingertip (landmark 8) and Middle fingertip (landmark 12) for drum hits
      const fingertips = [landmarks[8], landmarks[12]]

      fingertips.forEach((tip) => {
        if (!tip) return

        // MediaPipe X is 0 (left of raw image) to 1 (right of raw image)
        // Since we mirrored our display, we need to mirror X coordinates to match the screen visual layout
        const mirroredX = (1 - tip.x) * 100 // convert to percentage (0 - 100)
        const yPercent = tip.y * 100 // convert to percentage (0 - 100)

        // Check if fingertip falls inside any drum zone boundaries
        DRUM_ZONES.forEach((zone) => {
          const leftBound = zone.x - zone.w / 2
          const rightBound = zone.x + zone.w / 2
          const topBound = zone.y
          const bottomBound = zone.y + zone.h

          if (
            mirroredX >= leftBound &&
            mirroredX <= rightBound &&
            yPercent >= topBound &&
            yPercent <= bottomBound
          ) {
            currentOccupied.add(zone.id)
            
            // Trigger hit ONLY IF it wasn't occupied in the previous frames (edge trigger)
            if (!occupiedZonesRef.current.has(zone.id)) {
              triggerDrum(zone.id)
            }
          }
        })
      })
    })

    // Update occupied zones reference
    occupiedZonesRef.current = currentOccupied
  }, [triggerDrum])

  // Keyboard controls
  useEffect(() => {
    const keyMap: Record<string, string> = {
      q: 'crash', w: 'hihat', e: 'ride',
      a: 'tom-high', s: 'snare', d: 'tom-low',
      ' ': 'kick',
    }
    const handler = (e: KeyboardEvent) => {
      const zone = keyMap[e.key.toLowerCase()]
      if (zone && !e.repeat) triggerDrum(zone)
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [triggerDrum])

  return (
    <div className="px-4 pb-12 pt-8">
      <div className="page-wrap">
        {/* Header */}
        <div className="rise-in mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="mb-1 text-3xl font-bold">
              🥁 Virtual Drum Kit
            </h1>
            <p className="m-0 text-sm text-[var(--bm-text-secondary)]">
              Play using hand gestures via webcam, keyboard keys (Q W E A S D SPACE), or clicking the pads
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <SessionRecorder instrument="drums" ref={recorderRef} />
            
            {/* Toggle Camera button */}
            <button
              onClick={() => {
                setCameraActive(!cameraActive)
                // Initialize audio context on first user interaction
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
          {/* Drum Kit Layout */}
          <div className="rise-in bm-card relative p-8 w-full" style={{ animationDelay: '150ms' }}>
            {/* Visual drum layout */}
            <div className="relative w-full" style={{ paddingBottom: '70%' }}>
              {DRUM_ZONES.map((zone) => {
                const isActive = activeZones.has(zone.id)
                return (
                  <button
                    key={zone.id}
                    onClick={() => triggerDrum(zone.id)}
                    className="absolute flex flex-col items-center justify-center rounded-2xl border-2 transition-all duration-100"
                    style={{
                      left: `${zone.x}%`,
                      top: `${zone.y}%`,
                      width: `${zone.w}%`,
                      height: `${zone.h}%`,
                      transform: `translate(-50%, 0) ${isActive ? 'scale(1.08)' : 'scale(1)'}`,
                      backgroundColor: isActive ? `${zone.color}33` : `${zone.color}11`,
                      borderColor: isActive ? zone.color : `${zone.color}44`,
                      boxShadow: isActive
                        ? `0 0 24px ${zone.color}66, 0 0 48px ${zone.color}33, inset 0 0 16px ${zone.color}22`
                        : `0 0 0 transparent`,
                      cursor: 'pointer',
                    }}
                  >
                    <span
                      className="text-xs font-bold sm:text-sm"
                      style={{ color: isActive ? zone.color : `${zone.color}cc` }}
                    >
                      {zone.name}
                    </span>
                    <span
                      className="mt-0.5 rounded bg-black/30 px-1 py-0.5 font-mono text-[9px]"
                      style={{ color: `${zone.color}88` }}
                    >
                      {zone.key}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Camera / Instructions column */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '200ms' }}>
            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-xs font-semibold text-[var(--bm-text-secondary)]">Webcam Feed Overlay</p>
                <WebcamFeed onHandResults={handleHandResults} isActive={cameraActive} />
                <div className="bm-glass p-4 text-xs text-[var(--bm-text-muted)] space-y-1.5">
                  <p className="m-0 font-semibold text-[var(--bm-text-secondary)]">How to play with camera:</p>
                  <ul className="m-0 pl-4 list-disc space-y-1">
                    <li>Allow camera access if prompted</li>
                    <li>Hold your hand in front of the camera</li>
                    <li>Move your fingertips (index/middle) inside the drum zone boxes shown on the screen</li>
                    <li>Enjoy playing air drums!</li>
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
                      <p className="m-0 text-[var(--bm-text-muted)]">Q (Crash), W (Hi-Hat), E (Ride)</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">A (Tom Hi), S (Snare), D (Tom Lo)</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">SPACE (Kick)</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">🖱️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Mouse / Touch</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Click on any drum pad in the layout to play immediately.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">📷</span>
                    <div>
                      <p className="m-0 font-semibold text-emerald-400">Play with Camera (Beta)</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Toggle camera mode using the button above. Wave your hands in the air to strike the virtual drums!</p>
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

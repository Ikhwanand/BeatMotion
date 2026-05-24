import { createFileRoute } from '@tanstack/react-router'
import { useState, useRef, useCallback, useEffect } from 'react'
import WebcamFeed from '../components/WebcamFeed'
import type { HandTrackingResults } from '../hooks/useHandTracking'
import SessionRecorder from '../components/SessionRecorder'
import type { SessionRecorderHandle } from '../components/SessionRecorder'

export const Route = createFileRoute('/theremin')({ component: ThereminPage })

function ThereminPage() {
  const [isPlaying, setIsPlaying] = useState(false)
  const [freq, setFreq] = useState(440)
  const [volume, setVolume] = useState(0.5)
  const [handPos, setHandPos] = useState({ x: 0.5, y: 0.5 })
  const [cameraActive, setCameraActive] = useState(false)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const oscRef = useRef<OscillatorNode | null>(null)
  const gainRef = useRef<GainNode | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const areaRef = useRef<HTMLDivElement>(null)
  const animRef = useRef<number>(0)
  const recorderRef = useRef<SessionRecorderHandle>(null)
  const lastRecordTimeRef = useRef<number>(0)

  const startSound = useCallback(() => {
    if (oscRef.current) return
    const ctx = audioCtxRef.current || new AudioContext()
    audioCtxRef.current = ctx

    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 2048

    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, ctx.currentTime)
    gain.gain.setValueAtTime(volume * 0.3, ctx.currentTime)

    osc.connect(gain).connect(analyser).connect(ctx.destination)
    osc.start()

    oscRef.current = osc
    gainRef.current = gain
    analyserRef.current = analyser
    setIsPlaying(true)
  }, [freq, volume])

  const stopSound = useCallback(() => {
    if (oscRef.current) {
      oscRef.current.stop()
      oscRef.current.disconnect()
      oscRef.current = null
    }
    gainRef.current = null
    analyserRef.current = null
    setIsPlaying(false)
  }, [])

  // Handle direct mouse move play
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (cameraActive) return // Ignore mouse if camera active
    if (!areaRef.current) return
    const rect = areaRef.current.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    setHandPos({ x, y })

    const newFreq = 100 + x * 900
    const newVol = 1 - y
    setFreq(Math.round(newFreq))
    setVolume(newVol)

    const nowTime = Date.now()
    if (nowTime - lastRecordTimeRef.current > 100) {
      recorderRef.current?.recordEvent(`${Math.round(newFreq)}Hz`, Math.round(newFreq))
      lastRecordTimeRef.current = nowTime
    }

    if (oscRef.current && gainRef.current && audioCtxRef.current) {
      oscRef.current.frequency.setTargetAtTime(newFreq, audioCtxRef.current.currentTime, 0.01)
      gainRef.current.gain.setTargetAtTime(newVol * 0.3, audioCtxRef.current.currentTime, 0.01)
    }
  }, [cameraActive])

  // Hand tracking algorithm for air theremin
  const handleHandResults = useCallback((results: HandTrackingResults) => {
    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      // Mute/lower volume if hand leaves screen
      if (gainRef.current && audioCtxRef.current) {
        gainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.1)
      }
      return
    }

    // Auto-start sound on hand detection if playing
    if (!isPlaying) {
      startSound()
    }

    const firstHand = results.multiHandLandmarks[0]
    const wrist = firstHand[0]
    if (!wrist) return

    // Mirrored coordinates (0 to 1)
    const mirroredX = 1 - wrist.x
    const yPercent = wrist.y

    setHandPos({ x: mirroredX, y: yPercent })

    // Map X to Pitch (100 Hz to 1000 Hz)
    const newFreq = 100 + mirroredX * 900
    // Map Y to Volume (inverse Y, high in air = loud, down = quiet)
    const newVol = Math.max(0, Math.min(1, 1 - yPercent))

    setFreq(Math.round(newFreq))
    setVolume(newVol)

    const nowTime = Date.now()
    if (nowTime - lastRecordTimeRef.current > 100) {
      recorderRef.current?.recordEvent(`${Math.round(newFreq)}Hz`, Math.round(newFreq))
      lastRecordTimeRef.current = nowTime
    }

    if (oscRef.current && gainRef.current && audioCtxRef.current) {
      oscRef.current.frequency.setTargetAtTime(newFreq, audioCtxRef.current.currentTime, 0.02)
      gainRef.current.gain.setTargetAtTime(newVol * 0.3, audioCtxRef.current.currentTime, 0.02)
    }
  }, [isPlaying, startSound])

  // Waveform visualization
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const draw = () => {
      animRef.current = requestAnimationFrame(draw)
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const w = canvas.width
      const h = canvas.height
      ctx.clearRect(0, 0, w, h)

      if (analyserRef.current) {
        const bufLen = analyserRef.current.frequencyBinCount
        const data = new Uint8Array(bufLen)
        analyserRef.current.getByteTimeDomainData(data)

        ctx.lineWidth = 2
        ctx.strokeStyle = '#6c5ce7'
        ctx.shadowColor = '#6c5ce7'
        ctx.shadowBlur = 8
        ctx.beginPath()
        const sliceW = w / bufLen
        let xPos = 0
        for (let i = 0; i < bufLen; i++) {
          const v = data[i] / 128.0
          const yPos = (v * h) / 2
          if (i === 0) ctx.moveTo(xPos, yPos)
          else ctx.lineTo(xPos, yPos)
          xPos += sliceW
        }
        ctx.lineTo(w, h / 2)
        ctx.stroke()
        ctx.shadowBlur = 0
      } else {
        ctx.strokeStyle = 'rgba(108, 92, 231, 0.2)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, h / 2)
        ctx.lineTo(w, h / 2)
        ctx.stroke()
      }
    }
    draw()
    return () => cancelAnimationFrame(animRef.current)
  }, [isPlaying])

  return (
    <div className="px-4 pb-12 pt-8">
      <div className="page-wrap">
        {/* Header */}
        <div className="rise-in mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="mb-1 text-3xl font-bold">🎵 Hand Theremin</h1>
            <p className="m-0 text-sm text-[var(--bm-text-secondary)]">
              Click area to start playing with mouse, or turn on Camera mode to control sound using hand position in the air
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SessionRecorder instrument="theremin" ref={recorderRef} />
            
            <button
              onClick={() => {
                if (cameraActive) {
                  stopSound()
                  setCameraActive(false)
                } else {
                  setCameraActive(true)
                  getAudioCtx()
                }
              }}
              className={`bm-btn text-xs sm:text-sm transition-all duration-200 ${
                cameraActive 
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 border border-rose-500/30' 
                  : 'bm-btn-primary'
              }`}
            >
              {cameraActive ? '📷 Turn Camera Off' : '📷 Play with Camera (Beta)'}
            </button>

            <div className="flex gap-2">
              <div className="bm-glass px-3 py-1 text-center min-w-[70px]">
                <p className="m-0 font-mono text-sm font-bold text-emerald-400">{freq} Hz</p>
                <p className="m-0 text-[9px] text-[var(--bm-text-muted)]">Frequency</p>
              </div>
              <div className="bm-glass px-3 py-1 text-center min-w-[70px]">
                <p className="m-0 font-mono text-sm font-bold text-cyan-400">{Math.round(volume * 100)}%</p>
                <p className="m-0 text-[9px] text-[var(--bm-text-muted)]">Volume</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
          {/* Pitch/Vol board */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '150ms' }}>
            <div
              ref={areaRef}
              onClick={() => {
                if (!cameraActive) {
                  isPlaying ? stopSound() : startSound()
                }
              }}
              onMouseMove={handleMouseMove}
              className={`bm-card relative overflow-hidden ${
                cameraActive ? 'cursor-not-allowed opacity-40' : 'cursor-crosshair'
              }`}
              style={{ height: 350 }}
            >
              {/* Grid lines */}
              <div className="absolute inset-0 opacity-10">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={`h-${i}`}
                    className="absolute left-0 right-0 h-px bg-white"
                    style={{ top: `${(i + 1) * 10}%` }}
                  />
                ))}
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={`v-${i}`}
                    className="absolute bottom-0 top-0 w-px bg-white"
                    style={{ left: `${(i + 1) * 10}%` }}
                  />
                ))}
              </div>

              {/* Axis labels */}
              <div className="absolute bottom-3 left-3 text-xs text-[var(--bm-text-muted)]">Low Pitch</div>
              <div className="absolute bottom-3 right-3 text-xs text-[var(--bm-text-muted)]">High Pitch</div>
              <div className="absolute left-3 top-3 text-xs text-[var(--bm-text-muted)]">Loud</div>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs text-[var(--bm-text-muted)]">
                → Pitch (X axis) →
              </div>

              {/* Cursor glow */}
              {isPlaying && !cameraActive && (
                <div
                  className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full"
                  style={{
                    left: `${handPos.x * 100}%`,
                    top: `${handPos.y * 100}%`,
                    background: `radial-gradient(circle, rgba(108, 92, 231, 0.8), transparent 70%)`,
                    boxShadow: `0 0 40px rgba(108, 92, 231, 0.6), 0 0 80px rgba(108, 92, 231, 0.3)`,
                    width: 40 + volume * 40,
                    height: 40 + volume * 40,
                  }}
                />
              )}

              {/* Center status message */}
              {!cameraActive && !isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="m-0 text-sm text-[var(--bm-text-muted)]">Click here to start mouse control</p>
                </div>
              )}
              {cameraActive && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="m-0 text-sm text-[var(--bm-text-muted)]">Camera tracking active. See webcam feed panel.</p>
                </div>
              )}
            </div>

            {/* Waveform visualizer */}
            <div className="bm-card p-4 overflow-hidden">
              <p className="mb-2 text-[10px] font-semibold text-[var(--bm-text-muted)] uppercase tracking-wider">Sound Waveform</p>
              <canvas ref={canvasRef} width={900} height={80} className="w-full" style={{ height: 60 }} />
            </div>
          </div>

          {/* Camera feed column */}
          <div className="rise-in flex flex-col gap-4 w-full" style={{ animationDelay: '200ms' }}>
            {cameraActive ? (
              <div className="flex flex-col gap-3">
                <p className="m-0 text-xs font-semibold text-[var(--bm-text-secondary)]">Webcam Feed Overlay</p>
                <WebcamFeed onHandResults={handleHandResults} isActive={cameraActive} />
                <div className="bm-glass p-4 text-xs text-[var(--bm-text-muted)] space-y-1.5">
                  <p className="m-0 font-semibold text-[var(--bm-text-secondary)]">How to play air theremin:</p>
                  <ul className="m-0 pl-4 list-disc space-y-1">
                    <li>Hold your hand up in front of the camera</li>
                    <li>Move hand Left / Right to change Pitch</li>
                    <li>Move hand Up / Down to change Volume</li>
                  </ul>
                </div>
              </div>
            ) : (
              <div className="bm-card p-5">
                <h3 className="mb-3 text-sm font-semibold text-[var(--bm-text-secondary)]">Interactive Play Guide</h3>
                <div className="space-y-4 text-xs">
                  <div className="flex gap-3">
                    <span className="text-lg">🖱️</span>
                    <div>
                      <p className="m-0 font-semibold text-[var(--bm-text)]">Mouse Control</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Click inside the dark board, then move mouse to change sound. Click again to stop.</p>
                    </div>
                  </div>
                  <div className="flex gap-3 border-t border-[var(--bm-border)] pt-3">
                    <span className="text-lg">📷</span>
                    <div>
                      <p className="m-0 font-semibold text-emerald-400">Play with Camera</p>
                      <p className="m-0 text-[var(--bm-text-muted)]">Toggle camera mode. Raise your hand in front of the lens to play sound dynamically like a classic Theremin!</p>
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

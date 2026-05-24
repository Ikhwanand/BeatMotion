import { useEffect, useRef, useState } from 'react'
import { useHandTracking } from '../hooks/useHandTracking'
import type { HandTrackingResults } from '../hooks/useHandTracking'

interface WebcamFeedProps {
  onHandResults: (results: HandTrackingResults) => void
  isActive: boolean
}

export default function WebcamFeed({ onHandResults, isActive }: WebcamFeedProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)

  const { isLoaded, isTracking, error, startTracking, stopTracking } = useHandTracking({
    onResults: (results) => {
      // Send landmarks to parent component for instrument logic
      onHandResults(results)
      // Render landmarks on our canvas overlay
      drawHandLandmarks(results)
    },
    maxNumHands: 2,
    minDetectionConfidence: 0.55,
    minTrackingConfidence: 0.55,
  })

  // Start or stop camera feed based on isActive state
  useEffect(() => {
    let active = true

    const toggleCamera = async () => {
      if (isActive && isLoaded && videoRef.current) {
        try {
          setCameraError(null)
          await startTracking(videoRef.current)
        } catch (err: any) {
          if (active) {
            setCameraError(err.message || 'Error accessing webcam')
          }
        }
      } else {
        stopTracking()
        clearCanvas()
      }
    }

    toggleCamera()

    return () => {
      active = false
    }
  }, [isActive, isLoaded, startTracking, stopTracking])

  const clearCanvas = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }

  // Draw landmarks on the canvas overlay
  const drawHandLandmarks = (results: HandTrackingResults) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Clear previous frame
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      return
    }

    results.multiHandLandmarks.forEach((landmarks, handIndex) => {
      const isLeft = results.multiHandedness[handIndex]?.label === 'Left'
      // Neon colors matching our theme (Primary purple for left hand, secondary cyan for right hand)
      const color = isLeft ? '#6c5ce7' : '#00d2ff'
      const shadowColor = isLeft ? 'rgba(108, 92, 231, 0.6)' : 'rgba(0, 210, 255, 0.6)'

      // Draw connection lines
      ctx.lineWidth = 3
      ctx.strokeStyle = color
      ctx.shadowColor = shadowColor
      ctx.shadowBlur = 4

      // Draw connections
      const drawConnection = (from: number, to: number) => {
        const pt1 = landmarks[from]
        const pt2 = landmarks[to]
        if (!pt1 || !pt2) return
        ctx.beginPath()
        ctx.moveTo(pt1.x * canvas.width, pt1.y * canvas.height)
        ctx.lineTo(pt2.x * canvas.width, pt2.y * canvas.height)
        ctx.stroke()
      }

      // Thumb
      drawConnection(0, 1)
      drawConnection(1, 2)
      drawConnection(2, 3)
      drawConnection(3, 4)

      // Index finger
      drawConnection(0, 5)
      drawConnection(5, 6)
      drawConnection(6, 7)
      drawConnection(7, 8)

      // Middle finger
      drawConnection(9, 10)
      drawConnection(10, 11)
      drawConnection(11, 12)

      // Ring finger
      drawConnection(13, 14)
      drawConnection(14, 15)
      drawConnection(15, 16)

      // Pinky
      drawConnection(0, 17)
      drawConnection(17, 18)
      drawConnection(18, 19)
      drawConnection(19, 20)

      // Palm base connections
      drawConnection(5, 9)
      drawConnection(9, 13)
      drawConnection(13, 17)

      // Draw landmark points
      ctx.shadowBlur = 8
      landmarks.forEach((pt) => {
        ctx.beginPath()
        ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 5, 0, 2 * Math.PI)
        ctx.fillStyle = '#ffffff'
        ctx.fill()
        ctx.lineWidth = 2
        ctx.strokeStyle = color
        ctx.stroke()
      })
      ctx.shadowBlur = 0
    })
  }

  const hasError = error || cameraError

  return (
    <div className="webcam-container relative mx-auto w-full max-w-[640px] aspect-[4/3] bg-black/40 border border-[var(--bm-border)] rounded-2xl overflow-hidden shadow-2xl">
      {/* Video Element */}
      <video
        ref={videoRef}
        playsInline
        muted
        className="w-full h-full object-cover scale-x-[-1]" // Mirror the output
      />

      {/* Canvas Overlay */}
      <canvas
        ref={canvasRef}
        width={640}
        height={480}
        className="absolute inset-0 w-full h-full pointer-events-none scale-x-[-1]" // Mirror canvas to match video
      />

      {/* Loading state overlay */}
      {isActive && !isTracking && !hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--bm-bg)]/80 backdrop-blur-sm transition-all">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-[var(--bm-primary)] border-t-transparent mb-3" />
          <p className="m-0 text-sm text-[var(--bm-text-secondary)] font-medium">
            {!isLoaded ? 'Loading Computer Vision Model...' : 'Starting camera feed...'}
          </p>
        </div>
      )}

      {/* Error state overlay */}
      {hasError && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[var(--bm-bg)]/90 p-6 text-center">
          <span className="text-3xl mb-2">⚠️</span>
          <p className="m-0 text-sm font-semibold text-rose-500 mb-1">Webcam / Tracking Error</p>
          <p className="m-0 text-xs text-[var(--bm-text-muted)] max-w-sm">
            {error || cameraError || 'Could not access webcam. Please check your camera permissions.'}
          </p>
        </div>
      )}

      {/* Hand tracking active badge */}
      {isTracking && (
        <div className="absolute top-3 left-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-emerald-500/30 flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          CV ACTIVE
        </div>
      )}
    </div>
  )
}

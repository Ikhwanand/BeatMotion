import { useEffect, useRef, useState, useCallback } from 'react'

// Define global MediaPipe types for TypeScript
declare global {
  interface Window {
    Hands: any
    Camera: any
  }
}

export interface Landmark {
  x: number
  y: number
  z: number
}

export interface HandTrackingResults {
  multiHandLandmarks: Landmark[][]
  multiHandedness: {
    index: number
    score: number
    label: 'Left' | 'Right'
  }[]
}

interface UseHandTrackingProps {
  onResults?: (results: HandTrackingResults) => void
  maxNumHands?: number
  minDetectionConfidence?: number
  minTrackingConfidence?: number
}

export function useHandTracking({
  onResults,
  maxNumHands = 2,
  minDetectionConfidence = 0.6,
  minTrackingConfidence = 0.6,
}: UseHandTrackingProps = {}) {
  const [isLoaded, setIsLoaded] = useState(false)
  const [isTracking, setIsTracking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const handsRef = useRef<any>(null)
  const cameraRef = useRef<any>(null)
  const callbackRef = useRef(onResults)

  // Keep callback updated without triggering re-runs
  useEffect(() => {
    callbackRef.current = onResults
  }, [onResults])

  // Load MediaPipe scripts dynamically
  useEffect(() => {
    let active = true

    const loadScripts = async () => {
      try {
        if (!window.Hands) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js'
            script.async = true
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Failed to load MediaPipe Hands script'))
            document.head.appendChild(script)
          })
        }

        if (!window.Camera) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script')
            script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js'
            script.async = true
            script.onload = () => resolve()
            script.onerror = () => reject(new Error('Failed to load MediaPipe Camera Utils script'))
            document.head.appendChild(script)
          })
        }

        if (active) {
          setIsLoaded(true)
        }
      } catch (err: any) {
        if (active) {
          setError(err.message || 'Failed to initialize MediaPipe')
        }
      }
    }

    loadScripts()

    return () => {
      active = false
    }
  }, [])

  // Start tracking session
  const startTracking = useCallback(async (videoElement: HTMLVideoElement) => {
    if (!isLoaded || !window.Hands || !window.Camera) {
      setError('MediaPipe scripts are not fully loaded yet.')
      return
    }

    try {
      videoRef.current = videoElement
      setError(null)

      // Initialize Hands instance if not created
      if (!handsRef.current) {
        const hands = new window.Hands({
          locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        })

        hands.setOptions({
          maxNumHands,
          modelComplexity: 1,
          minDetectionConfidence,
          minTrackingConfidence,
        })

        hands.onResults((results: HandTrackingResults) => {
          if (callbackRef.current) {
            callbackRef.current(results)
          }
        })

        handsRef.current = hands
      }

      // Initialize Camera if not created
      if (!cameraRef.current && videoRef.current) {
        const camera = new window.Camera(videoRef.current, {
          onFrame: async () => {
            if (videoRef.current && handsRef.current) {
              await handsRef.current.send({ image: videoRef.current })
            }
          },
          width: 640,
          height: 480,
        })

        cameraRef.current = camera
      }

      if (cameraRef.current) {
        await cameraRef.current.start()
        setIsTracking(true)
      }
    } catch (err: any) {
      setError(err.message || 'Failed to start camera tracking')
      setIsTracking(false)
    }
  }, [isLoaded, maxNumHands, minDetectionConfidence, minTrackingConfidence])

  // Stop tracking session
  const stopTracking = useCallback(() => {
    if (cameraRef.current) {
      cameraRef.current.stop()
      cameraRef.current = null
    }
    if (handsRef.current) {
      handsRef.current.close()
      handsRef.current = null
    }
    setIsTracking(false)
  }, [])

  // Auto clean up
  useEffect(() => {
    return () => {
      if (cameraRef.current) {
        cameraRef.current.stop()
      }
    }
  }, [])

  return {
    isLoaded,
    isTracking,
    error,
    startTracking,
    stopTracking,
  }
}

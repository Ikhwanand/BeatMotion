import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react'
import { createPortal } from 'react-dom'
import { api } from '../utils/api'

interface SessionRecorderProps {
  instrument: 'drums' | 'piano' | 'guitar' | 'theremin' | 'beatpad'
  onSaveSuccess?: () => void
}

export interface SessionRecorderHandle {
  recordEvent: (note: string, freq?: number) => void
}

export const SessionRecorder = forwardRef<SessionRecorderHandle, SessionRecorderProps>(
  ({ instrument, onSaveSuccess }, ref) => {
    const [isRecording, setIsRecording] = useState(false)
    const [duration, setDuration] = useState(0)
    const [showModal, setShowModal] = useState(false)
    const [sessionName, setSessionName] = useState('')
    const [isSaving, setIsSaving] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const eventsRef = useRef<Array<{ note: string; time: number; freq?: number }>>([])
    const startTimeRef = useRef<number>(0)
    const timerRef = useRef<any>(null)

    // Expose recording trigger to parent
    useImperativeHandle(ref, () => ({
      recordEvent(note: string, freq?: number) {
        if (!isRecording) return
        const elapsed = Date.now() - startTimeRef.current
        eventsRef.current.push({ note, time: elapsed, freq })
      },
    }))

    // Handle timer
    useEffect(() => {
      if (isRecording) {
        startTimeRef.current = Date.now()
        eventsRef.current = []
        setDuration(0)
        timerRef.current = setInterval(() => {
          setDuration(Math.floor((Date.now() - startTimeRef.current) / 1000))
        }, 1000)
      } else {
        if (timerRef.current) clearInterval(timerRef.current)
      }
      return () => {
        if (timerRef.current) clearInterval(timerRef.current)
      }
    }, [isRecording])

    const startRecording = () => {
      setIsRecording(true)
      setError(null)
    }

    const stopRecording = () => {
      setIsRecording(false)
      const calculatedDurationMs = Date.now() - startTimeRef.current
      if (eventsRef.current.length === 0) {
        setError('No notes played during session. Saving cancelled.')
        return
      }
      
      const defaultName = `My ${instrument.charAt(0).toUpperCase() + instrument.slice(1)} Jam ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      setSessionName(defaultName)
      setShowModal(true)
    }

    const saveSession = async () => {
      if (!sessionName.trim()) return
      setIsSaving(true)
      setError(null)
      try {
        const calculatedDurationMs = eventsRef.current.length > 0 
          ? eventsRef.current[eventsRef.current.length - 1].time + 500 
          : 0

        await api.createSession({
          name: sessionName,
          instrument,
          duration_ms: calculatedDurationMs,
          events: eventsRef.current,
        })
        setShowModal(false)
        if (onSaveSuccess) onSaveSuccess()
      } catch (err: any) {
        setError(err.message || 'Failed to save recording')
      } finally {
        setIsSaving(false)
      }
    }

    const formatTime = (secs: number) => {
      const mins = Math.floor(secs / 60)
      const remainingSecs = secs % 60
      return `${mins.toString().padStart(2, '0')}:${remainingSecs.toString().padStart(2, '0')}`
    }

    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3">
          {!isRecording ? (
            <button
              onClick={startRecording}
              className="bm-glass hover:bg-red-500/10 border-red-500/30 text-red-400 font-semibold px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition-all duration-200"
            >
              <span className="h-3 w-3 rounded-full bg-red-500" />
              🔴 Record Jam
            </button>
          ) : (
            <button
              onClick={stopRecording}
              className="bg-red-500 hover:bg-red-600 text-white font-semibold px-4 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition-all duration-200 animate-pulse"
            >
              <span className="h-3 w-3 rounded-full bg-white animate-ping" />
              ⏹️ Stop ({formatTime(duration)})
            </button>
          )}

          {error && <span className="text-xs text-rose-500 font-semibold">{error}</span>}
        </div>

        {/* Modal Dialog */}
        {showModal && createPortal(
          <div className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/70 backdrop-blur-sm p-4 pt-24 md:pt-32" style={{ zIndex: 99999 }}>
            <div className="bm-card p-6 w-full max-w-md border border-[var(--bm-border)] shadow-2xl relative rise-in">
              <h3 className="text-lg font-bold mb-1">Save Recording</h3>
              <p className="text-xs text-[var(--bm-text-muted)] mb-4">Give your recording a name to save it to history.</p>
              
              <input
                type="text"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                className="w-full bg-black/30 border border-[var(--bm-border)] rounded-xl px-4 py-2.5 text-sm text-[var(--bm-text)] focus:border-[var(--bm-primary)] outline-none transition-all mb-4"
                placeholder="Session Name"
                disabled={isSaving}
              />

              <div className="flex justify-end gap-3">
                <button
                  onClick={() => setShowModal(false)}
                  className="bm-glass px-4 py-2 text-xs font-semibold rounded-xl"
                  disabled={isSaving}
                >
                  Cancel
                </button>
                <button
                  onClick={saveSession}
                  className="bm-btn-primary px-5 py-2 text-xs font-semibold rounded-xl flex items-center gap-1.5"
                  disabled={isSaving || !sessionName.trim()}
                >
                  {isSaving ? 'Saving...' : '💾 Save Recording'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>
    )
  }
)

SessionRecorder.displayName = 'SessionRecorder'
export default SessionRecorder

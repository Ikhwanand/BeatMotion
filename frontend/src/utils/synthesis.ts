export const CHORDS: Record<string, number[]> = {
  C: [261.63, 329.63, 392.0],
  D: [293.66, 369.99, 440.0],
  E: [329.63, 415.3, 493.88],
  F: [349.23, 440.0, 523.25],
  G: [392.0, 493.88, 587.33],
  A: [440.0, 554.37, 659.25],
  Am: [440.0, 523.25, 659.25],
  Em: [329.63, 392.0, 493.88],
}

const PAD_SOUNDS = [
  { type: 'sine' as OscillatorType, freq: 261, duration: 0.3 },
  { type: 'square' as OscillatorType, freq: 330, duration: 0.2 },
  { type: 'triangle' as OscillatorType, freq: 392, duration: 0.4 },
  { type: 'sawtooth' as OscillatorType, freq: 440, duration: 0.25 },
  { type: 'sine' as OscillatorType, freq: 523, duration: 0.3 },
  { type: 'square' as OscillatorType, freq: 587, duration: 0.2 },
  { type: 'triangle' as OscillatorType, freq: 659, duration: 0.35 },
  { type: 'sawtooth' as OscillatorType, freq: 698, duration: 0.2 },
  { type: 'sine' as OscillatorType, freq: 150, duration: 0.4 },
  { type: 'square' as OscillatorType, freq: 200, duration: 0.15 },
  { type: 'triangle' as OscillatorType, freq: 180, duration: 0.5 },
  { type: 'sawtooth' as OscillatorType, freq: 120, duration: 0.3 },
  { type: 'sine' as OscillatorType, freq: 800, duration: 0.1 },
  { type: 'square' as OscillatorType, freq: 1000, duration: 0.08 },
  { type: 'triangle' as OscillatorType, freq: 1200, duration: 0.15 },
  { type: 'sawtooth' as OscillatorType, freq: 900, duration: 0.12 },
]

export function playInstrumentSound(
  audioCtx: AudioContext,
  instrument: string,
  note: string,
  freq?: number,
  timeOffset: number = 0
) {
  const now = audioCtx.currentTime + timeOffset

  if (instrument === 'drums') {
    if (note === 'kick') {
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
    } else if (note === 'snare') {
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
      filter.frequency.setValueAtTime(1000, now)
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
    } else if (note === 'hihat' || note === 'ride') {
      const noise = audioCtx.createBufferSource()
      const duration = note === 'ride' ? 0.4 : 0.08
      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * duration, audioCtx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
      noise.buffer = buf
      const gain = audioCtx.createGain()
      gain.gain.setValueAtTime(0.3, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      const bandpass = audioCtx.createBiquadFilter()
      bandpass.type = 'bandpass'
      bandpass.frequency.setValueAtTime(note === 'ride' ? 6000 : 10000, now)
      noise.connect(bandpass).connect(gain).connect(audioCtx.destination)
      noise.start(now)
    } else if (note === 'crash') {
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
      hp.frequency.setValueAtTime(4000, now)
      noise.connect(hp).connect(gain).connect(audioCtx.destination)
      noise.start(now)
    } else {
      // Tom
      const tFreq = note === 'tom-high' ? 240 : 140
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(tFreq, now)
      osc.frequency.exponentialRampToValueAtTime(tFreq * 0.5, now + 0.2)
      gain.gain.setValueAtTime(0.8, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(now)
      osc.stop(now + 0.3)
    }
  } else if (instrument === 'piano') {
    if (!freq) return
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
  } else if (instrument === 'guitar') {
    const chordNotes = CHORDS[note]
    if (!chordNotes) return
    chordNotes.forEach((f, idx) => {
      const strumTime = now + idx * 0.04
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, strumTime)
      gain.gain.setValueAtTime(0.25, strumTime)
      gain.gain.setValueAtTime(0.25, strumTime + 0.05)
      gain.gain.exponentialRampToValueAtTime(0.001, strumTime + 1.5)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(strumTime)
      osc.stop(strumTime + 1.5)

      const osc2 = audioCtx.createOscillator()
      const gain2 = audioCtx.createGain()
      osc2.type = 'sawtooth'
      osc2.frequency.setValueAtTime(f, strumTime)
      gain2.gain.setValueAtTime(0.05, strumTime)
      gain2.gain.exponentialRampToValueAtTime(0.001, strumTime + 0.8)
      osc2.connect(gain2).connect(audioCtx.destination)
      osc2.start(strumTime)
      osc2.stop(strumTime + 0.8)
    })
  } else if (instrument === 'theremin') {
    if (!freq) return
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    gain.gain.setValueAtTime(0.15, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25)
    osc.connect(gain).connect(audioCtx.destination)
    osc.start(now)
    osc.stop(now + 0.25)
  } else if (instrument === 'beatpad') {
    // Note is formatted as "Pad X"
    const padIndex = parseInt(note.replace('Pad ', '')) - 1
    const sound = PAD_SOUNDS[padIndex]
    if (!sound) return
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
}

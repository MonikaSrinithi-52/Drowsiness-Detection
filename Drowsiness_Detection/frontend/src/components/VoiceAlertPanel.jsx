import { useEffect, useRef, useState } from 'react'
import { Volume2, AlertOctagon, BellOff } from 'lucide-react'
import { speakText as speakScript } from '../utils/speech'

// ─── Persistent looping alarm using a single AudioContext ─────────────────────
// Schedules beep-pause-beep-pause pattern ahead of time, loops forever.
const createAlarm = (critical = false) => {
  let running = true
  let ctx
  let masterGain

  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)()
    masterGain = ctx.createGain()
    masterGain.connect(ctx.destination)
    masterGain.gain.value = 1
  } catch (e) {
    console.warn('AudioContext not supported:', e)
    return { stop: () => {} }
  }

  // Pattern: [frequency_hz, duration_sec]  — 0 freq = silence
  const pattern = critical
    ? [[880, 0.10], [0, 0.04], [880, 0.10], [0, 0.04], [880, 0.10], [0, 0.40]]  // 3-beep rapid
    : [[700, 0.18], [0, 0.07], [700, 0.18], [0, 0.55]]                            // 2-beep calm

  const patternDur = pattern.reduce((s, [, d]) => s + d, 0)
  const volume = critical ? 0.80 : 0.60

  // Schedule one full pattern starting at `startTime`
  const schedulePattern = (startTime) => {
    let t = startTime
    pattern.forEach(([freq, dur]) => {
      if (freq > 0) {
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(masterGain)
        osc.type = critical ? 'sawtooth' : 'square'
        osc.frequency.setValueAtTime(freq, t)
        gain.gain.setValueAtTime(volume, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur - 0.008)
        osc.start(t)
        osc.stop(t + dur)
      }
      t += dur
    })
  }

  // Pre-schedule several repetitions ahead (lookahead scheduling)
  const LOOKAHEAD = 4.0   // seconds ahead to schedule
  const SCHEDULE_INTERVAL = 1000 // ms between scheduling passes

  let scheduledUntil = ctx.currentTime

  const tick = () => {
    if (!running) return

    // Schedule any patterns needed to fill the lookahead window
    while (scheduledUntil < ctx.currentTime + LOOKAHEAD) {
      schedulePattern(scheduledUntil)
      scheduledUntil += patternDur
    }
  }

  // Start immediately
  tick()
  const intervalId = setInterval(tick, SCHEDULE_INTERVAL)

  return {
    stop: () => {
      running = false
      clearInterval(intervalId)
      if (masterGain && ctx.state !== 'closed') {
        masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.01) // instantly mute
      }
      setTimeout(() => {
        try { ctx.close() } catch (_) {}
      }, 50)
    }
  }
}

// ─── Speech ───────────────────────────────────────────────────────────────────
// Using imported speakScript directly

// ─── Component ────────────────────────────────────────────────────────────────
const VoiceAlertPanel = ({ fatigue, nearest, onWakeUp }) => {
  const [isMuted, setIsMuted] = useState(false)
  const isMutedRef = useRef(false)
  const alarmRef = useRef(null)          // { stop } handle
  const voiceTimerRef = useRef(null)
  const wasAlertingRef = useRef(false)
  const isCriticalRef = useRef(false)

  useEffect(() => { isMutedRef.current = isMuted }, [isMuted])

  const isDrowsy = (fatigue ?? 0) > 70
  const isCritical = (fatigue ?? 0) > 85
  isCriticalRef.current = isCritical

  const getVoiceText = () => {
    return isCriticalRef.current
      ? "Warning. Critical fatigue detected. Please stop the vehicle safely as soon as possible."
      : "Attention driver. Signs of fatigue detected."
  }

  const startAlarm = () => {
    if (alarmRef.current) return  // already running
    if (!isMutedRef.current) {
      alarmRef.current = createAlarm(isCriticalRef.current)
    }
  }

  const stopAlarm = () => {
    alarmRef.current?.stop()
    alarmRef.current = null
  }

  const startVoiceLoop = () => {
    if (voiceTimerRef.current) return
    // Speak immediately (slight delay so beep is heard first)
    setTimeout(() => {
      if (!isMutedRef.current) speakScript(getVoiceText(), isCriticalRef.current ? 1.05 : 0.87, isCriticalRef.current ? 1.2 : 1.0)
    }, 800)
    // Repeat every 12 seconds
    voiceTimerRef.current = setInterval(() => {
      if (!isMutedRef.current) speakScript(getVoiceText(), isCriticalRef.current ? 1.05 : 0.87, isCriticalRef.current ? 1.2 : 1.0)
    }, 12000)
  }

  const stopVoiceLoop = () => {
    clearInterval(voiceTimerRef.current)
    voiceTimerRef.current = null
    window.speechSynthesis?.cancel()
  }

  // ── Main effect: react to drowsy state ──
  useEffect(() => {
    if (isDrowsy) {
      if (!wasAlertingRef.current) {
        wasAlertingRef.current = true
        startAlarm()
        startVoiceLoop()
      }
    } else {
      if (wasAlertingRef.current) {
        wasAlertingRef.current = false
        stopAlarm()
        stopVoiceLoop()
        onWakeUp?.()
      }
    }
  }, [isDrowsy])

  // ── Mute toggle ──
  useEffect(() => {
    if (!wasAlertingRef.current) return
    if (isMuted) {
      stopAlarm()
      window.speechSynthesis?.cancel()
    } else {
      startAlarm()
    }
  }, [isMuted])

  // ── Cleanup on unmount ──
  useEffect(() => () => {
    stopAlarm()
    stopVoiceLoop()
  }, [])

  if (!isDrowsy) return null

  return (
    <div className={`p-4 border rounded-xl flex items-center gap-4 shadow-md ${
      isCritical
        ? 'border-red-400 bg-red-50'
        : 'border-brand-danger bg-red-50'
    }`}>

      <div className={`p-3 rounded-full flex-shrink-0 animate-bounce ${isCritical ? 'bg-red-500' : 'bg-brand-danger'}`}>
        <Volume2 className="w-6 h-6 text-gray-900" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <AlertOctagon className={`w-4 h-4 flex-shrink-0 ${isCritical ? 'text-red-400' : 'text-brand-danger'}`} />
          <h3 className={`font-bold text-sm uppercase tracking-wider truncate ${isCritical ? 'text-red-400' : 'text-brand-danger'}`}>
            {isCritical ? 'CRITICAL — PULL OVER NOW' : 'Drowsiness Detected'}
          </h3>
        </div>
        <p className="text-gray-900 font-medium text-sm leading-snug">
          {isCritical
            ? 'Please stop the vehicle safely as soon as possible.'
            : `Attention driver. Signs of fatigue detected.`}
        </p>
        <p className={`text-[11px] mt-1.5 font-medium ${isMuted ? 'text-slate-400' : 'text-slate-600'}`}>
          {isMuted
            ? 'Alarm muted — tap to unmute'
            : 'Beeping until you wake up · Voice every 12s'}
        </p>
      </div>

      <button
        onClick={() => setIsMuted(m => !m)}
        className={`p-2.5 rounded-lg flex-shrink-0 transition-all border ${
          isMuted
            ? 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
            : 'bg-brand-danger/10 text-brand-danger border-brand-danger/30 hover:bg-brand-danger/20'
        }`}
        title={isMuted ? 'Unmute alarm' : 'Mute alarm'}
      >
        <BellOff className="w-4 h-4" />
      </button>
    </div>
  )
}

export default VoiceAlertPanel

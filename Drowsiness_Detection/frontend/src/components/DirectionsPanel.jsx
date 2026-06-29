import { useEffect, useRef, useState } from 'react'
import {
  Navigation, ArrowUp, ArrowLeft, ArrowRight, RotateCcw,
  Coffee, ChevronRight, MapPin, Volume2, CheckCheck
} from 'lucide-react'
import { speakText } from '../utils/speech'

// ─── Direction generation ────────────────────────────────────────────────────
const generateDirections = (nearest, userLat, userLng) => {
  if (!nearest) return []

  const dLat = nearest.lat - userLat
  const dLng = nearest.lng - userLng
  const totalDistM = Math.round(
    Math.sqrt(
      Math.pow(dLat * 111000, 2) +
      Math.pow(dLng * 111000 * Math.cos(userLat * Math.PI / 180), 2)
    )
  )

  const s1 = Math.round(totalDistM * 0.35)
  const s2 = Math.round(totalDistM * 0.30)
  const s3 = Math.round(totalDistM * 0.35)
  const steps = []

  if (Math.abs(dLat) >= Math.abs(dLng)) {
    steps.push({ icon: 'straight', label: '↑ Go Straight',   text: `Go straight for ${s1}m`,              dist: s1 })
    steps.push({ icon: dLng >= 0 ? 'right' : 'left',
                 label: dLng >= 0 ? '→ Turn Right' : '← Turn Left',
                 text: `Turn ${dLng >= 0 ? 'right' : 'left'} at the junction`,                             dist: 0 })
    steps.push({ icon: 'straight', label: '↑ Go Straight',   text: `Continue straight for ${s2}m`,        dist: s2 })
    steps.push({ icon: dLat >= 0 ? 'right' : 'left',
                 label: dLat >= 0 ? '↗ Slight Right' : '↖ Slight Left',
                 text: `Slight ${dLat >= 0 ? 'right' : 'left'} near the signal`,                           dist: 0 })
    steps.push({ icon: 'straight', label: '↑ Go Straight',   text: `Drive ${s3}m ahead`,                  dist: s3 })
    steps.push({ icon: 'arrive',   label: '☕ Arrived',       text: `Arrive at ${nearest.name} on your left`, dist: 0 })
  } else {
    steps.push({ icon: dLng >= 0 ? 'right' : 'left',
                 label: dLng >= 0 ? '→ Turn Right' : '← Turn Left',
                 text: `Turn ${dLng >= 0 ? 'right' : 'left'} from current road`,                          dist: 0 })
    steps.push({ icon: 'straight', label: '↑ Go Straight',   text: `Go straight for ${s1}m`,              dist: s1 })
    steps.push({ icon: dLat >= 0 ? 'right' : 'left',
                 label: dLat >= 0 ? '→ Turn Right' : '← Turn Left',
                 text: `Turn ${dLat >= 0 ? 'right' : 'left'} at the crossroads`,                          dist: 0 })
    steps.push({ icon: 'straight', label: '↑ Go Straight',   text: `Continue for ${s2 + s3}m`,            dist: s2 + s3 })
    steps.push({ icon: 'arrive',   label: '☕ Arrived',       text: `Arrive at ${nearest.name}`,           dist: 0 })
  }

  return steps
}

// ─── Icons ───────────────────────────────────────────────────────────────────
const StepIcon = ({ icon, active }) => {
  const cls = `w-5 h-5 ${active ? 'text-gray-900' : 'text-brand-primary'}`
  switch (icon) {
    case 'straight': return <ArrowUp className={cls} />
    case 'left':     return <ArrowLeft className={`w-5 h-5 ${active ? 'text-gray-900' : 'text-yellow-400'}`} />
    case 'right':    return <ArrowRight className={`w-5 h-5 ${active ? 'text-gray-900' : 'text-yellow-400'}`} />
    case 'uturn':    return <RotateCcw className={cls} />
    case 'arrive':   return <Coffee className={`w-5 h-5 ${active ? 'text-gray-900' : 'text-emerald-400'}`} />
    default:         return <ArrowUp className={cls} />
  }
}

// ─── Component ───────────────────────────────────────────────────────────────
const DirectionsPanel = ({ nearest, userLat, userLng }) => {
  const [currentStep, setCurrentStep] = useState(0)
  const [steps, setSteps] = useState([])
  const [completedSteps, setCompletedSteps] = useState(new Set())
  const stepSpokenRef = useRef(-1)
  const intervalRef = useRef(null)

  // Build steps
  useEffect(() => {
    if (nearest && userLat && userLng) {
      const dirs = generateDirections(nearest, userLat, userLng)
      setSteps(dirs)
      setCurrentStep(0)
      setCompletedSteps(new Set())
      stepSpokenRef.current = -1
    }
  }, [nearest?.id, userLat, userLng])

  // Speak first step when steps load (WakeUpDialog already said the intro)
  useEffect(() => {
    if (steps.length > 0 && stepSpokenRef.current === -1) {
      stepSpokenRef.current = 0
      // Small delay so speech from WakeUpDialog fully finishes
      setTimeout(() => speakText(`Navigation started. ${steps[0].text}`), 1500)
    }
  }, [steps])

  // Auto-advance step every 10 seconds (simulation)
  useEffect(() => {
    if (steps.length === 0) return
    clearInterval(intervalRef.current)
    intervalRef.current = setInterval(() => {
      setCurrentStep(prev => {
        if (prev >= steps.length - 1) return prev
        const next = prev + 1
        setCompletedSteps(c => new Set([...c, prev]))
        if (stepSpokenRef.current !== next) {
          stepSpokenRef.current = next
          speakText(steps[next].text)
        }
        return next
      })
    }, 10000)
    return () => clearInterval(intervalRef.current)
  }, [steps])

  const handleStepClick = (idx) => {
    setCurrentStep(idx)
    speakText(steps[idx].text)
  }

  const markDone = (idx) => {
    setCompletedSteps(c => new Set([...c, idx]))
    if (idx < steps.length - 1) {
      const next = idx + 1
      setCurrentStep(next)
      speakText(steps[next].text)
    }
  }

  const totalDistM = steps.reduce((s, x) => s + (x.dist || 0), 0)
  const etaMin = Math.max(1, Math.round(totalDistM / 400))
  const progress = steps.length > 1 ? (currentStep / (steps.length - 1)) * 100 : 0

  if (!nearest || steps.length === 0) return null

  return (
    <div className="glass rounded-2xl shadow-2xl border border-brand-primary/40 overflow-hidden animate-fadeIn">

      {/* ── Header ── */}
      <div className="bg-gradient-to-r from-brand-primary/20 to-brand-accent/20 p-4 border-b border-dark-border/50">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="bg-brand-primary p-2 rounded-xl shadow-[0_0_10px_rgba(59,130,246,0.5)]">
              <Navigation className="w-5 h-5 text-gray-900" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-sm">Turn-by-Turn Navigation</h3>
              <p className="text-xs text-gray-600 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400" /> {nearest.name}
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-brand-primary font-bold text-sm">{totalDistM}m</div>
            <div className="text-gray-600 text-xs">~{etaMin} min ETA</div>
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-1.5 bg-dark-bg/60 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-primary to-emerald-400 rounded-full transition-all duration-700"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="text-[10px] text-gray-500 mt-1 flex justify-between">
          <span>Step {currentStep + 1} of {steps.length}</span>
          <span>{Math.round(progress)}% complete</span>
        </div>
      </div>

      {/* ── Current Step Hero ── */}
      {steps[currentStep] && (
        <div className="bg-gradient-to-br from-brand-primary/12 to-transparent p-4 border-b border-dark-border/30">
          <div className="flex items-center gap-3">
            <div className="bg-brand-primary p-3 rounded-2xl shadow-[0_0_15px_rgba(59,130,246,0.4)] flex-shrink-0 animate-pulse">
              <StepIcon icon={steps[currentStep].icon} active />
            </div>
            <div className="flex-1">
              {/* Big readable text label */}
              <p className="text-brand-primary font-black text-lg leading-tight tracking-tight">
                {steps[currentStep].label}
              </p>
              <p className="text-gray-700 text-sm mt-0.5">{steps[currentStep].text}</p>
              {steps[currentStep].dist > 0 && (
                <span className="text-brand-primary/70 text-xs font-semibold">{steps[currentStep].dist} metres</span>
              )}
            </div>
            <div className="flex flex-col gap-2 flex-shrink-0">
              <button
                onClick={() => speakText(steps[currentStep].text)}
                className="p-2 rounded-lg bg-brand-primary/20 hover:bg-brand-primary/40 transition-colors"
                title="Repeat instruction"
              >
                <Volume2 className="w-4 h-4 text-brand-primary" />
              </button>
              {currentStep < steps.length - 1 && (
                <button
                  onClick={() => markDone(currentStep)}
                  className="p-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/40 transition-colors"
                  title="Mark done, next step"
                >
                  <CheckCheck className="w-4 h-4 text-emerald-400" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Text Direction Summary ── */}
      <div className="px-4 py-3 border-b border-dark-border/30 bg-dark-bg/30">
        <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-2 font-bold">Quick Route Summary</p>
        <div className="flex flex-wrap gap-2">
          {steps.map((step, idx) => (
            <span
              key={idx}
              className={`text-xs px-2.5 py-1 rounded-full font-semibold border transition-all cursor-pointer ${
                completedSteps.has(idx)
                  ? 'bg-dark-card/40 border-dark-border/30 text-gray-600 line-through'
                  : idx === currentStep
                  ? 'bg-brand-primary/25 border-brand-primary/50 text-gray-900'
                  : step.icon === 'arrive'
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                  : step.icon === 'left' || step.icon === 'right'
                  ? 'bg-yellow-500/10 border-yellow-500/30 text-yellow-400'
                  : 'bg-dark-card/60 border-dark-border/50 text-gray-600'
              }`}
              onClick={() => handleStepClick(idx)}
            >
              {step.label}
            </span>
          ))}
        </div>
      </div>

      {/* ── All Steps List ── */}
      <div className="p-3 space-y-1 max-h-48 overflow-y-auto custom-scroll">
        {steps.map((step, idx) => {
          const isDone = completedSteps.has(idx)
          const isCurrent = idx === currentStep
          return (
            <button
              key={idx}
              onClick={() => handleStepClick(idx)}
              className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition-all ${
                isCurrent
                  ? 'bg-brand-primary/20 border border-brand-primary/40'
                  : isDone
                  ? 'opacity-35'
                  : 'hover:bg-dark-card/60'
              }`}
            >
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                isCurrent ? 'bg-brand-primary' : isDone ? 'bg-emerald-700/40' : 'bg-dark-card/80'
              }`}>
                {isDone
                  ? <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
                  : <StepIcon icon={step.icon} active={isCurrent} />
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-xs font-bold mb-0.5 ${
                  isCurrent ? 'text-brand-primary' :
                  isDone ? 'text-gray-600' :
                  step.icon === 'arrive' ? 'text-emerald-400' : 'text-gray-600'
                }`}>
                  {step.label}
                </p>
                <p className={`text-sm truncate ${isCurrent ? 'text-gray-900 font-semibold' : isDone ? 'text-gray-600' : 'text-gray-600'}`}>
                  {step.text}
                </p>
              </div>
              {step.dist > 0 && (
                <span className="text-[11px] text-gray-500 flex-shrink-0">{step.dist}m</span>
              )}
              {isCurrent && <ChevronRight className="w-4 h-4 text-brand-primary flex-shrink-0" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}

export default DirectionsPanel

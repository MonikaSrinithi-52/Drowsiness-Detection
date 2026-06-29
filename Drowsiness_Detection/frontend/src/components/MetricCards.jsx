import { Eye, Zap, Activity, AlertTriangle, User, Brain, Wind } from 'lucide-react'

const StatCard = ({ title, value, icon: Icon, accent, isCritical }) => (
  <div className={`card-inset p-4 flex flex-col gap-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-brand-primary/10 ${isCritical ? 'ring-1 ring-brand-danger/40 glow-danger' : ''}`}>
    <div className="flex items-center justify-between">
      <p className="text-[11px] text-slate-500 font-semibold uppercase tracking-widest">{title}</p>
      <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${accent}/20 shadow-[0_0_15px_rgba(var(--color-${accent.replace('bg-', '')}),0.4)]`}>
        <Icon className={`w-4 h-4 ${accent.replace('bg-', 'text-')} filter drop-shadow-[0_0_8px_currentColor]`} />
      </div>
    </div>
    <p className={`text-2xl font-bold metric-value leading-none transition-colors duration-300 ${isCritical ? 'text-brand-danger drop-shadow-[0_0_8px_rgba(244,63,94,0.5)]' : 'text-slate-100'}`}>
      {value}
    </p>
    {isCritical && (
      <div className="flex items-center gap-1.5">
        <span className="w-1.5 h-1.5 rounded-full bg-brand-danger animate-pulse" />
        <span className="text-[10px] text-brand-danger font-semibold uppercase tracking-wide">Alert</span>
      </div>
    )}
  </div>
)

const MetricCards = ({ data }) => {
  if (!data) return (
    <div className="flex items-center justify-center h-24 text-slate-500 text-sm animate-pulse">
      Awaiting sensor data…
    </div>
  )

  const isCritical = data.status === 'Critical'
  const isDrowsy   = data.status === 'Drowsy'
  const statusGradient = isCritical
    ? 'from-brand-danger/20 to-brand-danger/5 border-brand-danger/30'
    : isDrowsy
    ? 'from-brand-warning/20 to-brand-warning/5 border-brand-warning/30'
    : 'from-brand-accent/15 to-brand-accent/5 border-brand-accent/20'
  const statusText = isCritical ? 'text-brand-danger' : isDrowsy ? 'text-brand-warning' : 'text-brand-accent'

  const fatigueColor = data.fatigue_score > 70 ? '#f43f5e' : data.fatigue_score > 40 ? '#f59e0b' : '#10b981'

  return (
    <div className="flex flex-col gap-4">

      {/* Status banner */}
      <div className={`rounded-2xl bg-gradient-to-r ${statusGradient} border p-4 flex items-center justify-between`}>
        <div className="flex items-center gap-3">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br ${
            isCritical ? 'from-brand-danger to-rose-600' : isDrowsy ? 'from-brand-warning to-orange-500' : 'from-brand-accent to-emerald-400'
          } shadow-lg`}>
            <User className="w-6 h-6 text-white" />
          </div>
          <div>
            <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest">Driver Status</p>
            <p className={`text-3xl font-bold font-display leading-tight ${statusText}`}>{data.status}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-widest mb-1">Fatigue Index</p>
          <p className={`text-4xl font-bold font-display leading-none ${statusText}`}>{data.fatigue_score}<span className="text-xl">%</span></p>
        </div>
      </div>

      {/* Fatigue progress bar */}
      <div className="card-inset p-4 transition-all duration-300 hover:shadow-lg hover:shadow-brand-primary/5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Brain className="w-4 h-4 text-brand-primary filter drop-shadow-[0_0_5px_rgba(99,102,241,0.5)]" />
            <span className="text-xs text-slate-400 font-semibold uppercase tracking-widest">AI Fatigue Score</span>
          </div>
          <span className="text-sm font-bold metric-value transition-colors duration-500" style={{ color: fatigueColor, textShadow: `0 0 10px ${fatigueColor}88` }}>{data.fatigue_score}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-navy-950/80 overflow-hidden shadow-inner border border-white/5">
          <div
            className="h-full rounded-full transition-all duration-700 ease-out relative overflow-hidden"
            style={{
              width: `${Math.min(100, Math.max(0, data.fatigue_score))}%`,
              background: `linear-gradient(90deg, ${fatigueColor}66, ${fatigueColor})`,
              boxShadow: `0 0 15px ${fatigueColor}88`
            }}
          >
            <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.3),transparent)] w-full h-full -translate-x-full animate-shine-bar" />
          </div>
        </div>
        <div className="flex justify-between mt-1.5">
          <span className="text-[10px] text-slate-600">Alert</span>
          <span className="text-[10px] text-slate-600">Normal</span>
        </div>
      </div>

      {/* Stat grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard title="Eye Aspect" value={data.ear.toFixed(3)} icon={Eye}     accent="bg-brand-blue"    isCritical={data.ear < 0.20} />
        <StatCard title="Mouth Aspect" value={data.mar.toFixed(3)} icon={Wind}  accent="bg-brand-purple"  isCritical={data.mar > 0.60} />
        <StatCard title="PERCLOS"   value={`${data.perclos || 0}%`} icon={Activity} accent="bg-brand-primary" isCritical={parseFloat(data.perclos) > 15} />
        <StatCard title="Blink Count" value={data.blink_count} icon={Zap}      accent="bg-brand-cyan"    />
        <StatCard title="Yawn Count" value={data.yawn_count}  icon={AlertTriangle} accent="bg-brand-warning" isCritical={data.yawn_count > 3} />
        <StatCard title="Head Drops" value={data.head_drops || 0} icon={AlertTriangle} accent="bg-brand-danger" isCritical={(data.head_drops || 0) > 0} />
      </div>
    </div>
  )
}

export default MetricCards

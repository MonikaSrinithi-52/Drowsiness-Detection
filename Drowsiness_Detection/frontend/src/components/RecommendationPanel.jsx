import { Coffee, MapPin, Clock, Navigation } from 'lucide-react'

const RecommendationPanel = ({ nearest }) => {
  const name = nearest?.name || 'Highway Tea Stall'
  const type = nearest?.type || 'Tea Shop'

  const distM = nearest?.distance
    ? Math.round(nearest.distance * 111000)
    : 800

  const etaMin = Math.max(1, Math.round(distM / 400))

  return (
    <div className="glass rounded-2xl p-5 border border-brand-warning/40 bg-amber-50">
      <div className="flex items-center gap-3 mb-4">
        <div className="bg-brand-warning p-2 rounded-lg">
          <Coffee className="w-5 h-5 text-white" />
        </div>
        <h2 className="text-base font-bold text-slate-800">AI Recommendation</h2>
      </div>

      <p className="text-slate-600 text-sm mb-4 leading-relaxed">
        High fatigue detected. We recommend stopping for a <span className="text-amber-600 font-semibold">{type === 'Rest Area' ? 'rest break' : 'tea break'}</span> to refresh.
      </p>

      <div className="bg-white rounded-xl p-4 border border-amber-100 shadow-sm">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2 text-brand-primary">
            <MapPin className="w-4 h-4" />
            <span className="font-semibold text-sm text-slate-700">{name}</span>
          </div>
          <span className="bg-brand-primary/10 text-brand-primary text-xs font-bold px-2 py-1 rounded-md">
            {distM < 1000 ? `${distM}m` : `${(distM / 1000).toFixed(1)}km`}
          </span>
        </div>

        <div className="flex justify-between items-center text-sm text-slate-500">
          <div className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            <span>ETA: ~{etaMin} min</span>
          </div>
          <span className="text-xs text-amber-600 font-medium">{type}</span>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Navigation className="w-3 h-3 text-brand-accent" />
            <span className="text-brand-accent font-medium">Route shown on map</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default RecommendationPanel

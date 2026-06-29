import { AlertTriangle } from 'lucide-react'

const AlertHistory = ({ history }) => {
  if (!history || history.length === 0) {
    return <div className="text-slate-400 text-sm text-center py-6 font-medium">No alerts recorded yet.</div>
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-surface-border">
      <table className="w-full text-sm text-left text-slate-600">
        <thead className="text-xs text-slate-500 uppercase bg-slate-50 border-b border-surface-border">
          <tr>
            <th scope="col" className="px-4 py-3">Time</th>
            <th scope="col" className="px-4 py-3">EAR</th>
            <th scope="col" className="px-4 py-3">MAR</th>
            <th scope="col" className="px-4 py-3">Score</th>
            <th scope="col" className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-surface-border">
          {history.map((alert, index) => (
            <tr key={alert._id || index} className="hover:bg-slate-50 transition-colors">
              <td className="px-4 py-3 font-semibold text-slate-700">
                {new Date(alert.timestamp).toLocaleTimeString()}
              </td>
              <td className="px-4 py-3 text-slate-500">{alert.ear.toFixed(2)}</td>
              <td className="px-4 py-3 text-slate-500">{alert.mar.toFixed(2)}</td>
              <td className="px-4 py-3">
                <span className={`px-2 py-1 rounded-md text-xs font-bold ${alert.fatigue_score > 85 ? 'bg-red-100 text-brand-danger' : 'bg-amber-100 text-brand-warning'}`}>
                  {alert.fatigue_score}%
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className={`w-3.5 h-3.5 ${alert.status === 'Critical' ? 'text-brand-danger' : 'text-brand-warning'}`} />
                  <span className={`text-xs font-bold ${alert.status === 'Critical' ? 'text-brand-danger' : 'text-brand-warning'}`}>
                    {alert.status}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default AlertHistory

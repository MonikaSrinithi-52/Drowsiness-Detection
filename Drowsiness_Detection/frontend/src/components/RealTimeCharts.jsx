import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'react-chartjs-2'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const RealTimeCharts = ({ dataHistory }) => {
  if (!dataHistory || dataHistory.length === 0) {
    return <div className="h-64 flex items-center justify-center text-slate-400 font-medium">Waiting for data…</div>
  }

  // Use the timestamp or just an index if we want it simple
  const labels = dataHistory.map((_, i) => i)

  const earData = dataHistory.map(d => d.ear)
  const marData = dataHistory.map(d => d.mar)
  const fatigueData = dataHistory.map(d => d.fatigue_score)

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 0
    },
    scales: {
      x: {
        display: false,
      },
      y: {
        grid: {
          color: '#e2e8f0'  // Light gray grid lines
        },
        ticks: {
          color: '#64748b'  // Dark slate tick labels
        }
      }
    },
    plugins: {
      legend: {
        labels: {
          color: '#334155'  // Dark text for legend
        }
      }
    }
  }

  const chartData = {
    labels,
    datasets: [
      {
        label: 'EAR',
        data: earData,
        borderColor: '#3b82f6',
        backgroundColor: 'rgba(59, 130, 246, 0.1)',
        borderWidth: 2,
        pointRadius: 0,
        fill: true,
        tension: 0,
        yAxisID: 'y'
      },
      {
        label: 'MAR',
        data: marData,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 2,
        pointRadius: 0,
        fill: true,
        tension: 0,
        yAxisID: 'y'
      },
      {
        label: 'Fatigue Score',
        data: fatigueData,
        borderColor: '#ef4444',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0,
        yAxisID: 'y1'
      }
    ]
  }

  const options = {
    ...commonOptions,
    scales: {
      ...commonOptions.scales,
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        min: 0,
        max: 1,
        grid: { color: '#e2e8f0' },
        ticks: { color: '#64748b' }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        min: 0,
        max: 100,
        grid: { drawOnChartArea: false },
        ticks: { color: '#ef4444' }
      }
    }
  }

  return (
    <div className="h-[300px] w-full">
      <Line data={chartData} options={options} />
    </div>
  )
}

export default RealTimeCharts

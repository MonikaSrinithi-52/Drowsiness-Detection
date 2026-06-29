import { useState, useEffect, useCallback, useRef } from 'react'
import MetricCards from './components/MetricCards'
import RealTimeCharts from './components/RealTimeCharts'
import MapPanel from './components/MapPanel'
import RecommendationPanel from './components/RecommendationPanel'
import VoiceAlertPanel from './components/VoiceAlertPanel'
import DirectionsPanel from './components/DirectionsPanel'
import WakeUpDialog from './components/WakeUpDialog'
import AlertHistory from './components/AlertHistory'
import WebcamPanel from './components/WebcamPanel'
import { Activity, Shield, Wifi, WifiOff } from 'lucide-react'
import { speakText, preloadVoice } from './utils/speech'
import { connectSerial, disconnectSerial, sendSerialData, isSerialSupported } from './utils/serial'

function App() {
  const [currentData, setCurrentData] = useState(null)
  const [chartDataHistory, setChartDataHistory] = useState([])
  const [historyData, setHistoryData] = useState([])
  const [location, setLocation] = useState({ lat: 11.0168, lng: 76.9558 })
  const [useWebcam, setUseWebcam] = useState(false)
  const [nearestAmenity, setNearestAmenity] = useState(null)
  const [hardwareConnected, setHardwareConnected] = useState(false)

  const [showWakeUpDialog, setShowWakeUpDialog] = useState(false)
  const [userConfirmedBreak, setUserConfirmedBreak] = useState(false)
  const [showDeclinedWarning, setShowDeclinedWarning] = useState(false)
  const [showStage3Warning, setShowStage3Warning] = useState(false)

  const dialogCooldownRef = useRef(false)

  useEffect(() => { preloadVoice() }, [])

  useEffect(() => {
    // Only use browser location if hardware is NOT connected.
    // If hardware is connected, we rely on the GSM module.
    if ('geolocation' in navigator && !hardwareConnected) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.error('Initial location error:', err),
        { enableHighAccuracy: false, timeout: 10000 }
      )

      const watchId = navigator.geolocation.watchPosition(
        (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        (err) => console.error('Location watch error:', err),
        { enableHighAccuracy: false, maximumAge: 30000, timeout: 10000 }
      )
      return () => navigator.geolocation.clearWatch(watchId)
    }
  }, [hardwareConnected])

  const handleSerialData = useCallback((data) => {
    // Parse location data from ESP32. Format expected: "LOC:latitude,longitude"
    if (data.startsWith("LOC:")) {
      const parts = data.substring(4).split(',');
      if (parts.length === 2) {
        const lat = parseFloat(parts[0]);
        const lng = parseFloat(parts[1]);
        if (!isNaN(lat) && !isNaN(lng)) {
          setLocation({ lat, lng });
        }
      }
    }
  }, []);

  const handleWebcamData = useCallback((mlData) => {
    setCurrentData(prev => {
      const merged = { ...mlData, latitude: location.lat, longitude: location.lng }
      setChartDataHistory(history => {
        if (Math.random() < 0.05) {
          const next = [...history, merged]
          return next.length > 60 ? next.slice(next.length - 60) : next
        }
        return history
      })
      if (merged.status === 'Critical' && (!prev || prev.status !== 'Critical')) {
        setHistoryData(h => {
          const entry = { ...merged, timestamp: new Date().toISOString(), _id: Date.now().toString() }
          return [entry, ...h].slice(0, 10)
        })
      }
      return merged
    })
  }, [location])

  const handleWakeUp = useCallback(() => {
    if (dialogCooldownRef.current) return
    setShowWakeUpDialog(true)
    setUserConfirmedBreak(false)
    setShowDeclinedWarning(false)
  }, [])

  const handleConfirm = () => setUserConfirmedBreak(true)
  const handleDecline = () => {
    setShowDeclinedWarning(true)
    setTimeout(() => setShowDeclinedWarning(false), 12000)
  }
  const handleDismiss = () => {
    setShowWakeUpDialog(false)
    dialogCooldownRef.current = true
    setTimeout(() => { dialogCooldownRef.current = false }, 30000)
  }

  const isDrowsy = currentData?.fatigue_score > 70
  const showRoute = isDrowsy || userConfirmedBreak

  const wasDrowsyRef = useRef(false)
  useEffect(() => {
    if (isDrowsy) {
      wasDrowsyRef.current = true
      if (hardwareConnected) sendSerialData('D')
    } else {
      if (wasDrowsyRef.current) {
        wasDrowsyRef.current = false
        handleWakeUp()
      }
      if (hardwareConnected) sendSerialData('A')
    }
  }, [isDrowsy, handleWakeUp, hardwareConnected])

  useEffect(() => {
    let timer
    if (isDrowsy) {
      timer = setTimeout(() => {
        setShowStage3Warning(true)
        speakText("Fatigue levels remain high. For your safety, I strongly recommend stopping at a nearby rest area.", 0.9)
      }, 30000)
    } else {
      setShowStage3Warning(false)
    }
    return () => clearTimeout(timer)
  }, [isDrowsy])

  const statusConfig = {
    Critical: { label: 'Critical', color: 'text-brand-danger', dot: 'bg-brand-danger', ring: 'ring-brand-danger/40' },
    Drowsy:   { label: 'Drowsy',   color: 'text-brand-warning', dot: 'bg-brand-warning', ring: 'ring-brand-warning/40' },
    Awake:    { label: 'Awake',    color: 'text-brand-accent',  dot: 'bg-brand-accent',  ring: 'ring-brand-accent/30' },
    default:  { label: 'Standby',  color: 'text-slate-400',     dot: 'bg-slate-500',     ring: 'ring-slate-500/20' },
  }
  const statusKey = currentData?.status || 'default'
  const status = statusConfig[statusKey] || statusConfig.default

  return (
    <div className="min-h-screen text-slate-200 p-4 md:p-8 w-full font-sans max-w-7xl mx-auto relative">

      {/* ── Header ── */}
      <header className="glass sticky top-4 z-50 flex items-center justify-between px-6 py-4 mb-8 rounded-full shadow-2xl">
        <div className="flex items-center gap-4">
          {/* Logo mark */}
          <div className="relative">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-primary to-brand-cyan flex items-center justify-center shadow-lg shadow-brand-primary/30">
              <Shield className="w-5 h-5 text-white" />
            </div>
            {useWebcam && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-brand-accent rounded-full border-2 border-navy-900 animate-pulse" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold font-display gradient-text tracking-tight">
              AlertX
            </h1>
            <p className="text-[11px] text-slate-400 uppercase tracking-widest font-semibold mt-0.5">
              Real-time Drowsiness Detection
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Status badge */}
          {currentData && (
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full glass text-xs font-bold uppercase tracking-wider ring-1 ${status.ring}`}>
              <span className={`w-2 h-2 rounded-full ${status.dot} ${isDrowsy ? 'animate-pulse' : ''}`} />
              <span className={status.color}>{status.label}</span>
            </div>
          )}

          {/* Connect Hardware Button */}
          {isSerialSupported() && (
            <button
              onClick={async () => {
                if (hardwareConnected) {
                  await disconnectSerial();
                  setHardwareConnected(false);
                } else {
                  const success = await connectSerial(handleSerialData);
                  if (success) setHardwareConnected(true);
                }
              }}
              className={`relative px-4 py-2 rounded-full font-bold text-xs transition-all duration-300 shadow-lg ${
                hardwareConnected
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-navy-800 text-slate-300 border border-slate-600 hover:border-slate-400 hover:bg-navy-700'
              }`}
            >
              {hardwareConnected ? 'Hardware Connected' : 'Connect Hardware'}
            </button>
          )}

          {/* Start/Stop Button */}
          <button
            onClick={() => setUseWebcam(v => !v)}
            className={`relative px-6 py-2.5 rounded-full font-bold text-sm transition-all duration-300 overflow-hidden shadow-lg liquid-btn ${
              useWebcam
                ? 'bg-brand-danger/20 border border-brand-danger/40 text-brand-danger hover:bg-brand-danger/30 hover:shadow-brand-danger/20'
                : 'text-white border border-brand-primary/50 hover:border-brand-primary hover:shadow-brand-primary/30'
            }`}
            style={!useWebcam ? {
              background: 'linear-gradient(135deg, rgba(99,102,241,0.4), rgba(6,182,212,0.3))'
            } : {}}
          >
            {!useWebcam && (
              <span className="absolute inset-0 bg-gradient-to-r from-brand-primary/30 to-brand-cyan/30 opacity-0 hover:opacity-100 transition-opacity" />
            )}
            <span className="relative z-10">{useWebcam ? 'Stop Detection' : 'Start Detection'}</span>
          </button>

          {/* Live indicator */}
          <div className={`flex items-center gap-2 px-3 py-2 rounded-xl glass text-xs font-semibold ${useWebcam ? 'text-brand-accent' : 'text-slate-500'}`}>
            {useWebcam ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {useWebcam ? 'Live' : 'Offline'}
          </div>
        </div>
      </header>

      {/* ── Alert banners ── */}
      {showDeclinedWarning && (
        <div className="mb-5 animate-fadeIn glass border border-brand-warning/30 rounded-2xl p-4 flex items-center gap-3 bg-amber-500/5">
          <div className="w-8 h-8 rounded-full bg-brand-warning/20 flex items-center justify-center flex-shrink-0">
            <Activity className="w-4 h-4 text-brand-warning" />
          </div>
          <div>
            <p className="text-brand-warning font-bold text-sm">Break declined — staying vigilant</p>
            <p className="text-slate-400 text-xs mt-0.5">Alarm will re-trigger if fatigue levels rise again.</p>
          </div>
        </div>
      )}

      {showStage3Warning && (
        <div className="mb-5 animate-fadeIn glass glow-danger rounded-2xl p-4 flex items-center gap-3 pulse-animation">
          <div className="w-9 h-9 rounded-full bg-brand-danger/20 flex items-center justify-center flex-shrink-0 animate-pulse">
            <Activity className="w-5 h-5 text-brand-danger" />
          </div>
          <div>
            <p className="text-brand-danger font-bold text-sm uppercase tracking-wide">Extended High Fatigue Detected</p>
            <p className="text-slate-300 text-xs mt-0.5">Nearest rest area is 650m away. A short break is strongly recommended.</p>
          </div>
        </div>
      )}

      {/* ── Main Grid ── */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-5">

        {/* Left Column */}
        <div className="lg:col-span-5 flex flex-col gap-5">

          {/* Webcam */}
          <section className="glass overflow-hidden relative h-[300px]">
            {!useWebcam ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-900/80 z-20 gap-3">
                <div className="w-16 h-16 rounded-2xl bg-navy-700/80 border border-brand-primary/20 flex items-center justify-center">
                  <Shield className="w-7 h-7 text-brand-primary/50" />
                </div>
                <div className="text-center">
                  <p className="text-slate-300 font-semibold">Camera Offline</p>
                  <p className="text-slate-500 text-xs mt-1">Press Start Detection to begin</p>
                </div>
              </div>
            ) : (
              <WebcamPanel onDataUpdate={handleWebcamData} />
            )}
          </section>

          {/* Map */}
          <section
            className={`glass overflow-hidden flex flex-col transition-all duration-500 ${isDrowsy ? 'glow-danger' : ''}`}
            style={{ height: isDrowsy ? '370px' : '300px' }}
          >
            <div className="px-4 py-3 border-b border-white/5 flex justify-between items-center flex-shrink-0">
              <span className="text-sm font-bold text-slate-200 tracking-wide">GPS Location</span>
              <div className="flex items-center gap-2">
                {isDrowsy && (
                  <span className="text-[10px] text-brand-accent uppercase tracking-wider font-bold bg-brand-accent/10 px-2 py-0.5 rounded-full animate-pulse border border-brand-accent/20">
                    Route Active
                  </span>
                )}
                <span className="live-dot text-[10px] text-brand-accent uppercase tracking-wider font-bold">Live</span>
              </div>
            </div>
            <div className="flex-grow">
              <MapPanel
                data={currentData || { latitude: location.lat, longitude: location.lng, fatigue_score: 0 }}
                onNearestFound={setNearestAmenity}
                showRoute={showRoute}
              />
            </div>
          </section>

          {userConfirmedBreak && nearestAmenity && (
            <DirectionsPanel
              nearest={nearestAmenity}
              userLat={currentData?.latitude || location.lat}
              userLng={currentData?.longitude || location.lng}
            />
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-7 flex flex-col gap-5">

          {/* Alert strip */}
          {isDrowsy && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-fadeIn">
              <VoiceAlertPanel fatigue={currentData?.fatigue_score} nearest={nearestAmenity} />
              <RecommendationPanel nearest={nearestAmenity} />
            </div>
          )}

          {/* Wake-up dialog */}
          {showWakeUpDialog && (
            <section className="animate-fadeIn">
              <WakeUpDialog
                nearest={nearestAmenity}
                userLat={currentData?.latitude || location.lat}
                userLng={currentData?.longitude || location.lng}
                onConfirm={handleConfirm}
                onDecline={handleDecline}
                onDismiss={handleDismiss}
              />
            </section>
          )}



          {/* Biometrics */}
          <section className="glass p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest">Biometric Telemetry</h2>
              {currentData && (
                <span className="text-[10px] text-slate-500 font-mono">
                  EAR {currentData.ear?.toFixed(3)} · MAR {currentData.mar?.toFixed(3)}
                </span>
              )}
            </div>
            <MetricCards data={currentData} />
          </section>

          {/* Charts */}
          <section className="glass p-5 flex-grow">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest">Neural Trend Analysis</h2>
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Last 60 samples</span>
            </div>
            <RealTimeCharts dataHistory={chartDataHistory} />
          </section>

        </div>
      </main>
    </div>
  )
}

export default App

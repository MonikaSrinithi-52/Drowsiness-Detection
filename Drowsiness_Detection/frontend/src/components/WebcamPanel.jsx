import React, { useRef, useEffect, useState } from 'react'
import { Camera as CameraIcon, AlertCircle, Loader2 } from 'lucide-react'

// Dynamic Thresholds will be set during calibration
let EAR_THRESHOLD_VAL = 0.22
let MAR_THRESHOLD_VAL = 0.55

const distance3D = (p1, p2) => Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2) + Math.pow((p1.z || 0) - (p2.z || 0), 2))

const getEAR = (landmarks, indices) => {
  const [p1, p2, p3, p4, p5, p6] = indices.map(i => landmarks[i])
  if (!p1 || !p2 || !p3 || !p4 || !p5 || !p6) return 0.3
  return (distance3D(p2, p6) + distance3D(p3, p5)) / (2.0 * distance3D(p1, p4))
}

const getMAR = (landmarks) => {
  const left = landmarks[78], right = landmarks[308]
  const top = landmarks[13], bottom = landmarks[14]
  if (!left || !right || !top || !bottom) return 0.1
  return distance3D(top, bottom) / distance3D(left, right)
}

const getHeadPitchRatio = (landmarks) => {
  const forehead = landmarks[10]
  const nose = landmarks[1]
  const chin = landmarks[152]
  if (!forehead || !nose || !chin) return 1.0
  const upper = distance3D(forehead, nose)
  const lower = distance3D(nose, chin)
  return lower === 0 ? 1.0 : upper / lower
}

const waitForFaceMesh = (timeout = 10000) =>
  new Promise((resolve, reject) => {
    if (window.FaceMesh) return resolve(window.FaceMesh)
    const start = Date.now()
    const check = () => {
      if (window.FaceMesh) return resolve(window.FaceMesh)
      if (Date.now() - start > timeout) return reject(new Error('MediaPipe FaceMesh script did not load. Check your network or refresh.'))
      setTimeout(check, 100)
    }
    check()
  })

const WebcamPanel = ({ onDataUpdate }) => {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [status, setStatus] = useState('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [loadingLabel, setLoadingLabel] = useState('Starting Camera…')

  const blinkCountRef  = useRef(0)
  const yawnCountRef   = useRef(0)
  const isEyesClosedRef = useRef(false)
  const isYawningRef   = useRef(false)
  const fatigueScoreRef = useRef(0)

  // Accuracy Enhancements
  const earEmaRef = useRef(0.3)
  const marEmaRef = useRef(0.1)
  const perclosHistoryRef = useRef([])
  const headDropsRef = useRef(0)
  const isHeadDroppedRef = useRef(false)

  // Calibration State
  const isCalibratingRef = useRef(true)
  const calibrationFramesRef = useRef(0)
  const calibEarSumRef = useRef(0)
  const calibMarSumRef = useRef(0)

  // Duration Tracking for precise accuracy
  const consecutiveEyesClosedRef = useRef(0)
  const consecutiveYawnFramesRef = useRef(0)

  // Blink Rate Tracker: high blink rate = early fatigue signal
  const blinkTimestampsRef = useRef([]) // timestamps of each blink in last 60s
  const earStabilityBufferRef = useRef([]) // last 3 raw EAR values for jitter guard

  useEffect(() => {
    let isMounted = true
    let activeStream = null
    let faceMesh = null
    let rafId = null

    const initCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not available. This usually means you are not using HTTPS. Please access this page using HTTPS or localhost.')
      }
      return navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      })
    }

    const startDetection = async () => {
      try {
        // Step 1: Start Camera first (fails fast if permissions denied)
        activeStream = await initCamera()
        if (!isMounted) return

        if (videoRef.current) {
          videoRef.current.srcObject = activeStream
          await new Promise((resolve) => {
            videoRef.current.onloadedmetadata = () => {
              videoRef.current.play().then(resolve).catch(resolve)
            }
          })
        }
        if (!isMounted) return

        // Step 2: Initialize FaceMesh
        setLoadingLabel('Loading AI Engine…')
        const FaceMeshClass = await waitForFaceMesh()
        if (!isMounted) return

        // Use global singleton to avoid WASM re-initialization crashes
        if (!window.__faceMeshInstance) {
          window.__faceMeshInstance = new FaceMeshClass({
            locateFile: (file) => `/mediapipe/face_mesh/${file}`
          })
          window.__faceMeshInstance.setOptions({
            maxNumFaces: 1,
            refineLandmarks: true,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
          })
          await window.__faceMeshInstance.initialize()
        }
        faceMesh = window.__faceMeshInstance
        if (!isMounted) return

        faceMesh.onResults(handleResults)
        setStatus('active')

        // Step 3: Process Frames
        const processFrame = async () => {
          if (!isMounted || !videoRef.current || videoRef.current.paused || videoRef.current.ended) return
          try {
            await faceMesh.send({ image: videoRef.current })
          } catch (e) {
            console.error('FaceMesh tracking error:', e)
          }
          rafId = requestAnimationFrame(processFrame)
        }
        processFrame()

      } catch (err) {
        if (!isMounted) return
        console.error('Camera/ML Error:', err)
        let msg = err.message || err.toString()
        if (err.name === 'NotAllowedError') msg = 'Camera permission denied. Allow access in your browser settings.'
        else if (err.name === 'NotFoundError') msg = 'No webcam found on this device.'
        else if (err.name === 'NotReadableError') msg = 'Camera is busy or in use by another app.'
        
        setErrorMsg(msg)
        setStatus('error')
        if (activeStream) activeStream.getTracks().forEach(t => t.stop())
      }
    }

    const handleResults = (results) => {
      if (!isMounted || !canvasRef.current || !videoRef.current) return
      
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      ctx.save()
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      
      if (results.image) {
        ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height)
      }

      if (results.multiFaceLandmarks?.length > 0) {
        const lm = results.multiFaceLandmarks[0]
        const LEFT_EYE  = [33, 160, 158, 133, 153, 144]
        const RIGHT_EYE = [362, 385, 387, 263, 373, 380]

        let rawEar = (getEAR(lm, LEFT_EYE) + getEAR(lm, RIGHT_EYE)) / 2
        let rawMar = getMAR(lm)
        const headPitch = getHeadPitchRatio(lm)
        
        // EMA Smoothing (alpha = 0.4)
        earEmaRef.current = (0.4 * rawEar) + (0.6 * earEmaRef.current)
        marEmaRef.current = (0.4 * rawMar) + (0.6 * marEmaRef.current)
        
        const ear = earEmaRef.current
        const mar = marEmaRef.current

        // Calibration Phase (First ~10 seconds / 200 frames)
        if (isCalibratingRef.current) {
          calibEarSumRef.current += rawEar
          calibMarSumRef.current += rawMar
          calibrationFramesRef.current++

          if (calibrationFramesRef.current >= 200) {
            isCalibratingRef.current = false
            const avgEar = calibEarSumRef.current / 200
            const avgMar = calibMarSumRef.current / 200
            
            // Set personal thresholds based on baselines
            // Blink threshold is 75% of fully open eyes
            EAR_THRESHOLD_VAL = avgEar * 0.75
            // Yawn threshold is slightly larger than normal closed mouth
            MAR_THRESHOLD_VAL = avgMar + 0.40
          }

          onDataUpdate({
            ear, mar, perclos: 0, head_drops: 0,
            blink_count: 0, yawn_count: 0, fatigue_score: 0,
            status: `Calibrating (${Math.round((calibrationFramesRef.current/200)*100)}%)`
          })

          ctx.fillStyle = '#3b82f6' // Blue mesh during calibration
          ;[...LEFT_EYE, ...RIGHT_EYE, 78, 308, 13, 14].forEach(idx => {
            const pt = lm[idx]
            ctx.fillRect(pt.x * canvas.width, pt.y * canvas.height, 2, 2)
          })
          
          ctx.restore()
          return
        }

        // EAR Stability Buffer: require 3 consecutive frames below threshold to confirm a real closure
        // This eliminates single-frame jitter from triggering false blink/closure events
        earStabilityBufferRef.current.push(rawEar < EAR_THRESHOLD_VAL ? 1 : 0)
        if (earStabilityBufferRef.current.length > 3) earStabilityBufferRef.current.shift()
        const stableEyesClosed = earStabilityBufferRef.current.every(v => v === 1)

        // Eyes Logic & PERCLOS
        if (stableEyesClosed) {
          consecutiveEyesClosedRef.current++
          if (!isEyesClosedRef.current) isEyesClosedRef.current = true
          perclosHistoryRef.current.push(1)
          
          // Progressive fatigue: prolonged closure (microsleep) has heavy penalty
          if (consecutiveEyesClosedRef.current > 15) { 
             fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 1.0)
          } else {
             fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 0.1)
          }
        } else {
          if (isEyesClosedRef.current) {
             if (consecutiveEyesClosedRef.current <= 15) {
               // Valid blink — record timestamp for blink rate analysis
               blinkCountRef.current++
               blinkTimestampsRef.current.push(Date.now())
             }
             isEyesClosedRef.current = false
          }
          consecutiveEyesClosedRef.current = 0
          perclosHistoryRef.current.push(0)
          fatigueScoreRef.current = Math.max(0, fatigueScoreRef.current - 0.2)
        }

        // Blink Rate Fatigue: >20 blinks/min is a known fatigue signal
        const now = Date.now()
        blinkTimestampsRef.current = blinkTimestampsRef.current.filter(t => now - t < 60000)
        const blinkRate = blinkTimestampsRef.current.length // blinks in last 60s
        if (blinkRate > 20) {
          fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 0.05)
        }
        
        // Keep last 300 frames for PERCLOS (~10 seconds depending on framerate)
        if (perclosHistoryRef.current.length > 300) perclosHistoryRef.current.shift()
        const perclos = (perclosHistoryRef.current.reduce((a, b) => a + b, 0) / Math.max(1, perclosHistoryRef.current.length)) * 100

        // Yawn Logic — require 15 consecutive frames above MAR threshold
        if (mar > MAR_THRESHOLD_VAL) {
          consecutiveYawnFramesRef.current++
          if (consecutiveYawnFramesRef.current > 15 && !isYawningRef.current) {
             isYawningRef.current = true
             yawnCountRef.current++
             fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 5.0)
          }
        } else {
          consecutiveYawnFramesRef.current = 0
          isYawningRef.current = false
        }

        // Head Drop Logic (Nodding off)
        if (headPitch > 1.8) {
           if (!isHeadDroppedRef.current) {
             isHeadDroppedRef.current = true
             headDropsRef.current++
             fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 10) 
           }
        } else {
           isHeadDroppedRef.current = false
        }
        
        // PERCLOS boost — gentle
        if (perclos > 30) fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 0.1) 

        const score = Math.round(fatigueScoreRef.current)
        const driverStatus = score > 75 ? 'Critical' : score > 40 ? 'Drowsy' : 'Awake'

        onDataUpdate({
          ear, mar, perclos: perclos.toFixed(1), head_drops: headDropsRef.current,
          blink_count: blinkCountRef.current,
          yawn_count: yawnCountRef.current,
          fatigue_score: score,
          status: driverStatus
        })

        ctx.fillStyle = ear < EAR_THRESHOLD_VAL ? '#ef4444' : '#10b981'
        ;[...LEFT_EYE, ...RIGHT_EYE].forEach(idx => {
          const pt = lm[idx]
          ctx.fillRect(pt.x * canvas.width, pt.y * canvas.height, 2, 2)
        })

        ctx.fillStyle = mar > MAR_THRESHOLD_VAL ? '#ef4444' : '#3b82f6'
        ;[78, 308, 13, 14].forEach(idx => {
          const pt = lm[idx]
          ctx.fillRect(pt.x * canvas.width, pt.y * canvas.height, 3, 3)
        })

      } else {
        fatigueScoreRef.current = Math.min(100, fatigueScoreRef.current + 0.5)
        onDataUpdate({
          ear: 0.3, mar: 0.1, perclos: 0, head_drops: headDropsRef.current,
          blink_count: blinkCountRef.current,
          yawn_count:  yawnCountRef.current,
          fatigue_score: Math.round(fatigueScoreRef.current),
          status: fatigueScoreRef.current > 70 ? 'Drowsy' : 'Awake'
        })
      }
      ctx.restore()
    }

    startDetection()

    return () => {
      isMounted = false
      if (rafId) cancelAnimationFrame(rafId)
      if (videoRef.current) {
        videoRef.current.pause()
        videoRef.current.srcObject = null
      }
      if (activeStream) {
        activeStream.getTracks().forEach(t => t.stop())
      }
      if (faceMesh) {
        faceMesh.onResults(() => {}) // disconnect callback
      }
    }
  }, [])

  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-dark-bg border border-dark-border shadow-[0_0_15px_rgba(59,130,246,0.3)]">
      {status === 'loading' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-dark-bg/95">
          <Loader2 className="w-10 h-10 text-brand-primary mb-3 animate-spin" />
          <p className="text-brand-primary font-semibold text-sm">{loadingLabel}</p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-20 bg-dark-bg/95 px-6 text-center">
          <AlertCircle className="w-10 h-10 text-red-400 mb-3" />
          <p className="text-red-400 font-bold text-sm mb-2">Camera Error</p>
          <p className="text-gray-400 text-xs leading-relaxed">{errorMsg}</p>
        </div>
      )}

      {status === 'active' && (
        <>
          {/* Scanning Overlay Effect */}
          <div className="absolute inset-0 z-10 pointer-events-none overflow-hidden mix-blend-overlay opacity-40">
            <div className="w-full h-1 bg-brand-primary/50 shadow-[0_0_10px_rgba(99,102,241,1)] animate-[scan_3s_linear_infinite]" />
            <div className="absolute inset-0 bg-[linear-gradient(rgba(99,102,241,0.05)_1px,transparent_1px)] bg-[length:100%_20px]" />
          </div>
          
          <div className="absolute top-3 left-3 z-20 glass px-3 py-1.5 flex items-center gap-2 rounded-lg text-[10px] font-bold uppercase tracking-wider text-brand-accent shadow-lg shadow-brand-accent/10 border-brand-accent/20">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-accent"></span>
            </span>
            NEURAL TRACKING ACTIVE
          </div>

          {/* Targeting reticle corners */}
          <div className="absolute top-4 left-4 w-6 h-6 border-t-2 border-l-2 border-brand-primary/50 z-20 pointer-events-none" />
          <div className="absolute top-4 right-4 w-6 h-6 border-t-2 border-r-2 border-brand-primary/50 z-20 pointer-events-none" />
          <div className="absolute bottom-4 left-4 w-6 h-6 border-b-2 border-l-2 border-brand-primary/50 z-20 pointer-events-none" />
          <div className="absolute bottom-4 right-4 w-6 h-6 border-b-2 border-r-2 border-brand-primary/50 z-20 pointer-events-none" />
        </>
      )}

      <video ref={videoRef} className="hidden" playsInline muted></video>
      <canvas ref={canvasRef} className="w-full h-full object-cover filter contrast-125 saturate-110" width="640" height="480" />
    </div>
  )
}

export default WebcamPanel

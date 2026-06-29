import { useEffect, useRef, useState } from 'react'
import {
  Coffee, CheckCircle2, XCircle, Bot, Navigation, Mic, MicOff, Activity
} from 'lucide-react'
import { speakText as speakLine } from '../utils/speech'

const WakeUpDialog = ({ nearest, userLat, userLng, onConfirm, onDecline, onDismiss }) => {
  const [phase, setPhase] = useState('greeting')
  const [chatLog, setChatLog] = useState([])
  const [isListening, setIsListening] = useState(false)
  const doneRef = useRef(false)
  const chatEndRef = useRef(null)
  const recognitionRef = useRef(null)

  const phaseRef = useRef(phase)
  useEffect(() => { phaseRef.current = phase }, [phase])

  const shopName = nearest?.name || 'a tea shop'

  const addMessage = (text, from = 'ai', delay = 0) =>
    new Promise(r => setTimeout(() => {
      setChatLog(prev => [...prev, { text, from, id: Date.now() + Math.random() }])
      r()
    }, delay))

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chatLog])

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition()
      recognition.continuous = false
      recognition.interimResults = false
      recognition.lang = 'en-US'
      
      recognition.onstart = () => setIsListening(true)
      
      recognition.onend = () => {
        setIsListening(false)
        // If we are still in greeting and haven't responded, we might want to let them click the button or try again
      }
      
      recognition.onresult = async (event) => {
        const transcript = event.results[0][0].transcript.toLowerCase()
        
        if (phaseRef.current === 'greeting') {
          await addMessage(transcript, 'user')
          
          const isYes = transcript.includes('yes') || transcript.includes('yeah') || transcript.includes('sure') || transcript.includes('ok') || transcript.includes('please')
          const isNo = transcript.includes('no') || transcript.includes('nope') || transcript.includes('nah') || transcript.includes('fine')
          
          if (isYes) {
            handleBreakYes()
          } else if (isNo) {
            handleBreakNo()
          } else {
            // Didn't understand
            await new Promise(r => setTimeout(r, 400))
            await addMessage("I didn't quite catch that. Please say Yes to take a break, or No to continue driving.", 'ai')
            await speakLine("I didn't quite catch that. Please say Yes to take a break, or No to continue driving.", 0.9, 1.0)
            // Restart listening
            setTimeout(() => {
              try { recognitionRef.current?.start() } catch (e) {}
            }, 3000)
          }
        }
      }
      recognitionRef.current = recognition
    }
  }, [])

  const startListening = () => {
    try { recognitionRef.current?.start() } catch (e) {}
  }
  const stopListening = () => {
    try { recognitionRef.current?.stop() } catch (e) {}
  }

  useEffect(() => {
    if (doneRef.current) return
    doneRef.current = true
    const breakType = nearest?.type === 'Rest Area' ? 'rest break' : 'tea break'
    const run = async () => {
      await addMessage(`Hello. You seem tired. Would you like to take a short ${breakType}?`, 'ai', 300)
      await speakLine(`Hello. You seem tired. Would you like to take a short ${breakType}?`, 0.9, 1.0)
      startListening()
    }
    run()
  }, [])

  const handleBreakYes = async () => {
    stopListening()
    setPhase('yes_response')
    await new Promise(r => setTimeout(r, 400))
    await addMessage(`I found ${shopName} 650 meters ahead. It is the nearest option.`, 'ai')
    await speakLine(`I found ${shopName} 650 meters ahead. It is the nearest option.`, 0.9, 1.0)
    await new Promise(r => setTimeout(r, 400))
    await addMessage("Navigation started. Please drive safely.", 'ai')
    await speakLine("Navigation started. Please drive safely.", 0.9, 1.0)
    setTimeout(() => { onConfirm?.(); onDismiss?.() }, 3000)
  }

  const handleBreakNo = async () => {
    stopListening()
    setPhase('no_response')
    await new Promise(r => setTimeout(r, 500))
    await addMessage("Okay. Please stay alert and drive carefully.", 'ai')
    await speakLine("Okay. Please stay alert and drive carefully.", 0.9, 1.0)
    setTimeout(() => { onDecline?.(); onDismiss?.() }, 4000)
  }

  return (
    <div className="w-full flex flex-col animate-fadeIn">
      <div className="glass rounded-2xl border border-surface-border flex flex-col overflow-hidden" style={{ minHeight: '400px', maxHeight: '500px' }}>

        {/* Header */}
        <div className="bg-surface-card px-5 pt-5 pb-4 border-b border-surface-border flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="bg-brand-primary/10 border border-brand-primary/20 w-12 h-12 rounded-xl flex items-center justify-center">
              <Bot className="w-5 h-5 text-brand-primary" />
            </div>
            <div>
              <h2 className="text-slate-800 font-bold text-lg tracking-tight">Safety Assistant</h2>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 bg-brand-accent rounded-full animate-pulse" />
                <p className="text-brand-accent text-xs font-semibold">Monitoring Active</p>
              </div>
            </div>
            <div className="ml-auto">
              {isListening ? (
                <div className="flex items-center gap-2 bg-brand-danger/10 text-brand-danger px-3 py-1.5 rounded-full animate-pulse border border-brand-danger/20">
                  <Mic className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase">Listening</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-slate-100 text-slate-400 px-3 py-1.5 rounded-full border border-slate-200 cursor-pointer hover:bg-slate-200 transition-colors" onClick={startListening}>
                  <MicOff className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase">Mic Off</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Chat area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50" style={{ minHeight: 200, maxHeight: 380 }}>
          {chatLog.map(msg => (
            <div key={msg.id} className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'}`}>
              {msg.from === 'user' ? (
                <div className="bg-brand-primary text-white rounded-xl rounded-br-sm px-4 py-2.5 max-w-xs">
                  <p className="text-sm">{msg.text}</p>
                </div>
              ) : (
                <div className="flex items-start gap-2 max-w-xs">
                  <div className="w-7 h-7 bg-white border border-surface-border rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                    <Bot className="w-3.5 h-3.5 text-brand-primary" />
                  </div>
                  <div className="bg-white border border-surface-border rounded-xl rounded-tl-sm px-4 py-2.5 shadow-sm">
                    <p className="text-slate-700 text-sm leading-relaxed"
                      dangerouslySetInnerHTML={{ __html: msg.text }}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        {/* Action Buttons */}
        {phase === 'greeting' && (
          <div className="px-4 pb-4 pt-3 border-t border-surface-border bg-surface-card flex-shrink-0">
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleBreakYes}
                className="flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-brand-accent hover:bg-brand-accent/90 transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Yes, Take a Break
              </button>
              <button
                onClick={handleBreakNo}
                className="flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-slate-600 bg-slate-100 border border-surface-border hover:bg-slate-200 transition-colors"
              >
                <XCircle className="w-4 h-4" />
                No, I'm Fine
              </button>
            </div>
          </div>
        )}

        {phase === 'yes_response' && (
          <div className="px-4 pb-5 pt-3 border-t border-surface-border bg-surface-card flex-shrink-0">
            <div className="flex items-center justify-center gap-2 bg-brand-accent/10 border border-brand-accent/20 rounded-xl py-3">
              <Navigation className="w-4 h-4 text-brand-accent" />
              <span className="text-brand-accent font-bold text-xs uppercase tracking-wider">Navigation Active</span>
            </div>
          </div>
        )}

        {phase === 'no_response' && (
          <div className="px-4 pb-5 pt-3 border-t border-surface-border bg-surface-card flex-shrink-0">
            <div className="flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-xl py-3 px-4">
              <Activity className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <span className="text-amber-700 text-xs font-medium">System continues monitoring your alertness.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default WakeUpDialog

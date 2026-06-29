import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, MessageSquare, Loader2 } from 'lucide-react';
import { speakText } from '../utils/speech';

const VoiceAssistant = ({ currentData, nearestAmenity }) => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiResponse, setAiResponse] = useState('AI Assistant ready. Say "wake up" or "status".');
  const [isSpeaking, setIsSpeaking] = useState(false);
  
  const recognitionRef = useRef(null);

  useEffect(() => {
    // Initialize Web Speech API
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAiResponse('Speech Recognition API not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Keep listening
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => {
      setIsListening(true);
      setAiResponse('Listening...');
    };

    recognition.onresult = (event) => {
      // Get the latest transcript
      const current = event.resultIndex;
      const heardText = event.results[current][0].transcript.trim().toLowerCase();
      setTranscript(heardText);
      handleIntent(heardText);
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error', event.error);
      if (event.error !== 'no-speech') {
        setIsListening(false);
        setAiResponse(`Error: ${event.error}. Please try again.`);
      }
    };

    recognition.onend = () => {
      // If we didn't explicitly stop it, we might want to restart it
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [currentData, nearestAmenity]); // Re-bind if dependencies change so closures have fresh data

  // Keyword Matching Logic
  const handleIntent = async (text) => {
    let reply = "";

    if (text.includes("status") || text.includes("how am i doing") || text.includes("score")) {
      const score = currentData?.fatigue_score || 0;
      if (score < 40) {
        reply = `Your fatigue score is ${score}%. You are fully awake and doing great!`;
      } else if (score < 75) {
        reply = `Your fatigue score is ${score}%. You are showing signs of drowsiness. Please stay focused.`;
      } else {
        reply = `Critical alert. Your fatigue score is ${score}%. You must pull over immediately!`;
      }
    } 
    else if (text.includes("tired") || text.includes("sleepy") || text.includes("rest") || text.includes("stop")) {
      if (nearestAmenity) {
        reply = `I understand you are tired. The nearest rest stop is ${Math.round(nearestAmenity.distance)} meters away. I will display directions on the map.`;
      } else {
        reply = `I understand you are tired. Please find a safe place to pull over immediately.`;
      }
    }
    else if (text.includes("wake me up") || text.includes("hello") || text.includes("talk to me")) {
      reply = "Hello driver! I am here to help keep you alert. What is your favorite song to listen to while driving?";
    }
    else {
      reply = "I heard you, but I didn't quite catch the command. Try asking for your status or the nearest rest stop.";
    }

    setAiResponse(reply);
    
    // Stop listening temporarily while AI speaks
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
    }

    setIsSpeaking(true);
    await speakText(reply, 0.95, 1.05);
    setIsSpeaking(false);
    
    // Auto resume listening if it was on
    if (recognitionRef.current && !isSpeaking) {
       try { recognitionRef.current.start(); } catch (e) {}
    }
  };

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      setAiResponse('Microphone off.');
    } else {
      try {
        recognitionRef.current?.start();
        setAiResponse('Starting microphone...');
      } catch (err) {
        console.error(err);
      }
    }
  };

  return (
    <div className={`glass p-4 rounded-2xl border transition-all duration-300 ${isListening ? 'border-brand-primary glow-primary' : 'border-white/10'}`}>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-slate-300 uppercase tracking-widest flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-brand-primary" />
          AI Voice Assistant
        </h2>
        <div className="flex items-center gap-2">
          {isSpeaking && (
            <span className="text-[10px] text-brand-cyan uppercase tracking-wider font-bold animate-pulse">
              AI Speaking...
            </span>
          )}
          <button
            onClick={toggleListen}
            className={`p-2.5 rounded-full transition-all duration-300 shadow-lg ${
              isListening
                ? 'bg-brand-primary text-white shadow-brand-primary/40 animate-pulse'
                : 'bg-navy-800 text-slate-400 hover:text-white hover:bg-navy-700'
            }`}
          >
            {isListening ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
          </button>
        </div>
      </div>
      
      <div className="card-inset p-3 mb-2 min-h-[40px] flex items-center">
        <p className="text-xs text-slate-300 italic flex-1">
          {transcript ? `"${transcript}"` : "Say something..."}
        </p>
        {isListening && !isSpeaking && (
          <div className="flex items-center gap-1 opacity-60 ml-2">
            <div className="w-1 h-3 bg-brand-primary rounded-full animate-[bounce_1s_infinite_0ms]"></div>
            <div className="w-1 h-4 bg-brand-primary rounded-full animate-[bounce_1s_infinite_200ms]"></div>
            <div className="w-1 h-2 bg-brand-primary rounded-full animate-[bounce_1s_infinite_400ms]"></div>
          </div>
        )}
      </div>

      <div className="text-xs font-medium text-brand-cyan leading-relaxed">
        {isSpeaking && <Loader2 className="w-3 h-3 inline-block mr-1 animate-spin" />}
        {aiResponse}
      </div>
    </div>
  );
};

export default VoiceAssistant;

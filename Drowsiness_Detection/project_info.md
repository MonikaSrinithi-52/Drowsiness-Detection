# AlertX - Project Documentation

## Overview
AlertX is an advanced, real-time web application designed to monitor driver alertness and prevent accidents caused by drowsiness. The system utilizes machine learning-based computer vision to track facial landmarks and detect signs of fatigue, providing immediate voice alerts and routing the driver to the nearest safe resting location.

## Key Features

### 1. Real-Time Biometric Telemetry
The application captures a continuous webcam feed and uses the **MediaPipe Face Mesh** machine learning engine to calculate critical biometric indicators:
- **EAR (Eye Aspect Ratio)**: Detects prolonged eye closures and blink rates.
- **MAR (Mouth Aspect Ratio)**: Detects yawning frequency.
- **Head Pitch Ratio**: Identifies head drops indicative of micro-sleeps.
- **PERCLOS**: Tracks the percentage of eye closure over time.

### 2. Interactive Voice Assistant & Alerts
When the system detects a fatigue score exceeding safe thresholds, it engages a multi-tiered alert protocol:
- **Audio Alarm**: A high-contrast looping beep alarm to immediately wake the driver.
- **Interactive Voice Dialog**: The AI speaks to the driver (e.g., *"Hello. You seem tired. Would you like to take a short tea break?"*).
- **Speech Recognition**: The driver can respond verbally. If they say "Yes", the AI automatically routes them to the nearest rest stop.

### 3. Intelligent Map & Navigation
Powered by **Leaflet** and **React-Leaflet**:
- The map tracks the user's live GPS coordinates.
- When fatigue is detected, the system queries nearby amenities, prioritizing both **Tea Shops** and **Rest Areas**.
- It calculates distance, provides an ETA, and renders a dynamic, animated route to the nearest safe location.

### 4. Premium Sci-Fi User Interface
The UI was meticulously designed to give a high-tech, "wow" factor:
- **Aesthetics**: Deep-space animated gradient backgrounds, multi-layered glassmorphism panels, and glowing neon accents.
- **Webcam Panel**: Features a sci-fi scanning radar overlay and targeting reticles when neural tracking is active.
- **Data Visualization**: Real-time smooth-updating line charts mapping the neural fatigue trends over the last 60 seconds.

## Technology Stack

- **Frontend Framework**: React 19, Vite
- **Styling**: Tailwind CSS v4, custom CSS keyframe animations
- **Machine Learning**: MediaPipe Face Mesh API
- **Mapping**: Leaflet, React-Leaflet
- **Data Visualization**: Chart.js, React-Chartjs-2
- **Icons**: Lucide React
- **Voice APIs**: Web Speech API (`SpeechRecognition` & `SpeechSynthesisUtterance`)
- **Backend (Optional Integration)**: FastAPI & MongoDB (designed to log telemetry for fleet management)

## Security & Privacy
The facial tracking and biometric calculations are performed entirely **client-side** within the driver's browser. No video feed or images are sent to an external server, ensuring complete driver privacy and ultra-low latency processing even with poor network connections.

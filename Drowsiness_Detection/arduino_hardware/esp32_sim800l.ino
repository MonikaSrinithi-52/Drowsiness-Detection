/*
  Driver Safety AI - ESP32 & SIM800L Hardware Integration
  
  This sketch does two things:
  1. Requests location data from the SIM800L GSM Module and sends it to the PC via USB as "LOC:lat,lng".
     (Note: SIM800L uses AT+CIPGSMLOC for cell-tower location. If you use a real GPS like NEO-6M, you would use TinyGPS++).
  2. Listens for commands from the PC via USB ('D' for Drowsy, 'A' for Awake) and triggers a speaker module.
  
  Dependencies:
  - Install "DFRobotDFPlayerMini" via Library Manager if using a DFPlayer for voice output.
*/

#include <HardwareSerial.h>

// --- Configuration ---
// Serial1 for SIM800L GSM Module
#define SIM800_RX 16
#define SIM800_TX 17
HardwareSerial sim800(1);

// Serial2 for DFPlayer Mini (Speaker)
#define DFPLAYER_RX 18
#define DFPLAYER_TX 19
HardwareSerial mySoftwareSerial(2);

// Alternative: Simple Buzzer Pin if no DFPlayer is used
#define BUZZER_PIN 13

unsigned long lastLocationRequest = 0;
const long locationInterval = 10000; // Request location every 10 seconds

void setup() {
  // USB Serial to PC (React App)
  Serial.begin(115200);
  
  // Serial to SIM800L
  sim800.begin(9600, SERIAL_8N1, SIM800_RX, SIM800_TX);
  
  // Serial to DFPlayer Mini Speaker
  mySoftwareSerial.begin(9600, SERIAL_8N1, DFPLAYER_RX, DFPLAYER_TX);
  
  pinMode(BUZZER_PIN, OUTPUT);
  digitalWrite(BUZZER_PIN, LOW);
  
  delay(3000);
  Serial.println("ESP32 Started. Waiting for React App connection...");
  
  // Initialize SIM800L GPRS for Location (Example Commands)
  sim800.println("AT+SAPBR=3,1,\"Contype\",\"GPRS\"");
  delay(1000);
  sim800.println("AT+SAPBR=3,1,\"APN\",\"internet\""); // Change APN if needed
  delay(1000);
  sim800.println("AT+SAPBR=1,1");
  delay(2000);
}

void loop() {
  // 1. Check for incoming signals from React App ('D' = Drowsy, 'A' = Awake)
  if (Serial.available() > 0) {
    char incomingByte = Serial.read();

    if (incomingByte == 'D') {
      // Drowsy detected - Trigger Voice Warning
      // If using DFPlayer: Send command to play track 1 (e.g. "Wake up!")
      // byte playTrack1[] = {0x7E, 0xFF, 0x06, 0x03, 0x00, 0x00, 0x01, 0xFE, 0xF7, 0xEF};
      // mySoftwareSerial.write(playTrack1, sizeof(playTrack1));
      
      // Fallback: Turn on Buzzer
      digitalWrite(BUZZER_PIN, HIGH);
    } 
    else if (incomingByte == 'A') {
      // Awake - Stop Voice Warning
      digitalWrite(BUZZER_PIN, LOW);
    }
  }

  // 2. Request Location from SIM800L every 10 seconds
  if (millis() - lastLocationRequest > locationInterval) {
    lastLocationRequest = millis();
    sim800.println("AT+CIPGSMLOC=1,1"); // Request Cell-Tower Location
  }

  // 3. Parse Incoming Location Data from SIM800L
  if (sim800.available()) {
    String response = sim800.readStringUntil('\n');
    response.trim();
    
    // Example response: +CIPGSMLOC: 0,76.9558,11.0168,2026/06/12,09:50:40
    if (response.startsWith("+CIPGSMLOC:")) {
      int firstComma = response.indexOf(',');
      int secondComma = response.indexOf(',', firstComma + 1);
      int thirdComma = response.indexOf(',', secondComma + 1);
      
      if (firstComma > 0 && secondComma > 0) {
        String lng = response.substring(firstComma + 1, secondComma);
        String lat = response.substring(secondComma + 1, thirdComma);
        
        // Send format "LOC:lat,lng" to the React App over USB
        Serial.print("LOC:");
        Serial.print(lat);
        Serial.print(",");
        Serial.println(lng);
      }
    }
  }
}

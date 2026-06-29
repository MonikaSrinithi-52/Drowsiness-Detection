/*
  Driver Safety AI - Arduino Hardware Integration
  
  This sketch listens for commands over the Serial connection.
  When it receives 'D' (Drowsy), it activates an alert (e.g., Buzzer or LED).
  When it receives 'A' (Awake), it deactivates the alert.
  
  Connect an LED or Buzzer to pin 13.
*/

const int alertPin = 13; // Built-in LED on most Arduinos. Change to whatever pin your buzzer is on.

void setup() {
  // Initialize serial communication at 9600 bits per second:
  Serial.begin(9600);
  
  // Set the alert pin as an output
  pinMode(alertPin, OUTPUT);
  digitalWrite(alertPin, LOW); // Start with alert off
}

void loop() {
  // Check if data is available to read
  if (Serial.available() > 0) {
    // Read the incoming byte
    char incomingByte = Serial.read();

    // Check the command
    if (incomingByte == 'D') {
      // Drowsy detected - Turn ON alert
      digitalWrite(alertPin, HIGH);
    } 
    else if (incomingByte == 'A') {
      // Awake - Turn OFF alert
      digitalWrite(alertPin, LOW);
    }
  }
}

// Web Serial API Utility (Two-Way Communication)
// Handles reading GPS from ESP32 and writing alertness signals to ESP32.

let port = null;
let writer = null;
let reader = null;
let keepReading = true;
let readerPromise = null;

export const isSerialSupported = () => {
  return 'serial' in navigator;
};

export const connectSerial = async (onDataReceived) => {
  try {
    // Request a port and open a connection.
    port = await navigator.serial.requestPort();
    
    // ESP32 usually communicates at 115200 baud
    await port.open({ baudRate: 115200 });
    
    // Setup Writer
    const textEncoder = new TextEncoderStream();
    const writableStreamClosed = textEncoder.readable.pipeTo(port.writable);
    writer = textEncoder.writable.getWriter();
    
    // Setup Reader
    keepReading = true;
    readerPromise = readLoop(onDataReceived);
    
    console.log("ESP32 hardware connected successfully via Web Serial.");
    return true;
  } catch (error) {
    console.error("There was an error opening the serial port:", error);
    return false;
  }
};

const readLoop = async (onDataReceived) => {
  let buffer = '';
  const textDecoder = new TextDecoderStream();
  const readableStreamClosed = port.readable.pipeTo(textDecoder.writable);
  reader = textDecoder.readable.getReader();

  try {
    while (keepReading) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        buffer += value;
        const lines = buffer.split('\n');
        // Keep the last partial line in the buffer
        buffer = lines.pop(); 
        
        lines.forEach(line => {
          const trimmed = line.trim();
          if (trimmed) onDataReceived(trimmed);
        });
      }
    }
  } catch (err) {
    console.error("Read loop error", err);
  } finally {
    reader.releaseLock();
  }
};

export const disconnectSerial = async () => {
  keepReading = false;
  try {
    if (reader) {
      await reader.cancel();
    }
    if (readerPromise) {
      await readerPromise;
    }
    if (writer) {
      await writer.close();
      writer = null;
    }
    if (port) {
      await port.close();
      port = null;
    }
    console.log("Hardware disconnected.");
  } catch (error) {
    console.error("Error closing serial port:", error);
  }
};

export const sendSerialData = async (data) => {
  if (writer) {
    try {
      await writer.write(data);
    } catch (error) {
      console.error("Error writing to serial port:", error);
    }
  }
};

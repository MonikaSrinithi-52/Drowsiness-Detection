import time
import random
import requests
import math

API_URL = "http://localhost:8000/sensor-data"

# Initial starting point (Coimbatore, India approx)
START_LAT = 11.0168
START_LNG = 76.9558

def generate_mock_data(step):
    """Generates mock sensor data with increasing fatigue over time."""
    # Base values
    base_ear = 0.35
    base_mar = 0.1
    
    # Simulate gradual onset of fatigue (cyclic)
    fatigue_cycle = (math.sin(step / 20) + 1) / 2  # Value between 0 and 1
    
    fatigue_score = int(fatigue_cycle * 100)
    
    if fatigue_score < 40:
        status = "Awake"
        ear = base_ear - random.uniform(0, 0.05)
        mar = base_mar + random.uniform(0, 0.05)
        blink_count = random.randint(10, 20)
        yawn_count = random.randint(0, 1)
    elif fatigue_score < 70:
        status = "Drowsy"
        ear = base_ear - 0.1 - random.uniform(0, 0.05)
        mar = base_mar + 0.2 + random.uniform(0, 0.1)
        blink_count = random.randint(5, 12)
        yawn_count = random.randint(2, 5)
    else:
        status = "Critical"
        ear = base_ear - 0.15 - random.uniform(0, 0.05)
        mar = base_mar + 0.5 + random.uniform(0, 0.2)
        blink_count = random.randint(2, 6)
        yawn_count = random.randint(4, 10)

    # Prevent negative values
    ear = max(0.01, round(ear, 3))
    mar = round(mar, 3)

    # Slight GPS movement
    lat = START_LAT + (random.uniform(-0.001, 0.001) * step)
    lng = START_LNG + (random.uniform(-0.001, 0.001) * step)

    return {
        "ear": ear,
        "mar": mar,
        "blink_count": blink_count,
        "yawn_count": yawn_count,
        "fatigue_score": fatigue_score,
        "latitude": round(lat, 6),
        "longitude": round(lng, 6),
        "status": status
    }

if __name__ == "__main__":
    print(f"Starting Data Simulator. Posting to {API_URL}")
    step = 0
    try:
        while True:
            data = generate_mock_data(step)
            try:
                response = requests.post(API_URL, json=data)
                if response.status_code == 200:
                    print(f"[{step}] Sent data: Score={data['fatigue_score']}, Status={data['status']}")
                else:
                    print(f"[{step}] Error: {response.status_code} - {response.text}")
            except requests.exceptions.ConnectionError:
                print("Connection failed. Is the API running?")
            
            step += 1
            time.sleep(2)  # Send data every 2 seconds
    except KeyboardInterrupt:
        print("\nSimulator stopped.")

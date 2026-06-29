from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from typing import List
from models import SensorData, SensorDataInDB
from datetime import datetime

app = FastAPI(title="Driver Fatigue Monitoring API")

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # For development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection settings
MONGO_DETAILS = "mongodb://localhost:27017"
client = None
database = None
sensor_collection = None

@app.on_event("startup")
async def startup_db_client():
    global client, database, sensor_collection
    client = AsyncIOMotorClient(MONGO_DETAILS)
    database = client.fatigue_monitoring
    sensor_collection = database.get_collection("sensor_data")
    print("Connected to the MongoDB database!")

@app.on_event("shutdown")
async def shutdown_db_client():
    global client
    if client:
        client.close()
        print("Closed the MongoDB connection.")

@app.post("/sensor-data", response_model=SensorDataInDB)
async def create_sensor_data(data: SensorData):
    data_dict = data.dict()
    data_dict["timestamp"] = datetime.utcnow()
    
    # Store in MongoDB
    new_record = await sensor_collection.insert_one(data_dict)
    created_record = await sensor_collection.find_one({"_id": new_record.inserted_id})
    
    if created_record:
        # Convert ObjectId to string for Pydantic serialization
        created_record["_id"] = str(created_record["_id"])
        return created_record
    raise HTTPException(status_code=500, detail="Failed to save data")

@app.get("/latest-status", response_model=SensorDataInDB)
async def get_latest_status():
    cursor = sensor_collection.find().sort("timestamp", -1).limit(1)
    records = await cursor.to_list(length=1)
    if records:
        records[0]["_id"] = str(records[0]["_id"])
        return records[0]
    raise HTTPException(status_code=404, detail="No sensor data found")

@app.get("/alert-history", response_model=List[SensorDataInDB])
async def get_alert_history():
    # Only return events where status is Drowsy or Critical, or fatigue_score > 70
    cursor = sensor_collection.find({"fatigue_score": {"$gt": 70}}).sort("timestamp", -1).limit(50)
    records = await cursor.to_list(length=50)
    for record in records:
        record["_id"] = str(record["_id"])
    return records

from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class SensorData(BaseModel):
    ear: float = Field(..., description="Eye Aspect Ratio")
    mar: float = Field(..., description="Mouth Aspect Ratio")
    blink_count: int = Field(..., description="Blink Count")
    yawn_count: int = Field(..., description="Yawn Count")
    fatigue_score: float = Field(..., description="Fatigue Score (0-100)")
    latitude: float = Field(..., description="GPS Latitude")
    longitude: float = Field(..., description="GPS Longitude")
    status: str = Field(..., description="Driver Status (e.g., Awake, Drowsy, Critical)")

class SensorDataInDB(SensorData):
    id: Optional[str] = Field(None, alias="_id")
    timestamp: datetime = Field(default_factory=datetime.utcnow)

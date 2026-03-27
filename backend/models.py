from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

class TransactionMode(str, Enum):
    NEW_ENTRY = "new"
    FIRST_WEIGHMENT = "first"
    COMPLETE = "complete"

class WeighmentStatus(str, Enum):
    PENDING = "pending"
    COMPLETED = "completed"

class Weighment(BaseModel):
    weighment_id: str
    gross: float
    tare: float
    net: float

class WeighmentRecord(BaseModel):
    id: Optional[str] = None
    ticket_no: str
    vehicle_no: str
    commodity: str
    party_supplier: str
    destination: str
    tyre_count: str
    custom_tyre_count: Optional[str] = None
    remarks: Optional[str] = None
    weighments: List[Weighment] = []
    total_net: float = 0.0
    status: WeighmentStatus = WeighmentStatus.PENDING
    first_weighment_time: Optional[datetime] = None
    completion_time: Optional[datetime] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class WeighmentRecordCreate(BaseModel):
    ticket_no: str
    vehicle_no: str
    commodity: str
    party_supplier: str
    destination: str
    tyre_count: str
    custom_tyre_count: Optional[str] = None
    remarks: Optional[str] = None

class WeighmentUpdate(BaseModel):
    weighment_id: str
    gross: float
    tare: float
    net: float

class CompanySettings(BaseModel):
    company_name: str = "Mayuri Weigh Bridge"
    location: str = ""
    phone: str = ""
    gst_number: str = ""
    display_unit: str = "kg"
    decimal_places: int = 2
    starting_ticket_no: int = 1
    auto_print: bool = False

class ReportFilter(BaseModel):
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    commodity: Optional[str] = None
    vehicle_no: Optional[str] = None

class DashboardStats(BaseModel):
    today_trips: int
    today_total_net: float
    avg_net_per_trip: float
    pending_count: int

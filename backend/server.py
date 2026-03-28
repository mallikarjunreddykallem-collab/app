from fastapi import FastAPI, APIRouter, HTTPException
from fastapi.responses import JSONResponse, ORJSONResponse
from fastapi.middleware.gzip import GZipMiddleware
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
from models import (
    WeighmentRecord, WeighmentRecordCreate, WeighmentUpdate, 
    CompanySettings, ReportFilter, DashboardStats, WeighmentStatus, Weighment
)
from functools import lru_cache
import asyncio


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection with pooling
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(
    mongo_url,
    maxPoolSize=50,
    minPoolSize=10,
    maxIdleTimeMS=30000,
    serverSelectionTimeoutMS=5000,
)
db = client[os.environ['DB_NAME']]

# Create the main app with ORJSON for faster JSON serialization
app = FastAPI(
    title="Mayuri Weighbridge API",
    default_response_class=ORJSONResponse  # Faster JSON encoding
)

# Add GZip compression middleware
app.add_middleware(GZipMiddleware, minimum_size=1000)

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Simple cache for settings
settings_cache = {"data": None, "timestamp": 0}
CACHE_TTL = 30  # 30 seconds

# ==================== WEIGHMENT RECORDS ====================

@api_router.post("/weighments", response_model=WeighmentRecord)
async def create_weighment(record: WeighmentRecordCreate):
    """Create a new weighment record (first weighment)"""
    record_dict = record.dict()
    record_dict['id'] = str(uuid.uuid4())
    record_dict['weighments'] = []
    record_dict['total_net'] = 0.0
    record_dict['status'] = WeighmentStatus.PENDING
    record_dict['created_at'] = datetime.utcnow()
    record_dict['updated_at'] = datetime.utcnow()
    
    weighment_obj = WeighmentRecord(**record_dict)
    await db.weighments.insert_one(weighment_obj.dict())
    return weighment_obj

@api_router.get("/weighments", response_model=List[WeighmentRecord])
async def get_weighments(
    status: Optional[str] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
    commodity: Optional[str] = None
):
    """Get all weighment records with optional filters - optimized with projection"""
    query = {}
    
    if status:
        query['status'] = status
    
    if start_date and end_date:
        query['created_at'] = {
            '$gte': datetime.fromisoformat(start_date),
            '$lte': datetime.fromisoformat(end_date)
        }
    
    if commodity:
        query['commodity'] = commodity
    
    # Optimized: Fetch only necessary fields
    projection = {
        '_id': 0,
        'id': 1,
        'ticket_no': 1,
        'vehicle_no': 1,
        'commodity': 1,
        'party_supplier': 1,
        'destination': 1,
        'tyre_count': 1,
        'custom_tyre_count': 1,
        'remarks': 1,
        'weighments': 1,
        'total_net': 1,
        'status': 1,
        'first_weighment_time': 1,
        'completion_time': 1,
        'created_at': 1,
        'updated_at': 1
    }
    
    weighments = await db.weighments.find(query, projection).sort('created_at', -1).limit(1000).to_list(1000)
    return [WeighmentRecord(**w) for w in weighments]

@api_router.get("/weighments/{weighment_id}", response_model=WeighmentRecord)
async def get_weighment(weighment_id: str):
    """Get a specific weighment record"""
    weighment = await db.weighments.find_one({'id': weighment_id})
    if not weighment:
        raise HTTPException(status_code=404, detail="Weighment not found")
    return WeighmentRecord(**weighment)

@api_router.get("/weighments/ticket/{ticket_no}", response_model=WeighmentRecord)
async def get_weighment_by_ticket(ticket_no: str):
    """Get weighment record by ticket number"""
    weighment = await db.weighments.find_one({'ticket_no': ticket_no})
    if not weighment:
        raise HTTPException(status_code=404, detail="Ticket not found")
    return WeighmentRecord(**weighment)

@api_router.put("/weighments/{weighment_id}/add-weighment")
async def add_weighment_to_record(weighment_id: str, weighment: WeighmentUpdate):
    """Add a new weighment (gross/tare) to existing record"""
    record = await db.weighments.find_one({'id': weighment_id})
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    
    weighment_dict = weighment.dict()
    record['weighments'].append(weighment_dict)
    
    # Recalculate total net
    total_net = sum(w['net'] for w in record['weighments'])
    record['total_net'] = total_net
    record['updated_at'] = datetime.utcnow()
    
    # Update status if we have at least one complete weighment
    if len(record['weighments']) > 0 and record['weighments'][0]['net'] > 0:
        record['status'] = WeighmentStatus.COMPLETED
        if not record.get('completion_time'):
            record['completion_time'] = datetime.utcnow()
    
    if not record.get('first_weighment_time'):
        record['first_weighment_time'] = datetime.utcnow()
    
    await db.weighments.update_one(
        {'id': weighment_id},
        {'$set': record}
    )
    
    return WeighmentRecord(**record)

@api_router.delete("/weighments/{weighment_id}")
async def delete_weighment(weighment_id: str):
    """Delete a weighment record"""
    result = await db.weighments.delete_one({'id': weighment_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Weighment not found")
    return {"message": "Weighment deleted successfully"}

# ==================== DASHBOARD & REPORTS ====================

@api_router.get("/dashboard/stats", response_model=DashboardStats)
async def get_dashboard_stats():
    """Get dashboard statistics - optimized with projection"""
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    today_end = today_start + timedelta(days=1)
    
    # Optimized: Only fetch total_net field for calculation
    today_records = await db.weighments.find({
        'created_at': {'$gte': today_start, '$lt': today_end},
        'status': WeighmentStatus.COMPLETED
    }, {'total_net': 1, '_id': 0}).to_list(1000)
    
    today_trips = len(today_records)
    today_total_net = sum(r.get('total_net', 0) for r in today_records)
    avg_net_per_trip = today_total_net / today_trips if today_trips > 0 else 0
    
    # Pending count
    pending_count = await db.weighments.count_documents({'status': WeighmentStatus.PENDING})
    
    return DashboardStats(
        today_trips=today_trips,
        today_total_net=round(today_total_net, 2),
        avg_net_per_trip=round(avg_net_per_trip, 2),
        pending_count=pending_count
    )

@api_router.get("/reports/export")
async def export_records(
    format: str = "json",
    start_date: Optional[str] = None,
    end_date: Optional[str] = None
):
    """Export weighment records as JSON or CSV data - optimized with projection"""
    query = {}
    
    if start_date and end_date:
        query['created_at'] = {
            '$gte': datetime.fromisoformat(start_date),
            '$lte': datetime.fromisoformat(end_date)
        }
    
    # Optimized: Fetch only necessary fields for export
    projection = {
        '_id': 0,
        'ticket_no': 1,
        'vehicle_no': 1,
        'commodity': 1,
        'party_supplier': 1,
        'destination': 1,
        'total_net': 1,
        'status': 1,
        'created_at': 1
    } if format == "csv" else {'_id': 0}
    
    records = await db.weighments.find(query, projection).sort('created_at', -1).limit(5000).to_list(5000)
    
    if format == "csv":
        # Return CSV formatted data
        csv_data = []
        csv_data.append("Ticket No,Vehicle No,Commodity,Party/Supplier,Destination,Total Net (kg),Status,Date")
        
        for r in records:
            date_str = r.get('created_at', datetime.utcnow()).strftime('%Y-%m-%d %H:%M')
            csv_data.append(f"{r.get('ticket_no','')},{r.get('vehicle_no','')},{r.get('commodity','')},{r.get('party_supplier','')},{r.get('destination','')},{r.get('total_net',0)},{r.get('status','')},{date_str}")
        
        return {"data": "\n".join(csv_data), "format": "csv"}
    
    # Return JSON
    return {"data": records, "format": "json"}

# ==================== SETTINGS ====================

@api_router.get("/settings", response_model=CompanySettings)
async def get_settings():
    """Get company settings with caching"""
    current_time = datetime.utcnow().timestamp()
    
    # Return cached if valid
    if (settings_cache["data"] is not None and 
        current_time - settings_cache["timestamp"] < CACHE_TTL):
        return settings_cache["data"]
    
    settings = await db.settings.find_one({'type': 'company'})
    if not settings:
        default_settings = CompanySettings()
        await db.settings.insert_one({**default_settings.dict(), 'type': 'company'})
        settings_cache["data"] = default_settings
        settings_cache["timestamp"] = current_time
        return default_settings
    
    result = CompanySettings(**settings)
    settings_cache["data"] = result
    settings_cache["timestamp"] = current_time
    return result

@api_router.put("/settings")
async def update_settings(settings: CompanySettings):
    """Update company settings and invalidate cache"""
    await db.settings.update_one(
        {'type': 'company'},
        {'$set': {**settings.dict(), 'type': 'company'}},
        upsert=True
    )
    # Invalidate cache
    settings_cache["data"] = settings
    settings_cache["timestamp"] = datetime.utcnow().timestamp()
    return settings

# ==================== SYNC ====================

@api_router.post("/sync/push")
async def sync_push(records: List[dict]):
    """Receive records from mobile app - optimized with bulk write"""
    if not records:
        return {"message": "No records to sync", "count": 0}
    
    # Optimized: Use bulk_write instead of loop
    from pymongo import UpdateOne
    
    operations = []
    for record in records:
        if not record.get('id'):
            record['id'] = str(uuid.uuid4())
        
        operations.append(
            UpdateOne(
                {'id': record['id']},
                {'$set': record},
                upsert=True
            )
        )
    
    # Execute all operations in a single batch
    if operations:
        await db.weighments.bulk_write(operations, ordered=False)
    
    return {"message": f"Pushed {len(records)} records successfully", "count": len(records)}

@api_router.get("/sync/pull")
async def sync_pull(last_sync: Optional[str] = None):
    """Send records to mobile app - optimized with projection and limit"""
    query = {}
    if last_sync:
        query['updated_at'] = {'$gt': datetime.fromisoformat(last_sync)}
    
    # Optimized: Add projection and limit
    projection = {'_id': 0}
    records = await db.weighments.find(query, projection).limit(1000).to_list(1000)
    # Convert to WeighmentRecord models to handle serialization properly
    serialized_records = [WeighmentRecord(**record).dict() for record in records]
    return {"data": serialized_records, "count": len(serialized_records)}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

"""
Database optimization and indexing setup
Run this script to create indexes and optimize storage
"""
from motor.motor_asyncio import AsyncIOMotorClient
import asyncio
import os
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

async def setup_indexes():
    """Create database indexes for optimal query performance"""
    
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("Creating database indexes...")
    
    # Weighments collection indexes
    weighments = db.weighments
    
    # Index on ticket_no (for fast lookups - not unique since there might be duplicates)
    await weighments.create_index("ticket_no")
    print("✓ Created index on ticket_no")
    
    # Index on status (for filtering pending/completed)
    await weighments.create_index("status")
    print("✓ Created index on status")
    
    # Compound index on status + created_at (for dashboard queries)
    await weighments.create_index([("status", 1), ("created_at", -1)])
    print("✓ Created compound index on status + created_at")
    
    # Index on created_at (for date range queries)
    await weighments.create_index([("created_at", -1)])
    print("✓ Created index on created_at")
    
    # Index on vehicle_no (for vehicle history)
    await weighments.create_index("vehicle_no")
    print("✓ Created index on vehicle_no")
    
    # Index on commodity (for commodity-wise reports)
    await weighments.create_index("commodity")
    print("✓ Created index on commodity")
    
    # Compound index for reports (created_at + status + commodity)
    await weighments.create_index([
        ("created_at", -1),
        ("status", 1),
        ("commodity", 1)
    ])
    print("✓ Created compound index for reports")
    
    # Settings collection index
    settings = db.settings
    await settings.create_index("type", unique=True)
    print("✓ Created unique index on settings.type")
    
    # Create TTL index for old data cleanup (optional - 1 year retention)
    # Uncomment if you want automatic data cleanup
    # await weighments.create_index("created_at", expireAfterSeconds=31536000)
    # print("✓ Created TTL index (1 year retention)")
    
    print("\n✅ All indexes created successfully!")
    
    # Get collection stats
    stats = await weighments.index_information()
    print(f"\nTotal indexes on weighments: {len(stats)}")
    for index_name, index_info in stats.items():
        print(f"  - {index_name}: {index_info.get('key', [])}")
    
    client.close()

async def optimize_storage():
    """Run storage optimization commands"""
    
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("\nOptimizing storage...")
    
    # Compact collections to reclaim space
    try:
        await db.command("compact", "weighments", force=True)
        print("✓ Compacted weighments collection")
    except Exception as e:
        print(f"Note: Compact failed (may require admin): {e}")
    
    try:
        await db.command("compact", "settings", force=True)
        print("✓ Compacted settings collection")
    except Exception as e:
        print(f"Note: Compact failed (may require admin): {e}")
    
    client.close()

async def get_storage_stats():
    """Get current storage statistics"""
    
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    print("\n📊 Storage Statistics:")
    
    # Database stats
    db_stats = await db.command("dbStats")
    print(f"\nDatabase: {os.environ['DB_NAME']}")
    print(f"  Storage Size: {db_stats.get('dataSize', 0) / 1024:.2f} KB")
    print(f"  Index Size: {db_stats.get('indexSize', 0) / 1024:.2f} KB")
    print(f"  Total Size: {db_stats.get('storageSize', 0) / 1024:.2f} KB")
    
    # Collection stats
    collections = await db.list_collection_names()
    for coll_name in collections:
        stats = await db.command("collStats", coll_name)
        print(f"\nCollection: {coll_name}")
        print(f"  Documents: {stats.get('count', 0)}")
        print(f"  Size: {stats.get('size', 0) / 1024:.2f} KB")
        print(f"  Avg Doc Size: {stats.get('avgObjSize', 0):.2f} bytes")
        print(f"  Indexes: {stats.get('nindexes', 0)}")
    
    client.close()

async def cleanup_old_data(days: int = 365):
    """Clean up data older than specified days"""
    
    mongo_url = os.environ['MONGO_URL']
    client = AsyncIOMotorClient(mongo_url)
    db = client[os.environ['DB_NAME']]
    
    from datetime import datetime, timedelta
    
    cutoff_date = datetime.utcnow() - timedelta(days=days)
    
    print(f"\n🗑️  Cleaning up data older than {days} days ({cutoff_date.date()})...")
    
    result = await db.weighments.delete_many({
        'created_at': {'$lt': cutoff_date},
        'status': 'completed'  # Only delete completed records
    })
    
    print(f"✓ Deleted {result.deleted_count} old records")
    
    client.close()

if __name__ == "__main__":
    print("=" * 60)
    print("Mayuri Weighbridge - Database Optimization")
    print("=" * 60)
    
    # Run all optimization tasks
    asyncio.run(setup_indexes())
    asyncio.run(get_storage_stats())
    # asyncio.run(optimize_storage())  # Run if needed
    # asyncio.run(cleanup_old_data(365))  # Uncomment to clean old data
    
    print("\n✅ Database optimization complete!")

# Mayuri Weighbridge App - Product Requirements Document

## Overview
A comprehensive mobile weighbridge management system for recording vehicle weights, generating digital tickets, and managing weighment operations.

## Features Implemented

### 1. **Live Weight Reading System**
- Simulated weight sensor with realistic fluctuations
- Real-time weight display with stability indicator
- Zero, Tare, and Simulate controls
- Weight ranges: 2,000 - 25,000 kg

### 2. **Dual Weighment Flow**
- **New Entry (First Weighment)**:
  - Capture vehicle details
  - Record gross weight
  - Generate ticket number
  - Save as pending transaction
  
- **Complete (Second Weighment)**:
  - Lookup pending tickets
  - Capture tare weight
  - Auto-calculate net weight
  - Mark as completed

### 3. **Vehicle Details Management**
- Auto-generated ticket numbers (WB000001, WB000002...)
- Vehicle number input (uppercase)
- Commodity selection (15 types: Sand, Gravel, Coal, etc.)
- Party/Supplier information
- Destination tracking
- Tyre count (4-22 wheels + custom)
- Remarks field

### 4. **Tab Navigation**
- **Weigh**: Main weighment screen
- **Pending**: View and manage pending transactions
- **Reports**: Dashboard and analytics
- **Sync**: Cloud sync operations
- **Settings**: Company and system configuration

### 5. **Pending Transactions**
- List all pending weighments
- View gross weight and vehicle details
- Complete pending weighments
- Delete records
- Pull-to-refresh

### 6. **Reports & Analytics**
- Dashboard with real-time stats:
  - Today's trips count
  - Total net weight (tons)
  - Average net weight per trip
  - Pending count
- Filter by: All, Today, This Week
- Completed weighments list
- CSV export functionality

### 7. **Sync System**
- Push local records to server
- Pull records from server
- Sync status tracking
- Sync activity log
- Local/Remote record count
- Last sync timestamp

### 8. **Settings**
- **Company Information**:
  - Company name
  - Location/Address
  - Phone number
  - GST number
  
- **Weight Settings**:
  - Display unit (kg, Ton, Quintal, lbs)
  - Decimal places (0-3)
  
- **Ticket Settings**:
  - Starting ticket number
  - Auto-print on save toggle

### 9. **Backend API (FastAPI + MongoDB)**
- `POST /api/weighments` - Create weighment
- `GET /api/weighments` - List all weighments
- `GET /api/weighments/{id}` - Get by ID
- `GET /api/weighments/ticket/{ticket_no}` - Get by ticket
- `PUT /api/weighments/{id}/add-weighment` - Add weighment data
- `DELETE /api/weighments/{id}` - Delete weighment
- `GET /api/dashboard/stats` - Dashboard statistics
- `GET /api/reports/export` - CSV/JSON export
- `GET /api/settings` - Get company settings
- `PUT /api/settings` - Update settings
- `POST /api/sync/push` - Sync push
- `GET /api/sync/pull` - Sync pull

### 10. **UI/UX Features**
- Dark theme with teal accent (#4ecca3)
- Mobile-first responsive design
- Touch-friendly controls (44px+ tap targets)
- Pull-to-refresh support
- Loading states and activity indicators
- Form validation
- Confirmation dialogs
- Success/error alerts

## Technology Stack
- **Frontend**: Expo React Native, TypeScript, Expo Router
- **State Management**: Zustand
- **Navigation**: React Navigation (Tabs)
- **Backend**: FastAPI (Python)
- **Database**: MongoDB
- **Styling**: StyleSheet API (React Native)
- **Libraries**: 
  - expo-print (PDF generation)
  - expo-sharing (File sharing)
  - date-fns (Date formatting)
  - @shopify/flash-list (Performance lists)
  - expo-barcode-scanner (QR scanning - ready)
  - react-native-qrcode-svg (QR generation - ready)

## App Flow

### First Weighment (Gross)
1. Open app → Click "Get Started"
2. Fill vehicle details (vehicle no, commodity, party)
3. Wait for weight to stabilize
4. Click "SAVE FIRST WEIGHMENT"
5. Record saved as PENDING

### Second Weighment (Tare)
1. Go to "Pending" tab OR use "Complete" mode
2. Lookup ticket number
3. Vehicle re-enters scale
4. Wait for weight to stabilize
5. Click "COMPLETE WEIGHMENT"
6. Net weight calculated (Gross - Tare)
7. Record marked as COMPLETED

## Database Schema

### weighments Collection
```json
{
  "id": "uuid",
  "ticket_no": "WB000001",
  "vehicle_no": "MH12AB1234",
  "commodity": "Sand",
  "party_supplier": "ABC Suppliers",
  "destination": "Mumbai",
  "tyre_count": "10",
  "custom_tyre_count": null,
  "remarks": "Rush delivery",
  "weighments": [
    {
      "weighment_id": "W123456",
      "gross": 15000.50,
      "tare": 5000.25,
      "net": 10000.25
    }
  ],
  "total_net": 10000.25,
  "status": "completed",
  "first_weighment_time": "2025-07-27T10:30:00Z",
  "completion_time": "2025-07-27T11:15:00Z",
  "created_at": "2025-07-27T10:30:00Z",
  "updated_at": "2025-07-27T11:15:00Z"
}
```

### settings Collection
```json
{
  "type": "company",
  "company_name": "Mayuri Weigh Bridge",
  "location": "Industrial Area, Mumbai",
  "phone": "+91 1234567890",
  "gst_number": "27ABCDE1234F1Z5",
  "display_unit": "kg",
  "decimal_places": 2,
  "starting_ticket_no": 1,
  "auto_print": false
}
```

## Future Enhancements (Not Implemented)
- Actual Bluetooth/RS232 integration
- QR code scanning and generation
- Firebase/Supabase sync providers
- Multiple weighment entries per ticket
- User authentication
- Role-based access control
- Offline mode with local database
- Push notifications
- Backup & restore
- Print ticket templates

## Environment Variables
- `EXPO_PUBLIC_BACKEND_URL`: Backend API base URL
- `MONGO_URL`: MongoDB connection string
- `DB_NAME`: Database name

## Deployment
- Frontend: Expo tunnel (Mobile preview)
- Backend: Port 8001 with /api prefix
- Database: MongoDB on localhost:27017

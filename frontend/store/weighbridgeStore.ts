import { create } from 'zustand';

export interface Weighment {
  weighment_id: string;
  gross: number;
  tare: number;
  net: number;
}

export interface WeighmentRecord {
  id?: string;
  ticket_no: string;
  vehicle_no: string;
  commodity: string;
  party_supplier: string;
  destination: string;
  tyre_count: string;
  custom_tyre_count?: string;
  remarks?: string;
  weighments: Weighment[];
  total_net: number;
  status: 'pending' | 'completed';
  first_weighment_time?: string;
  completion_time?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CompanySettings {
  company_name: string;
  location: string;
  phone: string;
  gst_number: string;
  display_unit: string;
  decimal_places: number;
  starting_ticket_no: number;
  auto_print: boolean;
}

export interface DashboardStats {
  today_trips: number;
  today_total_net: number;
  avg_net_per_trip: number;
  pending_count: number;
}

interface WeighbridgeState {
  // Current weight reading
  currentWeight: number;
  isWeightStable: boolean;
  
  // Records
  records: WeighmentRecord[];
  pendingRecords: WeighmentRecord[];
  currentRecord: WeighmentRecord | null;
  
  // Dashboard
  stats: DashboardStats | null;
  
  // Settings
  settings: CompanySettings;
  
  // Actions
  setCurrentWeight: (weight: number) => void;
  setWeightStable: (stable: boolean) => void;
  setCurrentRecord: (record: WeighmentRecord | null) => void;
  addRecord: (record: WeighmentRecord) => void;
  updateRecord: (id: string, updates: Partial<WeighmentRecord>) => void;
  setRecords: (records: WeighmentRecord[]) => void;
  setPendingRecords: (records: WeighmentRecord[]) => void;
  setStats: (stats: DashboardStats) => void;
  setSettings: (settings: CompanySettings) => void;
  clearCurrentRecord: () => void;
}

export const useWeighbridgeStore = create<WeighbridgeState>((set) => ({
  currentWeight: 0,
  isWeightStable: false,
  records: [],
  pendingRecords: [],
  currentRecord: null,
  stats: null,
  settings: {
    company_name: 'Mayuri Weigh Bridge',
    location: '',
    phone: '',
    gst_number: '',
    display_unit: 'kg',
    decimal_places: 2,
    starting_ticket_no: 1,
    auto_print: false,
  },
  
  setCurrentWeight: (weight) => set({ currentWeight: weight }),
  setWeightStable: (stable) => set({ isWeightStable: stable }),
  setCurrentRecord: (record) => set({ currentRecord: record }),
  addRecord: (record) => set((state) => ({ 
    records: [record, ...state.records] 
  })),
  updateRecord: (id, updates) => set((state) => ({
    records: state.records.map(r => r.id === id ? { ...r, ...updates } : r)
  })),
  setRecords: (records) => set({ records }),
  setPendingRecords: (records) => set({ pendingRecords: records }),
  setStats: (stats) => set({ stats }),
  setSettings: (settings) => set({ settings }),
  clearCurrentRecord: () => set({ currentRecord: null, currentWeight: 0 }),
}));

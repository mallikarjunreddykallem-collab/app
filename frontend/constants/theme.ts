// App-wide constants
export const COLORS = {
  background: '#0f0f1e',
  surface: '#1a1a2e',
  border: '#16213e',
  primary: '#4ecca3',
  text: '#fff',
  textSecondary: '#cbd5e1',
  textMuted: '#94a3b8',
  textDisabled: '#64748b',
  error: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
  success: '#10b981',
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const FONT_SIZES = {
  xs: 10,
  sm: 12,
  md: 14,
  lg: 16,
  xl: 18,
  xxl: 20,
  xxxl: 24,
  huge: 32,
} as const;

export const BORDER_RADIUS = {
  sm: 8,
  md: 10,
  lg: 12,
  xl: 16,
} as const;

export const COMMODITIES = [
  'Sand', 'Gravel', 'Coal', 'Iron Ore', 'Wheat', 'Rice', 'Sugar',
  'Cement', 'Steel', 'Cotton', 'Limestone', 'Fly Ash', 'Scrap Metal',
  'Fertilizer', 'Salt'
] as const;

export const TYRE_COUNTS = [
  { label: 'Select...', value: '' },
  { label: '4 – Light Vehicle', value: '4' },
  { label: '6 – Small Truck', value: '6' },
  { label: '10 – Medium Truck', value: '10' },
  { label: '12 – Large Truck', value: '12' },
  { label: '14 – Heavy Truck', value: '14' },
  { label: '16 – Trailer', value: '16' },
  { label: '18 – Semi Trailer', value: '18' },
  { label: '22 – Heavy Trailer', value: '22' },
  { label: 'Other', value: 'other' },
] as const;

export const TOUCH_TARGET_MIN = 44;

export const API_DEBOUNCE_MS = 500;
export const WEIGHT_UPDATE_INTERVAL = 500;
export const WEIGHT_RANGE_MIN = 2000;
export const WEIGHT_RANGE_MAX = 25000;

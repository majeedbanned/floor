// Barometer configuration
export const BAROMETER_CONFIG = {
  // Sampling rate in milliseconds (500ms = 2Hz)
  SAMPLE_INTERVAL: 500,
  
  // Number of readings to average for smoothing
  SMOOTHING_WINDOW: 5,
  
  // Typical pressure difference per floor (hPa)
  // Approximately 0.12 hPa per meter, average floor height ~3m = ~0.36 hPa
  // Using a range to account for building variations
  PRESSURE_PER_FLOOR_MIN: 0.10,
  PRESSURE_PER_FLOOR_MAX: 0.50,
  PRESSURE_PER_FLOOR_DEFAULT: 0.30,
};

// Calibration configuration
export const CALIBRATION_CONFIG = {
  // Minimum number of samples required for calibration
  MIN_SAMPLES: 10,
  
  // Recommended number of samples
  RECOMMENDED_SAMPLES: 20,
  
  // Maximum number of samples to store
  MAX_SAMPLES: 50,
  
  // Duration to capture samples (ms)
  CAPTURE_DURATION: 30000, // 30 seconds
  
  // Wait time before starting capture (ms) - for pressure to stabilize
  STABILIZATION_TIME: 5000, // 5 seconds
  
  // Maximum allowed standard deviation for valid calibration (hPa)
  MAX_STD_DEVIATION: 0.15,
};

// Floor detection configuration
export const DETECTION_CONFIG = {
  // Confidence threshold for floor detection (0-100)
  HIGH_CONFIDENCE_THRESHOLD: 80,
  MEDIUM_CONFIDENCE_THRESHOLD: 50,
  LOW_CONFIDENCE_THRESHOLD: 25,
  
  // Maximum pressure difference to consider a floor match (hPa)
  MAX_FLOOR_MATCH_DIFFERENCE: 0.20,
  
  // How often to update floor detection (ms)
  DETECTION_INTERVAL: 1000,
  
  // Number of consecutive readings required to confirm floor change
  FLOOR_CHANGE_CONFIRMATION: 3,
};

// Storage keys
export const STORAGE_KEYS = {
  BUILDINGS: '@floordetect/buildings',
  FLOORS: '@floordetect/floors',
  CALIBRATION_HISTORY: '@floordetect/calibration_history',
  CURRENT_BUILDING: '@floordetect/current_building',
  DETECTION_HISTORY: '@floordetect/detection_history',
  SETTINGS: '@floordetect/settings',
};

// App theme colors
export const COLORS = {
  primary: '#2563EB', // Blue 600
  primaryLight: '#3B82F6', // Blue 500
  primaryDark: '#1D4ED8', // Blue 700
  secondary: '#059669', // Emerald 600
  secondaryLight: '#10B981', // Emerald 500
  success: '#16A34A', // Green 600
  warning: '#D97706', // Amber 600
  error: '#DC2626', // Red 600
  
  background: '#F8FAFC', // Slate 50
  surface: '#FFFFFF',
  surfaceSecondary: '#F1F5F9', // Slate 100
  
  text: '#0F172A', // Slate 900
  textSecondary: '#475569', // Slate 600
  textMuted: '#94A3B8', // Slate 400
  
  border: '#E2E8F0', // Slate 200
  borderLight: '#F1F5F9', // Slate 100
  
  // Status colors
  calibrated: '#16A34A',
  uncalibrated: '#D97706',
  inactive: '#94A3B8',
  
  // Confidence level colors
  highConfidence: '#16A34A', // Green
  mediumConfidence: '#D97706', // Amber
  lowConfidence: '#DC2626', // Red
};

// Typography
export const TYPOGRAPHY = {
  fontSizes: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 30,
    '4xl': 36,
  },
  fontWeights: {
    normal: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
  },
};

// Spacing
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 48,
};


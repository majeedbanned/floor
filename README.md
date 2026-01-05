# FloorDetect - Indoor Floor Detection System

A React Native application that determines which floor a user is on in multi-story buildings using barometric pressure sensors.

## Features

### Main Detection App
- Real-time floor detection using barometric pressure
- Building selection with readiness indicators
- Floor display with confidence levels
- Live pressure chart visualization
- Detection history tracking

### Calibration App (for Field Agents)
- Building management (create, edit, delete)
- Floor-by-floor calibration workflow
- Real-time pressure capture with stability indicators
- **Test mode** to verify calibration accuracy
- Calibration progress tracking

## How It Works

### Barometric Pressure Floor Detection

Modern smartphones have barometric pressure sensors that can detect pressure differences between floors. Each floor typically has a pressure difference of approximately 0.1-0.3 hPa (depending on building height and atmospheric conditions).

The app:
1. Captures reference pressure values for each floor during calibration
2. Uses the ground floor as a reference point
3. Calculates relative pressure differences to determine current floor
4. Applies smoothing/filtering to handle temporary fluctuations

## Getting Started

### Prerequisites
- Node.js 16+
- npm or yarn
- Expo CLI (`npm install -g expo-cli`)
- Physical device with barometer sensor (iOS or Android)

### Installation

```bash
# Navigate to project directory
cd floordetect

# Install dependencies
npm install

# Start the development server
npm start

# Or run on specific platform
npm run android
npm run ios
```

## Usage

### Calibration Workflow

1. **Add a Building**
   - Go to the "Calibrate" tab
   - Tap the + button to add a new building
   - Enter building name, address, and number of floors

2. **Calibrate Each Floor**
   - Tap on a building to see floor details
   - For each floor:
     - Go to that floor physically
     - Stand still and wait for readings to stabilize
     - Tap "Calibrate" on the floor
     - Wait for pressure capture (20+ samples)
     - Save the calibration

3. **Important**: Always calibrate the ground floor first!

4. **Test Calibration**
   - After calibrating at least 2 floors (including ground)
   - Tap "Test Floor Detection"
   - Walk to different floors and verify detection accuracy

### Using Floor Detection

1. Go to the "Detect" tab
2. Select a calibrated building
3. Tap "Start Detection"
4. The app will show your current floor in real-time

## Project Structure

```
floordetect/
├── src/
│   ├── app/                    # Main detection app
│   │   ├── screens/            # HomeScreen, BuildingSelect, History
│   │   └── components/         # FloorDisplay, PressureChart
│   │
│   ├── calibration/            # Calibration app
│   │   ├── screens/            # BuildingList, FloorCalibration, Test
│   │   ├── components/         # PressureCapture, CalibrationStatus
│   │   └── services/           # CalibrationService
│   │
│   ├── shared/
│   │   ├── types/              # TypeScript interfaces
│   │   ├── services/           # BarometerService, FloorDetector, Storage
│   │   ├── utils/              # Pressure calculations
│   │   └── constants/          # Configuration
│   │
│   └── navigation/             # App & Calibration navigators
│
├── App.tsx                     # Root component
└── package.json
```

## Configuration

Key settings in `src/shared/constants/config.ts`:

```typescript
// Barometer sampling
SAMPLE_INTERVAL: 500        // ms between readings
SMOOTHING_WINDOW: 5         // readings to average

// Calibration
MIN_SAMPLES: 10             // minimum for valid calibration
RECOMMENDED_SAMPLES: 20     // suggested sample count
MAX_STD_DEVIATION: 0.15     // hPa - for stable readings

// Detection
HIGH_CONFIDENCE_THRESHOLD: 80
FLOOR_CHANGE_CONFIRMATION: 3  // consecutive readings needed
```

## Calibration Best Practices

1. **Stand Still**: Don't move during calibration
2. **Wait for Stability**: Let readings stabilize (30+ seconds)
3. **Avoid**: Open windows, HVAC vents, elevators
4. **Ground Floor First**: Always calibrate ground floor first
5. **Multiple Samples**: More samples = better accuracy
6. **Test Often**: Verify detection after calibrating

## Accuracy Considerations

- **Weather**: Absolute pressure changes with weather, but relative differences remain stable
- **Building Variations**: Some buildings have irregular floor heights
- **Device Differences**: Sensor accuracy varies by device
- **Recalibration**: May be needed if building structure changes

## Dependencies

- `expo-sensors` - Barometer access
- `@react-native-async-storage/async-storage` - Local storage
- `@react-navigation/native` - Navigation
- `@react-navigation/native-stack` - Stack navigation
- `@react-navigation/bottom-tabs` - Tab navigation
- `react-native-safe-area-context` - Safe area handling
- `react-native-screens` - Native screens
- `uuid` - Unique ID generation

## License

MIT


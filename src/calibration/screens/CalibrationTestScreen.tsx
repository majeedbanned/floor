import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Building, Floor, FloorDetectionResult, CalibrationTestResult } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { FloorDetector } from '../../shared/services/FloorDetector';
import { BarometerService } from '../../shared/services/BarometerService';
import { FloorDisplay } from '../../app/components/FloorDisplay';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';
import { CalibrationStackParamList } from '../../navigation/CalibrationNavigator';

type NavigationProp = NativeStackNavigationProp<CalibrationStackParamList, 'CalibrationTest'>;
type RouteProps = RouteProp<CalibrationStackParamList, 'CalibrationTest'>;

export const CalibrationTestScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { buildingId } = route.params;

  const [building, setBuilding] = useState<Building | null>(null);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionResult, setDetectionResult] = useState<FloorDetectionResult | null>(null);
  const [testResults, setTestResults] = useState<CalibrationTestResult[]>([]);
  const [selectedActualFloor, setSelectedActualFloor] = useState<Floor | null>(null);

  useEffect(() => {
    const loadData = async () => {
      const buildingData = await StorageService.getBuildingById(buildingId);
      const floorsData = await StorageService.getFloorsByBuildingId(buildingId);
      setBuilding(buildingData);
      setFloors(floorsData.filter(f => f.isCalibrated));
    };
    loadData();
  }, [buildingId]);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const startDetection = async () => {
      const initialized = await FloorDetector.initialize(buildingId);
      if (!initialized) {
        Alert.alert('Error', 'Failed to initialize floor detector');
        return;
      }

      const started = await FloorDetector.start();
      if (started) {
        setIsDetecting(true);
        unsubscribe = FloorDetector.subscribe((result) => {
          setDetectionResult(result);
        });
      }
    };

    startDetection();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
      FloorDetector.stop();
      setIsDetecting(false);
    };
  }, [buildingId]);

  const handleMarkActualFloor = (floor: Floor) => {
    setSelectedActualFloor(floor);
  };

  const handleRecordTestResult = () => {
    if (!selectedActualFloor || !detectionResult) {
      Alert.alert('Error', 'Please select the actual floor and wait for detection');
      return;
    }

    const testResult: CalibrationTestResult = {
      actualFloor: selectedActualFloor,
      detectedFloor: detectionResult.floor,
      isCorrect: detectionResult.floor?.id === selectedActualFloor.id,
      confidence: detectionResult.confidence,
      currentPressure: detectionResult.currentPressure,
      timestamp: new Date(),
    };

    setTestResults((prev) => [testResult, ...prev]);
    setSelectedActualFloor(null);

    // Provide feedback
    if (testResult.isCorrect) {
      Alert.alert('✓ Correct!', `Detection accuracy: ${testResult.confidence.toFixed(0)}%`);
    } else {
      Alert.alert(
        '✗ Incorrect',
        `Expected: ${testResult.actualFloor.label}\nDetected: ${testResult.detectedFloor?.label || 'Unknown'}`
      );
    }
  };

  const accuracy = testResults.length > 0
    ? (testResults.filter(r => r.isCorrect).length / testResults.length) * 100
    : 0;

  const avgConfidence = testResults.length > 0
    ? testResults.reduce((sum, r) => sum + r.confidence, 0) / testResults.length
    : 0;

  if (!building) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Detection Display */}
      <FloorDisplay
        result={detectionResult}
        buildingName={building.name}
        isDetecting={isDetecting}
      />

      {/* Floor Selection */}
      <View style={styles.selectionContainer}>
        <Text style={styles.selectionTitle}>Select Your Actual Floor:</Text>
        <Text style={styles.selectionSubtitle}>
          Stand on a floor, select it below, then tap "Record Result"
        </Text>
        
        <View style={styles.floorGrid}>
          {floors.map((floor) => (
            <TouchableOpacity
              key={floor.id}
              style={[
                styles.floorButton,
                selectedActualFloor?.id === floor.id && styles.floorButtonSelected,
              ]}
              onPress={() => handleMarkActualFloor(floor)}
            >
              <Text
                style={[
                  styles.floorButtonText,
                  selectedActualFloor?.id === floor.id && styles.floorButtonTextSelected,
                ]}
              >
                {floor.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[
            styles.recordButton,
            (!selectedActualFloor || !detectionResult) && styles.recordButtonDisabled,
          ]}
          onPress={handleRecordTestResult}
          disabled={!selectedActualFloor || !detectionResult}
        >
          <Text style={styles.recordButtonText}>Record Result</Text>
        </TouchableOpacity>
      </View>

      {/* Test Statistics */}
      {testResults.length > 0 && (
        <View style={styles.statsContainer}>
          <Text style={styles.statsTitle}>Test Results</Text>
          
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{testResults.length}</Text>
              <Text style={styles.statLabel}>Tests</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={[styles.statValue, accuracy >= 80 ? styles.statGood : styles.statBad]}>
                {accuracy.toFixed(0)}%
              </Text>
              <Text style={styles.statLabel}>Accuracy</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{avgConfidence.toFixed(0)}%</Text>
              <Text style={styles.statLabel}>Avg Confidence</Text>
            </View>
          </View>

          {/* Recent Results */}
          <View style={styles.resultsHistory}>
            <Text style={styles.historyTitle}>Recent Tests:</Text>
            {testResults.slice(0, 5).map((result, index) => (
              <View key={index} style={styles.resultItem}>
                <View
                  style={[
                    styles.resultIndicator,
                    result.isCorrect ? styles.resultCorrect : styles.resultIncorrect,
                  ]}
                />
                <View style={styles.resultInfo}>
                  <Text style={styles.resultText}>
                    Actual: {result.actualFloor.label}
                  </Text>
                  <Text style={styles.resultTextSecondary}>
                    Detected: {result.detectedFloor?.label || 'None'} ({result.confidence.toFixed(0)}%)
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* Clear Results */}
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => setTestResults([])}
          >
            <Text style={styles.clearButtonText}>Clear Results</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Recommendations */}
      {testResults.length >= 5 && (
        <View style={styles.recommendationsContainer}>
          <Text style={styles.recommendationsTitle}>Recommendations</Text>
          {accuracy < 70 && (
            <Text style={styles.recommendationText}>
              • Accuracy is below 70%. Consider recalibrating floors with incorrect detections.
            </Text>
          )}
          {avgConfidence < 50 && (
            <Text style={styles.recommendationText}>
              • Average confidence is low. Ensure calibration was done while standing still.
            </Text>
          )}
          {accuracy >= 80 && avgConfidence >= 60 && (
            <Text style={styles.recommendationSuccess}>
              ✓ Calibration quality looks good! Floor detection is ready to use.
            </Text>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.md,
    paddingBottom: SPACING['2xl'],
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.textSecondary,
  },
  selectionContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  selectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  selectionSubtitle: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  floorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  floorButton: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceSecondary,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  floorButtonSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '10',
  },
  floorButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  floorButtonTextSelected: {
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  recordButton: {
    backgroundColor: COLORS.secondary,
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
  },
  recordButtonDisabled: {
    backgroundColor: COLORS.textMuted,
  },
  recordButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.surface,
  },
  statsContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  statsTitle: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  statsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    padding: SPACING.md,
    alignItems: 'center',
  },
  statValue: {
    fontSize: TYPOGRAPHY.fontSizes['2xl'],
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  statGood: {
    color: COLORS.success,
  },
  statBad: {
    color: COLORS.error,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  resultsHistory: {
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  historyTitle: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SPACING.sm,
  },
  resultIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: SPACING.sm,
  },
  resultCorrect: {
    backgroundColor: COLORS.success,
  },
  resultIncorrect: {
    backgroundColor: COLORS.error,
  },
  resultInfo: {
    flex: 1,
  },
  resultText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.text,
  },
  resultTextSecondary: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  clearButton: {
    marginTop: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  clearButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  recommendationsContainer: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  recommendationsTitle: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  recommendationText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.warning,
    marginBottom: SPACING.xs,
  },
  recommendationSuccess: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.success,
  },
});


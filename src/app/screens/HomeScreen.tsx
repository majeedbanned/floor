import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { Building, FloorDetectionResult } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { FloorDetector } from '../../shared/services/FloorDetector';
import { BarometerService } from '../../shared/services/BarometerService';
import { FloorDisplay } from '../components/FloorDisplay';
import { PressureChart } from '../components/PressureChart';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';
import { AppTabParamList, AppStackParamList } from '../../navigation/AppNavigator';

type NavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList, 'Home'>,
  NativeStackNavigationProp<AppStackParamList>
>;

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [currentBuilding, setCurrentBuilding] = useState<Building | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectionResult, setDetectionResult] = useState<FloorDetectionResult | null>(null);
  const [isBarometerAvailable, setIsBarometerAvailable] = useState(true);

  const loadCurrentBuilding = useCallback(async () => {
    const buildingId = await StorageService.getCurrentBuildingId();
    if (buildingId) {
      const building = await StorageService.getBuildingById(buildingId);
      setCurrentBuilding(building);
      return building;
    }
    return null;
  }, []);

  const startDetection = useCallback(async (buildingId: string) => {
    try {
      const initialized = await FloorDetector.initialize(buildingId);
      if (!initialized) {
        Alert.alert('Error', 'Failed to initialize floor detector. Please check calibration.');
        return;
      }

      const readiness = await FloorDetector.checkBuildingReadiness(buildingId);
      if (!readiness.isReady) {
        Alert.alert(
          'Building Not Ready',
          `This building needs more calibration.\n\nGround floor: ${readiness.hasGroundFloor ? '✓' : '✗'}\nCalibrated floors: ${readiness.calibratedFloors}/${readiness.totalFloors}`,
          [{ text: 'OK' }]
        );
        return;
      }

      const started = await FloorDetector.start();
      if (started) {
        setIsDetecting(true);
        FloorDetector.subscribe((result) => {
          setDetectionResult(result);
          
          // Save to history
          if (result.floor && currentBuilding) {
            StorageService.saveDetectionEntry({
              buildingId: currentBuilding.id,
              buildingName: currentBuilding.name,
              floorId: result.floor.id,
              floorLabel: result.floor.label,
              floorNumber: result.floor.floorNumber,
              confidence: result.confidence,
              pressure: result.currentPressure,
              timestamp: new Date(),
            });
          }
        });
      }
    } catch (error) {
      console.error('Error starting detection:', error);
    }
  }, [currentBuilding]);

  const stopDetection = useCallback(() => {
    FloorDetector.stop();
    setIsDetecting(false);
    setDetectionResult(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      const init = async () => {
        const available = await BarometerService.checkAvailability();
        setIsBarometerAvailable(available);

        const building = await loadCurrentBuilding();
        if (building && !isDetecting) {
          // Auto-start detection when building is selected
          // await startDetection(building.id);
        }
      };

      init();

      return () => {
        // Don't stop detection when losing focus (just unmounting)
      };
    }, [loadCurrentBuilding])
  );

  // Clean up on unmount
  useEffect(() => {
    return () => {
      stopDetection();
    };
  }, [stopDetection]);

  const handleSelectBuilding = () => {
    navigation.navigate('BuildingSelect');
  };

  const handleToggleDetection = async () => {
    if (isDetecting) {
      stopDetection();
    } else if (currentBuilding) {
      await startDetection(currentBuilding.id);
    } else {
      Alert.alert('No Building Selected', 'Please select a building first.', [
        { text: 'Select Building', onPress: handleSelectBuilding },
        { text: 'Cancel', style: 'cancel' },
      ]);
    }
  };

  if (!isBarometerAvailable) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Barometer Not Available</Text>
          <Text style={styles.errorText}>
            This device does not have a barometric pressure sensor.
            Floor detection requires a barometer to measure atmospheric pressure changes.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Building Selector */}
      <TouchableOpacity
        style={styles.buildingSelector}
        onPress={handleSelectBuilding}
      >
        {currentBuilding ? (
          <>
            <View style={styles.buildingInfo}>
              <Text style={styles.buildingLabel}>Current Building</Text>
              <Text style={styles.buildingName}>{currentBuilding.name}</Text>
            </View>
            <Text style={styles.changeText}>Change</Text>
          </>
        ) : (
          <View style={styles.noBuildingContainer}>
            <Text style={styles.noBuildingText}>Select a Building</Text>
            <Text style={styles.noBuildingSubtext}>
              Tap to choose a calibrated building
            </Text>
          </View>
        )}
      </TouchableOpacity>

      {/* Floor Display */}
      <FloorDisplay
        result={detectionResult}
        buildingName={currentBuilding?.name}
        isDetecting={isDetecting}
      />

      {/* Detection Toggle */}
      <TouchableOpacity
        style={[
          styles.detectionButton,
          isDetecting ? styles.stopButton : styles.startButton,
          !currentBuilding && styles.buttonDisabled,
        ]}
        onPress={handleToggleDetection}
        disabled={!currentBuilding}
      >
        <Text style={styles.detectionButtonText}>
          {isDetecting ? 'Stop Detection' : 'Start Detection'}
        </Text>
      </TouchableOpacity>

      {/* Pressure Chart */}
      {isDetecting && (
        <View style={styles.chartContainer}>
          <PressureChart maxPoints={30} height={150} />
        </View>
      )}

      {/* Quick Actions */}
      {!currentBuilding && (
        <View style={styles.quickActions}>
          <Text style={styles.quickActionsTitle}>Get Started</Text>
          <Text style={styles.quickActionsText}>
            1. Go to the Calibrate tab to add and calibrate buildings
          </Text>
          <Text style={styles.quickActionsText}>
            2. Select a building from the list above
          </Text>
          <Text style={styles.quickActionsText}>
            3. Tap "Start Detection" to begin floor detection
          </Text>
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
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  errorIcon: {
    fontSize: 64,
    marginBottom: SPACING.md,
  },
  errorTitle: {
    fontSize: TYPOGRAPHY.fontSizes.xl,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.error,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  errorText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
  buildingSelector: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  buildingInfo: {
    flex: 1,
  },
  buildingLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  buildingName: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
  },
  changeText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.primary,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  noBuildingContainer: {
    flex: 1,
    alignItems: 'center',
  },
  noBuildingText: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.primary,
  },
  noBuildingSubtext: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  detectionButton: {
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: SPACING.md,
  },
  startButton: {
    backgroundColor: COLORS.primary,
  },
  stopButton: {
    backgroundColor: COLORS.error,
  },
  buttonDisabled: {
    backgroundColor: COLORS.textMuted,
  },
  detectionButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.surface,
  },
  chartContainer: {
    marginTop: SPACING.md,
  },
  quickActions: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.lg,
  },
  quickActionsTitle: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  quickActionsText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    lineHeight: 20,
  },
});


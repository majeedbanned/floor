import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  BackHandler,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Floor, Building, CalibrationSession } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { CalibrationService } from '../services/CalibrationService';
import { PressureCapture } from '../components/PressureCapture';
import { COLORS, TYPOGRAPHY, SPACING, CALIBRATION_CONFIG } from '../../shared/constants/config';
import { CalibrationStackParamList } from '../../navigation/CalibrationNavigator';

type NavigationProp = NativeStackNavigationProp<CalibrationStackParamList, 'FloorCalibration'>;
type RouteProps = RouteProp<CalibrationStackParamList, 'FloorCalibration'>;

export const FloorCalibrationScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { buildingId, floorId } = route.params;

  const [building, setBuilding] = useState<Building | null>(null);
  const [floor, setFloor] = useState<Floor | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [samplesCollected, setSamplesCollected] = useState(0);
  const [isStable, setIsStable] = useState(false);

  useEffect(() => {
    const loadData = async () => {
      const buildingData = await StorageService.getBuildingById(buildingId);
      const floorData = await StorageService.getFloorById(floorId);
      setBuilding(buildingData);
      setFloor(floorData);
    };
    loadData();
  }, [buildingId, floorId]);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    if (isCapturing) {
      unsubscribe = CalibrationService.subscribeToStatus((status) => {
        setSamplesCollected(status.samplesCollected);
        setIsStable(status.isStable);
      });
    }

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [isCapturing]);

  // Handle back button during calibration
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (isCapturing) {
        Alert.alert(
          'Cancel Calibration?',
          'Are you sure you want to cancel the calibration in progress?',
          [
            { text: 'No', style: 'cancel' },
            {
              text: 'Yes',
              style: 'destructive',
              onPress: () => {
                CalibrationService.cancelCalibration();
                setIsCapturing(false);
                navigation.goBack();
              },
            },
          ]
        );
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [isCapturing, navigation]);

  const handleStartCapture = async () => {
    const started = await CalibrationService.startCalibration(buildingId, floorId);
    if (started) {
      setIsCapturing(true);
      setSamplesCollected(0);
    } else {
      Alert.alert(
        'Error',
        'Failed to start calibration. Please make sure the barometer is available.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleStopCapture = async () => {
    const session = await CalibrationService.finishCalibration();
    setIsCapturing(false);

    if (session) {
      if (session.isSuccessful) {
        Alert.alert(
          'Calibration Complete',
          `Successfully calibrated ${floor?.label}\n\nAverage Pressure: ${session.averagePressure.toFixed(2)} hPa\nStd Deviation: ${session.standardDeviation.toFixed(3)} hPa`,
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      } else {
        Alert.alert(
          'Calibration Warning',
          `The readings were not very stable (std deviation: ${session.standardDeviation.toFixed(3)} hPa).\n\nThe data was saved but you may want to recalibrate for better accuracy.`,
          [
            { text: 'Recalibrate', onPress: () => setSamplesCollected(0) },
            { text: 'Keep Data', onPress: () => navigation.goBack() },
          ]
        );
      }
    } else {
      Alert.alert(
        'Calibration Failed',
        'Not enough samples were collected or an error occurred. Please try again.',
        [{ text: 'OK' }]
      );
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Calibration?',
      'Are you sure you want to cancel? All captured data will be lost.',
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Yes',
          style: 'destructive',
          onPress: () => {
            CalibrationService.cancelCalibration();
            setIsCapturing(false);
            setSamplesCollected(0);
          },
        },
      ]
    );
  };

  if (!building || !floor) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header Info */}
      <View style={styles.header}>
        <Text style={styles.buildingName}>{building.name}</Text>
        <Text style={styles.floorName}>{floor.label}</Text>
        {floor.isCalibrated && (
          <View style={styles.recalibrateBadge}>
            <Text style={styles.recalibrateText}>Recalibrating</Text>
          </View>
        )}
      </View>

      {/* Pressure Capture Component */}
      <PressureCapture
        isCapturing={isCapturing}
        samplesCollected={samplesCollected}
        requiredSamples={CALIBRATION_CONFIG.RECOMMENDED_SAMPLES}
        isStable={isStable}
        onStartCapture={handleStartCapture}
        onStopCapture={handleStopCapture}
        onCancel={isCapturing ? handleCancel : undefined}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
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
  header: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  buildingName: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  floorName: {
    fontSize: TYPOGRAPHY.fontSizes.xl,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  recalibrateBadge: {
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    backgroundColor: COLORS.warning + '20',
    borderRadius: 12,
  },
  recalibrateText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.warning,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
});


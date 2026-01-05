import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Building, Floor, CalibrationProgress } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { CalibrationService } from '../services/CalibrationService';
import { CalibrationStatus } from '../components/CalibrationStatus';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';
import { CalibrationStackParamList } from '../../navigation/CalibrationNavigator';

type NavigationProp = NativeStackNavigationProp<CalibrationStackParamList, 'BuildingDetail'>;
type RouteProps = RouteProp<CalibrationStackParamList, 'BuildingDetail'>;

export const BuildingDetailScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RouteProps>();
  const { buildingId } = route.params;

  const [building, setBuilding] = useState<Building | null>(null);
  const [floors, setFloors] = useState<Floor[]>([]);
  const [progress, setProgress] = useState<CalibrationProgress | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const buildingData = await StorageService.getBuildingById(buildingId);
      const floorsData = await StorageService.getFloorsByBuildingId(buildingId);
      const progressData = await CalibrationService.getCalibrationProgress(buildingId);

      setBuilding(buildingData);
      setFloors(floorsData);
      setProgress(progressData);
    } catch (error) {
      console.error('Error loading building data:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, [buildingId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadData();
    });
    return unsubscribe;
  }, [navigation, loadData]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadData();
  };

  const handleCalibrateFloor = (floor: Floor) => {
    navigation.navigate('FloorCalibration', {
      buildingId,
      floorId: floor.id,
    });
  };

  const handleRecalibrateFloor = (floor: Floor) => {
    Alert.alert(
      'Recalibrate Floor',
      `Are you sure you want to recalibrate "${floor.label}"? This will overwrite the existing calibration data.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Recalibrate',
          onPress: () => {
            navigation.navigate('FloorCalibration', {
              buildingId,
              floorId: floor.id,
            });
          },
        },
      ]
    );
  };

  const handleTestCalibration = () => {
    if (!progress || progress.calibratedFloors < 2) {
      Alert.alert(
        'Cannot Test',
        'You need to calibrate at least 2 floors before testing. Make sure to include the ground floor.',
        [{ text: 'OK' }]
      );
      return;
    }

    navigation.navigate('CalibrationTest', { buildingId });
  };

  if (!building || !progress) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
      }
    >
      {/* Building Info */}
      <View style={styles.infoCard}>
        <Text style={styles.buildingName}>{building.name}</Text>
        {building.address && (
          <Text style={styles.buildingAddress}>{building.address}</Text>
        )}
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Total Floors:</Text>
          <Text style={styles.infoValue}>{building.totalFloors}</Text>
        </View>
        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>Ground Floor:</Text>
          <Text style={styles.infoValue}>Floor {building.groundFloorNumber}</Text>
        </View>
      </View>

      {/* Calibration Status */}
      <CalibrationStatus
        progress={progress}
        floors={floors}
        onCalibrateFloor={handleCalibrateFloor}
        onRecalibrateFloor={handleRecalibrateFloor}
      />

      {/* Test Button */}
      <TouchableOpacity
        style={[
          styles.testButton,
          progress.calibratedFloors < 2 && styles.testButtonDisabled,
        ]}
        onPress={handleTestCalibration}
        disabled={progress.calibratedFloors < 2}
      >
        <Text style={styles.testButtonText}>Test Floor Detection</Text>
        <Text style={styles.testButtonSubtext}>
          Verify calibration accuracy in real-time
        </Text>
      </TouchableOpacity>

      {/* Calibration Tips */}
      <View style={styles.tipsContainer}>
        <Text style={styles.tipsTitle}>Calibration Tips</Text>
        <View style={styles.tipItem}>
          <Text style={styles.tipNumber}>1</Text>
          <Text style={styles.tipText}>
            Always calibrate the ground floor first as it serves as the reference point
          </Text>
        </View>
        <View style={styles.tipItem}>
          <Text style={styles.tipNumber}>2</Text>
          <Text style={styles.tipText}>
            Stand still for at least 30 seconds before and during capture
          </Text>
        </View>
        <View style={styles.tipItem}>
          <Text style={styles.tipNumber}>3</Text>
          <Text style={styles.tipText}>
            Avoid capturing while near open windows or HVAC vents
          </Text>
        </View>
        <View style={styles.tipItem}>
          <Text style={styles.tipNumber}>4</Text>
          <Text style={styles.tipText}>
            Test the calibration after completing all floors
          </Text>
        </View>
      </View>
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
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  buildingName: {
    fontSize: TYPOGRAPHY.fontSizes['2xl'],
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  buildingAddress: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.xs,
  },
  infoLabel: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  infoValue: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
  testButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: 12,
    padding: SPACING.md,
    alignItems: 'center',
    marginTop: SPACING.lg,
    marginBottom: SPACING.md,
  },
  testButtonDisabled: {
    backgroundColor: COLORS.textMuted,
  },
  testButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.surface,
  },
  testButtonSubtext: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.surface,
    opacity: 0.8,
    marginTop: SPACING.xs,
  },
  tipsContainer: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    padding: SPACING.md,
    marginTop: SPACING.md,
  },
  tipsTitle: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.md,
  },
  tipItem: {
    flexDirection: 'row',
    marginBottom: SPACING.sm,
  },
  tipNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    color: COLORS.surface,
    textAlign: 'center',
    lineHeight: 24,
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    marginRight: SPACING.sm,
  },
  tipText: {
    flex: 1,
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
});


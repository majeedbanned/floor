import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Building, CalibrationProgress } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { CalibrationService } from '../../calibration/services/CalibrationService';
import { FloorDetector } from '../../shared/services/FloorDetector';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';
import { AppStackParamList } from '../../navigation/AppNavigator';

type NavigationProp = NativeStackNavigationProp<AppStackParamList, 'BuildingSelect'>;

export const BuildingSelectScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingProgress, setBuildingProgress] = useState<Map<string, CalibrationProgress>>(new Map());
  const [buildingReadiness, setBuildingReadiness] = useState<Map<string, boolean>>(new Map());
  const [currentBuildingId, setCurrentBuildingId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadBuildings = useCallback(async () => {
    try {
      const data = await StorageService.getBuildings();
      setBuildings(data);

      const currentId = await StorageService.getCurrentBuildingId();
      setCurrentBuildingId(currentId);

      // Load progress and readiness for each building
      const progressMap = new Map<string, CalibrationProgress>();
      const readinessMap = new Map<string, boolean>();

      for (const building of data) {
        const progress = await CalibrationService.getCalibrationProgress(building.id);
        progressMap.set(building.id, progress);

        const readiness = await FloorDetector.checkBuildingReadiness(building.id);
        readinessMap.set(building.id, readiness.isReady);
      }

      setBuildingProgress(progressMap);
      setBuildingReadiness(readinessMap);
    } catch (error) {
      console.error('Error loading buildings:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBuildings();
  }, [loadBuildings]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadBuildings();
  };

  const handleSelectBuilding = async (building: Building) => {
    await StorageService.setCurrentBuildingId(building.id);
    navigation.goBack();
  };

  const renderBuilding = ({ item }: { item: Building }) => {
    const progress = buildingProgress.get(item.id);
    const isReady = buildingReadiness.get(item.id) || false;
    const isSelected = currentBuildingId === item.id;

    return (
      <TouchableOpacity
        style={[
          styles.buildingCard,
          isSelected && styles.buildingCardSelected,
          !isReady && styles.buildingCardDisabled,
        ]}
        onPress={() => handleSelectBuilding(item)}
      >
        <View style={styles.buildingHeader}>
          <View style={styles.buildingInfo}>
            <Text style={styles.buildingName}>{item.name}</Text>
            {item.address && (
              <Text style={styles.buildingAddress}>{item.address}</Text>
            )}
          </View>
          {isSelected && (
            <View style={styles.selectedBadge}>
              <Text style={styles.selectedBadgeText}>Current</Text>
            </View>
          )}
        </View>

        <View style={styles.buildingMeta}>
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>{item.totalFloors}</Text>
            <Text style={styles.metaLabel}>Floors</Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}>
            <Text style={styles.metaValue}>
              {progress?.calibratedFloors || 0}
            </Text>
            <Text style={styles.metaLabel}>Calibrated</Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}>
            <View
              style={[
                styles.statusIndicator,
                isReady ? styles.statusReady : styles.statusNotReady,
              ]}
            />
            <Text style={styles.metaLabel}>
              {isReady ? 'Ready' : 'Not Ready'}
            </Text>
          </View>
        </View>

        {!isReady && (
          <Text style={styles.notReadyText}>
            Needs calibration: Ground floor + at least 1 other floor
          </Text>
        )}
      </TouchableOpacity>
    );
  };

  const readyBuildings = buildings.filter(
    (b) => buildingReadiness.get(b.id) || false
  );
  const notReadyBuildings = buildings.filter(
    (b) => !(buildingReadiness.get(b.id) || false)
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={[...readyBuildings, ...notReadyBuildings]}
        renderItem={renderBuilding}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        ListHeaderComponent={
          readyBuildings.length > 0 && notReadyBuildings.length > 0 ? (
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Ready for Detection</Text>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏢</Text>
            <Text style={styles.emptyTitle}>No Buildings</Text>
            <Text style={styles.emptyText}>
              Go to the Calibrate tab to add and calibrate buildings first.
            </Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  listContent: {
    padding: SPACING.md,
    paddingBottom: SPACING['2xl'],
  },
  sectionHeader: {
    marginBottom: SPACING.sm,
  },
  sectionTitle: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  buildingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  buildingCardSelected: {
    borderColor: COLORS.primary,
  },
  buildingCardDisabled: {
    opacity: 0.7,
  },
  buildingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  buildingInfo: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  buildingName: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  buildingAddress: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  selectedBadge: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
  },
  selectedBadgeText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.surface,
  },
  buildingMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 8,
    padding: SPACING.sm,
  },
  metaItem: {
    flex: 1,
    alignItems: 'center',
  },
  metaDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },
  metaValue: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
    marginBottom: SPACING.xs,
  },
  metaLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  statusIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginBottom: SPACING.xs,
  },
  statusReady: {
    backgroundColor: COLORS.success,
  },
  statusNotReady: {
    backgroundColor: COLORS.warning,
  },
  notReadyText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.warning,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: SPACING['2xl'],
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: SPACING.md,
  },
  emptyTitle: {
    fontSize: TYPOGRAPHY.fontSizes.xl,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  emptyText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
});


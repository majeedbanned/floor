import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Building, CalibrationProgress } from '../../shared/types';
import * as StorageService from '../../shared/services/StorageService';
import { CalibrationService } from '../services/CalibrationService';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';
import { CalibrationStackParamList } from '../../navigation/CalibrationNavigator';

type NavigationProp = NativeStackNavigationProp<CalibrationStackParamList, 'BuildingList'>;

export const BuildingListScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingProgress, setBuildingProgress] = useState<Map<string, CalibrationProgress>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingAddress, setNewBuildingAddress] = useState('');
  const [newBuildingFloors, setNewBuildingFloors] = useState('5');

  const loadBuildings = useCallback(async () => {
    try {
      const data = await StorageService.getBuildings();
      setBuildings(data);

      // Load progress for each building
      const progressMap = new Map<string, CalibrationProgress>();
      for (const building of data) {
        const progress = await CalibrationService.getCalibrationProgress(building.id);
        progressMap.set(building.id, progress);
      }
      setBuildingProgress(progressMap);
    } catch (error) {
      console.error('Error loading buildings:', error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadBuildings();
  }, [loadBuildings]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      loadBuildings();
    });
    return unsubscribe;
  }, [navigation, loadBuildings]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadBuildings();
  };

  const handleAddBuilding = async () => {
    if (!newBuildingName.trim()) {
      Alert.alert('Error', 'Please enter a building name');
      return;
    }

    const floors = parseInt(newBuildingFloors, 10);
    if (isNaN(floors) || floors < 1 || floors > 100) {
      Alert.alert('Error', 'Please enter a valid number of floors (1-100)');
      return;
    }

    try {
      await StorageService.createBuilding({
        name: newBuildingName.trim(),
        address: newBuildingAddress.trim() || undefined,
        totalFloors: floors,
      });

      setNewBuildingName('');
      setNewBuildingAddress('');
      setNewBuildingFloors('5');
      setShowAddModal(false);
      loadBuildings();
    } catch (error) {
      console.error('Error creating building:', error);
      Alert.alert('Error', 'Failed to create building');
    }
  };

  const handleDeleteBuilding = (building: Building) => {
    Alert.alert(
      'Delete Building',
      `Are you sure you want to delete "${building.name}"? This will also delete all calibration data for this building.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await StorageService.deleteBuilding(building.id);
            loadBuildings();
          },
        },
      ]
    );
  };

  const renderBuilding = ({ item }: { item: Building }) => {
    const progress = buildingProgress.get(item.id);

    return (
      <TouchableOpacity
        style={styles.buildingCard}
        onPress={() => navigation.navigate('BuildingDetail', { buildingId: item.id })}
        onLongPress={() => handleDeleteBuilding(item)}
      >
        <View style={styles.buildingHeader}>
          <View style={styles.buildingInfo}>
            <Text style={styles.buildingName}>{item.name}</Text>
            {item.address && (
              <Text style={styles.buildingAddress}>{item.address}</Text>
            )}
          </View>
          <View
            style={[
              styles.statusBadge,
              progress?.isComplete ? styles.statusComplete : styles.statusIncomplete,
            ]}
          >
            <Text style={styles.statusText}>
              {progress?.isComplete ? 'Complete' : 'Incomplete'}
            </Text>
          </View>
        </View>

        <View style={styles.buildingStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{item.totalFloors}</Text>
            <Text style={styles.statLabel}>Floors</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>
              {progress?.calibratedFloors || 0}/{progress?.totalFloors || item.totalFloors}
            </Text>
            <Text style={styles.statLabel}>Calibrated</Text>
          </View>
        </View>

        {progress && !progress.isComplete && (
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(progress.calibratedFloors / progress.totalFloors) * 100}%`,
                },
              ]}
            />
          </View>
        )}
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={buildings}
        renderItem={renderBuilding}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🏢</Text>
            <Text style={styles.emptyTitle}>No Buildings Yet</Text>
            <Text style={styles.emptyText}>
              Add a building to start calibrating floor detection
            </Text>
          </View>
        }
      />

      {/* Add Button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => setShowAddModal(true)}
      >
        <Text style={styles.addButtonText}>+</Text>
      </TouchableOpacity>

      {/* Add Building Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAddModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Add Building</Text>

            <TextInput
              style={styles.input}
              placeholder="Building Name *"
              value={newBuildingName}
              onChangeText={setNewBuildingName}
              placeholderTextColor={COLORS.textMuted}
            />

            <TextInput
              style={styles.input}
              placeholder="Address (optional)"
              value={newBuildingAddress}
              onChangeText={setNewBuildingAddress}
              placeholderTextColor={COLORS.textMuted}
            />

            <TextInput
              style={styles.input}
              placeholder="Number of Floors"
              value={newBuildingFloors}
              onChangeText={setNewBuildingFloors}
              keyboardType="number-pad"
              placeholderTextColor={COLORS.textMuted}
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowAddModal(false)}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalButton, styles.saveButton]}
                onPress={handleAddBuilding}
              >
                <Text style={styles.saveButtonText}>Add Building</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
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
    paddingBottom: 100,
  },
  buildingCard: {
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
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
  },
  statusComplete: {
    backgroundColor: COLORS.success + '20',
  },
  statusIncomplete: {
    backgroundColor: COLORS.warning + '20',
  },
  statusText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
  buildingStats: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: COLORS.border,
  },
  statValue: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  progressBar: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    marginTop: SPACING.md,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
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
  addButton: {
    position: 'absolute',
    bottom: SPACING.lg,
    right: SPACING.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  addButtonText: {
    fontSize: 28,
    color: COLORS.surface,
    fontWeight: TYPOGRAPHY.fontWeights.normal,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.lg,
  },
  modalTitle: {
    fontSize: TYPOGRAPHY.fontSizes.xl,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },
  input: {
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.text,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  modalButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: COLORS.surfaceSecondary,
  },
  cancelButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
  },
  saveButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.surface,
  },
});


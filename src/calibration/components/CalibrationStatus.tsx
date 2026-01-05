import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { Floor, CalibrationProgress } from '../../shared/types';
import { formatPressure } from '../../shared/utils/pressureUtils';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';

interface CalibrationStatusProps {
  progress: CalibrationProgress;
  floors: Floor[];
  onCalibrateFloor: (floor: Floor) => void;
  onRecalibrateFloor?: (floor: Floor) => void;
}

export const CalibrationStatus: React.FC<CalibrationStatusProps> = ({
  progress,
  floors,
  onCalibrateFloor,
  onRecalibrateFloor,
}) => {
  const sortedFloors = [...floors].sort((a, b) => a.floorNumber - b.floorNumber);

  return (
    <View style={styles.container}>
      {/* Progress Summary */}
      <View style={styles.summaryContainer}>
        <View style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>Calibration Progress</Text>
          <Text style={styles.summaryValue}>
            {progress.calibratedFloors} / {progress.totalFloors}
          </Text>
        </View>
        
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${(progress.calibratedFloors / progress.totalFloors) * 100}%`,
              },
              progress.isComplete && styles.progressComplete,
            ]}
          />
        </View>

        {progress.lastCalibrationDate && (
          <Text style={styles.lastCalibrated}>
            Last calibrated: {progress.lastCalibrationDate.toLocaleDateString()}
          </Text>
        )}
      </View>

      {/* Floor List */}
      <View style={styles.floorListContainer}>
        <Text style={styles.floorListTitle}>Floors</Text>
        
        {sortedFloors.map((floor) => (
          <FloorItem
            key={floor.id}
            floor={floor}
            onCalibrate={() => onCalibrateFloor(floor)}
            onRecalibrate={onRecalibrateFloor ? () => onRecalibrateFloor(floor) : undefined}
          />
        ))}
      </View>
    </View>
  );
};

interface FloorItemProps {
  floor: Floor;
  onCalibrate: () => void;
  onRecalibrate?: () => void;
}

const FloorItem: React.FC<FloorItemProps> = ({
  floor,
  onCalibrate,
  onRecalibrate,
}) => {
  return (
    <View style={styles.floorItem}>
      <View style={styles.floorInfo}>
        <View style={styles.floorHeader}>
          <View
            style={[
              styles.statusDot,
              floor.isCalibrated ? styles.statusCalibrated : styles.statusUncalibrated,
            ]}
          />
          <Text style={styles.floorLabel}>{floor.label}</Text>
        </View>
        
        {floor.isCalibrated ? (
          <View style={styles.calibrationInfo}>
            <Text style={styles.pressureText}>
              {formatPressure(floor.referencePressure)}
            </Text>
            {floor.calibratedAt && (
              <Text style={styles.dateText}>
                {new Date(floor.calibratedAt).toLocaleDateString()}
              </Text>
            )}
          </View>
        ) : (
          <Text style={styles.uncalibratedText}>Not calibrated</Text>
        )}
      </View>

      <View style={styles.floorActions}>
        {floor.isCalibrated ? (
          onRecalibrate && (
            <TouchableOpacity
              style={[styles.actionButton, styles.recalibrateButton]}
              onPress={onRecalibrate}
            >
              <Text style={styles.recalibrateButtonText}>Recalibrate</Text>
            </TouchableOpacity>
          )
        ) : (
          <TouchableOpacity
            style={[styles.actionButton, styles.calibrateButton]}
            onPress={onCalibrate}
          >
            <Text style={styles.calibrateButtonText}>Calibrate</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  summaryContainer: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  summaryLabel: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  progressBar: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 3,
  },
  progressComplete: {
    backgroundColor: COLORS.success,
  },
  lastCalibrated: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginTop: SPACING.sm,
  },
  floorListContainer: {
    flex: 1,
  },
  floorListTitle: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.sm,
    paddingHorizontal: SPACING.xs,
  },
  floorItem: {
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  floorInfo: {
    flex: 1,
  },
  floorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: SPACING.sm,
  },
  statusCalibrated: {
    backgroundColor: COLORS.calibrated,
  },
  statusUncalibrated: {
    backgroundColor: COLORS.uncalibrated,
  },
  floorLabel: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
  calibrationInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: SPACING.md + 10, // Align with label
  },
  pressureText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginRight: SPACING.md,
  },
  dateText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  uncalibratedText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.warning,
    paddingLeft: SPACING.md + 10,
  },
  floorActions: {
    marginLeft: SPACING.sm,
  },
  actionButton: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 8,
  },
  calibrateButton: {
    backgroundColor: COLORS.primary,
  },
  calibrateButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.surface,
  },
  recalibrateButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recalibrateButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
  },
});


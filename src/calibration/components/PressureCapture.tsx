import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { BarometerService, BarometerReading } from '../../shared/services/BarometerService';
import { formatPressure } from '../../shared/utils/pressureUtils';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';

interface PressureCaptureProps {
  isCapturing: boolean;
  samplesCollected: number;
  requiredSamples: number;
  isStable: boolean;
  onStartCapture: () => void;
  onStopCapture: () => void;
  onCancel?: () => void;
}

export const PressureCapture: React.FC<PressureCaptureProps> = ({
  isCapturing,
  samplesCollected,
  requiredSamples,
  isStable,
  onStartCapture,
  onStopCapture,
  onCancel,
}) => {
  const [currentPressure, setCurrentPressure] = useState<number>(0);
  const [isBarometerAvailable, setIsBarometerAvailable] = useState<boolean>(true);
  const pulseAnim = useState(new Animated.Value(1))[0];

  // Pulse animation for capturing state
  useEffect(() => {
    if (isCapturing) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isCapturing, pulseAnim]);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const initBarometer = async () => {
      const available = await BarometerService.checkAvailability();
      setIsBarometerAvailable(available);

      if (available) {
        await BarometerService.startListening();
        unsubscribe = BarometerService.subscribe(
          (reading: BarometerReading, smoothed: number) => {
            setCurrentPressure(smoothed);
          }
        );
      }
    };

    initBarometer();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const progress = Math.min(100, (samplesCollected / requiredSamples) * 100);
  const hasEnoughSamples = samplesCollected >= requiredSamples;

  if (!isBarometerAvailable) {
    return (
      <View style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorTitle}>Barometer Not Available</Text>
          <Text style={styles.errorText}>
            This device does not have a barometric pressure sensor or it is not accessible.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Pressure Display */}
      <Animated.View
        style={[
          styles.pressureCircle,
          isCapturing && styles.pressureCircleCapturing,
          { transform: [{ scale: pulseAnim }] },
        ]}
      >
        <Text style={styles.pressureLabel}>Current Pressure</Text>
        <Text style={styles.pressureValue}>
          {currentPressure > 0 ? formatPressure(currentPressure) : '---'}
        </Text>
        {isCapturing && (
          <Text style={styles.capturingText}>Capturing...</Text>
        )}
      </Animated.View>

      {/* Progress Indicator */}
      <View style={styles.progressContainer}>
        <View style={styles.progressBar}>
          <View
            style={[
              styles.progressFill,
              { width: `${progress}%` },
              hasEnoughSamples && styles.progressComplete,
            ]}
          />
        </View>
        <Text style={styles.progressText}>
          {samplesCollected} / {requiredSamples} samples
        </Text>
      </View>

      {/* Stability Indicator */}
      <View style={styles.stabilityContainer}>
        <View
          style={[
            styles.stabilityDot,
            isStable ? styles.stabilityStable : styles.stabilityUnstable,
          ]}
        />
        <Text style={styles.stabilityText}>
          {isStable ? 'Readings are stable' : 'Waiting for stable readings...'}
        </Text>
      </View>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        {!isCapturing ? (
          <TouchableOpacity
            style={[styles.button, styles.startButton]}
            onPress={onStartCapture}
          >
            <Text style={styles.buttonText}>Start Capture</Text>
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity
              style={[
                styles.button,
                styles.stopButton,
                !hasEnoughSamples && styles.buttonDisabled,
              ]}
              onPress={onStopCapture}
              disabled={!hasEnoughSamples}
            >
              <Text style={styles.buttonText}>
                {hasEnoughSamples ? 'Save Calibration' : 'Collecting...'}
              </Text>
            </TouchableOpacity>
            {onCancel && (
              <TouchableOpacity
                style={[styles.button, styles.cancelButton]}
                onPress={onCancel}
              >
                <Text style={[styles.buttonText, styles.cancelButtonText]}>
                  Cancel
                </Text>
              </TouchableOpacity>
            )}
          </>
        )}
      </View>

      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <Text style={styles.instructionsTitle}>Instructions:</Text>
        <Text style={styles.instructionsText}>
          1. Stand still on the floor you want to calibrate
        </Text>
        <Text style={styles.instructionsText}>
          2. Wait for pressure readings to stabilize
        </Text>
        <Text style={styles.instructionsText}>
          3. Tap "Start Capture" and wait for samples to collect
        </Text>
        <Text style={styles.instructionsText}>
          4. Keep still until capture is complete
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: SPACING.md,
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.xl,
  },
  errorIcon: {
    fontSize: 48,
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
  },
  pressureCircle: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: SPACING.lg,
    borderWidth: 4,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  pressureCircleCapturing: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight + '10',
  },
  pressureLabel: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  pressureValue: {
    fontSize: TYPOGRAPHY.fontSizes['3xl'],
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  capturingText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.primary,
    marginTop: SPACING.xs,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  progressContainer: {
    width: '100%',
    marginVertical: SPACING.md,
  },
  progressBar: {
    height: 8,
    backgroundColor: COLORS.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 4,
  },
  progressComplete: {
    backgroundColor: COLORS.success,
  },
  progressText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: SPACING.xs,
  },
  stabilityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: SPACING.sm,
  },
  stabilityDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: SPACING.sm,
  },
  stabilityStable: {
    backgroundColor: COLORS.success,
  },
  stabilityUnstable: {
    backgroundColor: COLORS.warning,
  },
  stabilityText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  buttonContainer: {
    width: '100%',
    marginVertical: SPACING.lg,
    gap: SPACING.sm,
  },
  button: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: 12,
    alignItems: 'center',
  },
  startButton: {
    backgroundColor: COLORS.primary,
  },
  stopButton: {
    backgroundColor: COLORS.success,
  },
  cancelButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  buttonDisabled: {
    backgroundColor: COLORS.textMuted,
  },
  buttonText: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.surface,
  },
  cancelButtonText: {
    color: COLORS.textSecondary,
  },
  instructionsContainer: {
    width: '100%',
    backgroundColor: COLORS.surfaceSecondary,
    padding: SPACING.md,
    borderRadius: 12,
    marginTop: SPACING.md,
  },
  instructionsTitle: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
    marginBottom: SPACING.sm,
  },
  instructionsText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
});


import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
} from 'react-native';
import { FloorDetectionResult } from '../../shared/types';
import { getConfidenceLevel, formatPressure } from '../../shared/utils/pressureUtils';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';

interface FloorDisplayProps {
  result: FloorDetectionResult | null;
  buildingName?: string;
  isDetecting: boolean;
}

export const FloorDisplay: React.FC<FloorDisplayProps> = ({
  result,
  buildingName,
  isDetecting,
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation when detecting
  useEffect(() => {
    if (isDetecting) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      
      // Fade in
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
      
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
      fadeAnim.setValue(0);
    }
  }, [isDetecting, pulseAnim, fadeAnim]);

  const confidenceLevel = result ? getConfidenceLevel(result.confidence) : 'none';
  const confidenceColor = getConfidenceColor(confidenceLevel);

  return (
    <View style={styles.container}>
      {buildingName && (
        <Text style={styles.buildingName}>{buildingName}</Text>
      )}

      <Animated.View
        style={[
          styles.floorCircle,
          { transform: [{ scale: pulseAnim }] },
          result?.floor && { borderColor: confidenceColor },
        ]}
      >
        {isDetecting && result?.floor ? (
          <>
            <Text style={styles.floorLabel}>You are on</Text>
            <Text style={[styles.floorName, { color: confidenceColor }]}>
              {result.floor.label}
            </Text>
            <Text style={styles.floorNumber}>
              Floor {result.floor.floorNumber}
            </Text>
          </>
        ) : isDetecting ? (
          <>
            <Text style={styles.detectingText}>Detecting...</Text>
            <Text style={styles.detectingSubtext}>
              Analyzing pressure data
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.inactiveText}>Floor Detection</Text>
            <Text style={styles.inactiveSubtext}>
              Select a building to start
            </Text>
          </>
        )}
      </Animated.View>

      {/* Confidence Indicator */}
      {result && result.floor && (
        <Animated.View style={[styles.confidenceContainer, { opacity: fadeAnim }]}>
          <View style={styles.confidenceRow}>
            <Text style={styles.confidenceLabel}>Confidence</Text>
            <View
              style={[
                styles.confidenceBadge,
                { backgroundColor: confidenceColor + '20' },
              ]}
            >
              <Text style={[styles.confidenceValue, { color: confidenceColor }]}>
                {Math.round(result.confidence)}%
              </Text>
            </View>
          </View>

          <View style={styles.confidenceBar}>
            <View
              style={[
                styles.confidenceFill,
                { width: `${result.confidence}%`, backgroundColor: confidenceColor },
              ]}
            />
          </View>
        </Animated.View>
      )}

      {/* Pressure Reading */}
      {result && (
        <View style={styles.pressureContainer}>
          <View style={styles.pressureItem}>
            <Text style={styles.pressureLabel}>Current Pressure</Text>
            <Text style={styles.pressureValue}>
              {formatPressure(result.currentPressure)}
            </Text>
          </View>
          <View style={styles.pressureDivider} />
          <View style={styles.pressureItem}>
            <Text style={styles.pressureLabel}>Diff from Ground</Text>
            <Text style={styles.pressureValue}>
              {result.pressureDifferenceFromGround > 0 ? '+' : ''}
              {formatPressure(result.pressureDifferenceFromGround)}
            </Text>
          </View>
        </View>
      )}

      {/* Alternative Floors */}
      {result && result.alternativeFloors.length > 0 && (
        <View style={styles.alternativesContainer}>
          <Text style={styles.alternativesTitle}>Other Possibilities</Text>
          {result.alternativeFloors.map((alt, index) => (
            <View key={index} style={styles.alternativeItem}>
              <Text style={styles.alternativeFloor}>{alt.floor.label}</Text>
              <Text style={styles.alternativeConfidence}>
                {Math.round(alt.confidence)}%
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

function getConfidenceColor(level: 'high' | 'medium' | 'low' | 'none'): string {
  switch (level) {
    case 'high':
      return COLORS.highConfidence;
    case 'medium':
      return COLORS.mediumConfidence;
    case 'low':
      return COLORS.lowConfidence;
    default:
      return COLORS.textMuted;
  }
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: SPACING.md,
  },
  buildingName: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  floorCircle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    marginVertical: SPACING.lg,
  },
  floorLabel: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  floorName: {
    fontSize: TYPOGRAPHY.fontSizes['2xl'],
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    textAlign: 'center',
    marginHorizontal: SPACING.md,
  },
  floorNumber: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  detectingText: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.primary,
  },
  detectingSubtext: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  inactiveText: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textMuted,
  },
  inactiveSubtext: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  confidenceContainer: {
    width: '100%',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  confidenceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  confidenceLabel: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  confidenceBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
  },
  confidenceValue: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  confidenceBar: {
    height: 4,
    backgroundColor: COLORS.border,
    borderRadius: 2,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 2,
  },
  pressureContainer: {
    width: '100%',
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderRadius: 12,
    marginBottom: SPACING.md,
  },
  pressureItem: {
    flex: 1,
    alignItems: 'center',
  },
  pressureDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },
  pressureLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
  },
  pressureValue: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
    color: COLORS.text,
  },
  alternativesContainer: {
    width: '100%',
    backgroundColor: COLORS.surfaceSecondary,
    padding: SPACING.md,
    borderRadius: 12,
  },
  alternativesTitle: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  alternativeItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: SPACING.xs,
  },
  alternativeFloor: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  alternativeConfidence: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
  },
});


import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { BarometerService, BarometerReading } from '../../shared/services/BarometerService';
import { formatPressure } from '../../shared/utils/pressureUtils';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';

interface PressureChartProps {
  maxPoints?: number;
  height?: number;
}

const CHART_WIDTH = Dimensions.get('window').width - SPACING.md * 4;

export const PressureChart: React.FC<PressureChartProps> = ({
  maxPoints = 30,
  height = 150,
}) => {
  const [readings, setReadings] = useState<number[]>([]);
  const [currentPressure, setCurrentPressure] = useState<number>(0);
  const [minPressure, setMinPressure] = useState<number>(0);
  const [maxPressure, setMaxPressure] = useState<number>(0);

  useEffect(() => {
    let unsubscribe: (() => void) | null = null;

    const init = async () => {
      await BarometerService.startListening();
      unsubscribe = BarometerService.subscribe(
        (reading: BarometerReading, smoothed: number) => {
          setCurrentPressure(smoothed);
          setReadings((prev) => {
            const newReadings = [...prev, smoothed];
            if (newReadings.length > maxPoints) {
              return newReadings.slice(-maxPoints);
            }
            return newReadings;
          });
        }
      );
    };

    init();

    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [maxPoints]);

  // Calculate min/max for chart scaling
  useEffect(() => {
    if (readings.length > 0) {
      const min = Math.min(...readings);
      const max = Math.max(...readings);
      // Add some padding
      const range = max - min || 1;
      setMinPressure(min - range * 0.1);
      setMaxPressure(max + range * 0.1);
    }
  }, [readings]);

  // Generate SVG path for the chart
  const generatePath = (): string => {
    if (readings.length < 2) return '';

    const range = maxPressure - minPressure || 1;
    const pointWidth = CHART_WIDTH / (maxPoints - 1);

    let path = '';
    readings.forEach((value, index) => {
      const x = index * pointWidth;
      const y = height - ((value - minPressure) / range) * height;
      
      if (index === 0) {
        path = `M ${x} ${y}`;
      } else {
        path += ` L ${x} ${y}`;
      }
    });

    return path;
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pressure Over Time</Text>
        <Text style={styles.currentValue}>
          {currentPressure > 0 ? formatPressure(currentPressure) : '---'}
        </Text>
      </View>

      <View style={[styles.chartContainer, { height }]}>
        {readings.length > 1 ? (
          <View style={styles.chart}>
            {/* Y-axis labels */}
            <View style={styles.yAxis}>
              <Text style={styles.axisLabel}>
                {maxPressure.toFixed(1)}
              </Text>
              <Text style={styles.axisLabel}>
                {((maxPressure + minPressure) / 2).toFixed(1)}
              </Text>
              <Text style={styles.axisLabel}>
                {minPressure.toFixed(1)}
              </Text>
            </View>

            {/* Chart area with simple line */}
            <View style={styles.chartArea}>
              {/* Grid lines */}
              <View style={[styles.gridLine, { top: 0 }]} />
              <View style={[styles.gridLine, { top: height / 2 }]} />
              <View style={[styles.gridLine, { bottom: 0 }]} />

              {/* Data points visualization */}
              <View style={styles.pointsContainer}>
                {readings.map((value, index) => {
                  const range = maxPressure - minPressure || 1;
                  const y = ((value - minPressure) / range) * height;
                  const x = (index / (maxPoints - 1)) * 100;

                  return (
                    <View
                      key={index}
                      style={[
                        styles.dataPoint,
                        {
                          left: `${x}%`,
                          bottom: y,
                        },
                      ]}
                    />
                  );
                })}
                
                {/* Connecting lines */}
                {readings.length > 1 && readings.map((value, index) => {
                  if (index === 0) return null;
                  
                  const range = maxPressure - minPressure || 1;
                  const prevValue = readings[index - 1];
                  
                  const y1 = ((prevValue - minPressure) / range) * height;
                  const y2 = ((value - minPressure) / range) * height;
                  const x1 = ((index - 1) / (maxPoints - 1)) * CHART_WIDTH;
                  const x2 = (index / (maxPoints - 1)) * CHART_WIDTH;
                  
                  const length = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
                  const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
                  
                  return (
                    <View
                      key={`line-${index}`}
                      style={[
                        styles.lineSegment,
                        {
                          width: length,
                          left: x1,
                          bottom: y1,
                          transform: [
                            { translateY: 0 },
                            { rotate: `${-angle}deg` },
                          ],
                          transformOrigin: 'left center',
                        },
                      ]}
                    />
                  );
                })}
              </View>

              {/* Current value indicator */}
              {readings.length > 0 && (
                <View
                  style={[
                    styles.currentIndicator,
                    {
                      bottom:
                        ((readings[readings.length - 1] - minPressure) /
                          (maxPressure - minPressure || 1)) *
                        height,
                      right: 0,
                    },
                  ]}
                />
              )}
            </View>
          </View>
        ) : (
          <View style={styles.placeholder}>
            <Text style={styles.placeholderText}>
              Collecting pressure data...
            </Text>
          </View>
        )}
      </View>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Min</Text>
          <Text style={styles.statValue}>
            {readings.length > 0
              ? formatPressure(Math.min(...readings))
              : '---'}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Max</Text>
          <Text style={styles.statValue}>
            {readings.length > 0
              ? formatPressure(Math.max(...readings))
              : '---'}
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statLabel}>Samples</Text>
          <Text style={styles.statValue}>{readings.length}</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  title: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
  currentValue: {
    fontSize: TYPOGRAPHY.fontSizes.lg,
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.primary,
  },
  chartContainer: {
    width: '100%',
    backgroundColor: COLORS.surfaceSecondary,
    borderRadius: 8,
    overflow: 'hidden',
  },
  chart: {
    flex: 1,
    flexDirection: 'row',
  },
  yAxis: {
    width: 40,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: SPACING.xs,
    paddingVertical: SPACING.xs,
  },
  axisLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  chartArea: {
    flex: 1,
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: COLORS.border,
  },
  pointsContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  dataPoint: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.primary,
    marginLeft: -2,
    marginBottom: -2,
  },
  lineSegment: {
    position: 'absolute',
    height: 2,
    backgroundColor: COLORS.primary,
    opacity: 0.5,
  },
  currentIndicator: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
    borderWidth: 2,
    borderColor: COLORS.surface,
    marginRight: -4,
    marginBottom: -4,
  },
  placeholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
  },
  statsContainer: {
    flexDirection: 'row',
    marginTop: SPACING.md,
    paddingTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginBottom: SPACING.xs,
  },
  statValue: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
});


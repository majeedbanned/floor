import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import * as StorageService from '../../shared/services/StorageService';
import { DetectionHistoryEntry } from '../../shared/services/StorageService';
import { formatPressure, getConfidenceLevel } from '../../shared/utils/pressureUtils';
import { COLORS, TYPOGRAPHY, SPACING } from '../../shared/constants/config';

export const HistoryScreen: React.FC = () => {
  const [history, setHistory] = useState<DetectionHistoryEntry[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const data = await StorageService.getDetectionHistory();
      setHistory(data);
    } catch (error) {
      console.error('Error loading history:', error);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadHistory();
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear History',
      'Are you sure you want to clear all detection history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: async () => {
            await StorageService.clearDetectionHistory();
            setHistory([]);
          },
        },
      ]
    );
  };

  const getConfidenceColor = (confidence: number): string => {
    const level = getConfidenceLevel(confidence);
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
  };

  const formatTime = (date: Date): string => {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (date: Date): string => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    }
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString();
  };

  const groupedHistory = history.reduce((groups, entry) => {
    const dateKey = formatDate(entry.timestamp);
    if (!groups[dateKey]) {
      groups[dateKey] = [];
    }
    groups[dateKey].push(entry);
    return groups;
  }, {} as Record<string, DetectionHistoryEntry[]>);

  const sections = Object.entries(groupedHistory).map(([date, entries]) => ({
    date,
    entries,
  }));

  const renderHistoryItem = ({ item }: { item: DetectionHistoryEntry }) => {
    const confidenceColor = getConfidenceColor(item.confidence);

    return (
      <View style={styles.historyItem}>
        <View style={styles.timeContainer}>
          <Text style={styles.timeText}>{formatTime(item.timestamp)}</Text>
        </View>
        
        <View style={styles.detectionInfo}>
          <View style={styles.floorRow}>
            <Text style={styles.floorLabel}>
              {item.floorLabel || 'Unknown Floor'}
            </Text>
            <View
              style={[
                styles.confidenceBadge,
                { backgroundColor: confidenceColor + '20' },
              ]}
            >
              <Text style={[styles.confidenceText, { color: confidenceColor }]}>
                {Math.round(item.confidence)}%
              </Text>
            </View>
          </View>
          
          <View style={styles.detailsRow}>
            <Text style={styles.buildingText}>{item.buildingName}</Text>
            <Text style={styles.pressureText}>
              {formatPressure(item.pressure)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderSection = ({
    item,
  }: {
    item: { date: string; entries: DetectionHistoryEntry[] };
  }) => {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionHeader}>{item.date}</Text>
        {item.entries.map((entry) => (
          <View key={entry.id}>{renderHistoryItem({ item: entry })}</View>
        ))}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={sections}
        renderItem={renderSection}
        keyExtractor={(item) => item.date}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
        ListHeaderComponent={
          history.length > 0 ? (
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{history.length}</Text>
                <Text style={styles.statLabel}>Detections</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {Math.round(
                    history.reduce((sum, h) => sum + h.confidence, 0) /
                      history.length
                  )}%
                </Text>
                <Text style={styles.statLabel}>Avg Confidence</Text>
              </View>
            </View>
          ) : null
        }
        ListFooterComponent={
          history.length > 0 ? (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={handleClearHistory}
            >
              <Text style={styles.clearButtonText}>Clear History</Text>
            </TouchableOpacity>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📊</Text>
            <Text style={styles.emptyTitle}>No Detection History</Text>
            <Text style={styles.emptyText}>
              Start detecting floors to see your history here.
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
  statsContainer: {
    flexDirection: 'row',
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
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: COLORS.border,
  },
  statValue: {
    fontSize: TYPOGRAPHY.fontSizes['2xl'],
    fontWeight: TYPOGRAPHY.fontWeights.bold,
    color: COLORS.text,
  },
  statLabel: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
    marginTop: SPACING.xs,
  },
  section: {
    marginBottom: SPACING.md,
  },
  sectionHeader: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  historyItem: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  timeContainer: {
    width: 50,
    marginRight: SPACING.md,
    justifyContent: 'center',
  },
  timeText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textMuted,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
  },
  detectionInfo: {
    flex: 1,
  },
  floorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  floorLabel: {
    fontSize: TYPOGRAPHY.fontSizes.base,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
    color: COLORS.text,
  },
  confidenceBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 10,
  },
  confidenceText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    fontWeight: TYPOGRAPHY.fontWeights.semibold,
  },
  detailsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  buildingText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.textSecondary,
  },
  pressureText: {
    fontSize: TYPOGRAPHY.fontSizes.xs,
    color: COLORS.textMuted,
  },
  clearButton: {
    alignItems: 'center',
    paddingVertical: SPACING.md,
    marginTop: SPACING.md,
  },
  clearButtonText: {
    fontSize: TYPOGRAPHY.fontSizes.sm,
    color: COLORS.error,
    fontWeight: TYPOGRAPHY.fontWeights.medium,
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


import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, View, StyleSheet } from 'react-native';
import {
  HomeScreen,
  BuildingSelectScreen,
  HistoryScreen,
} from '../app/screens';
import { CalibrationNavigator } from './CalibrationNavigator';
import { COLORS, TYPOGRAPHY } from '../shared/constants/config';

// Tab param list
export type AppTabParamList = {
  Home: undefined;
  Calibrate: undefined;
  History: undefined;
};

// Stack param list (screens on top of tabs)
export type AppStackParamList = {
  MainTabs: undefined;
  BuildingSelect: undefined;
};

const Tab = createBottomTabNavigator<AppTabParamList>();
const Stack = createNativeStackNavigator<AppStackParamList>();

// Simple icon components (to avoid external dependencies)
const TabIcon: React.FC<{ name: string; focused: boolean }> = ({
  name,
  focused,
}) => {
  const getIcon = () => {
    switch (name) {
      case 'Home':
        return '🏠';
      case 'Calibrate':
        return '⚙️';
      case 'History':
        return '📊';
      default:
        return '•';
    }
  };

  return (
    <View style={styles.iconContainer}>
      <Text style={[styles.icon, focused && styles.iconFocused]}>
        {getIcon()}
      </Text>
    </View>
  );
};

const MainTabs: React.FC = () => {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
          paddingBottom: 5,
          paddingTop: 5,
          height: 60,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: {
          fontSize: TYPOGRAPHY.fontSizes.xs,
          fontWeight: TYPOGRAPHY.fontWeights.medium,
        },
        headerStyle: {
          backgroundColor: COLORS.surface,
        },
        headerTintColor: COLORS.text,
        headerTitleStyle: {
          fontWeight: TYPOGRAPHY.fontWeights.semibold,
        },
        headerShadowVisible: false,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Floor Detection',
          tabBarLabel: 'Detect',
          tabBarIcon: ({ focused }) => <TabIcon name="Home" focused={focused} />,
        }}
      />
      <Tab.Screen
        name="Calibrate"
        component={CalibrationNavigator}
        options={{
          headerShown: false,
          tabBarLabel: 'Calibrate',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="Calibrate" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: 'Detection History',
          tabBarLabel: 'History',
          tabBarIcon: ({ focused }) => (
            <TabIcon name="History" focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export const AppNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Screen
        name="BuildingSelect"
        component={BuildingSelectScreen}
        options={{
          headerShown: true,
          title: 'Select Building',
          presentation: 'modal',
          headerStyle: {
            backgroundColor: COLORS.surface,
          },
          headerTintColor: COLORS.text,
        }}
      />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  iconContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
    opacity: 0.6,
  },
  iconFocused: {
    opacity: 1,
  },
});


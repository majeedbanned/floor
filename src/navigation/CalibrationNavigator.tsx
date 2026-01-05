import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  BuildingListScreen,
  BuildingDetailScreen,
  FloorCalibrationScreen,
  CalibrationTestScreen,
} from '../calibration/screens';
import { COLORS, TYPOGRAPHY } from '../shared/constants/config';

export type CalibrationStackParamList = {
  BuildingList: undefined;
  BuildingDetail: { buildingId: string };
  FloorCalibration: { buildingId: string; floorId: string };
  CalibrationTest: { buildingId: string };
};

const Stack = createNativeStackNavigator<CalibrationStackParamList>();

export const CalibrationNavigator: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.surface,
        },
        headerTintColor: COLORS.text,
        headerTitleStyle: {
          fontWeight: TYPOGRAPHY.fontWeights.semibold,
        },
        headerShadowVisible: false,
        contentStyle: {
          backgroundColor: COLORS.background,
        },
      }}
    >
      <Stack.Screen
        name="BuildingList"
        component={BuildingListScreen}
        options={{
          title: 'Buildings',
        }}
      />
      <Stack.Screen
        name="BuildingDetail"
        component={BuildingDetailScreen}
        options={{
          title: 'Building Details',
        }}
      />
      <Stack.Screen
        name="FloorCalibration"
        component={FloorCalibrationScreen}
        options={{
          title: 'Calibrate Floor',
          headerBackTitle: 'Back',
        }}
      />
      <Stack.Screen
        name="CalibrationTest"
        component={CalibrationTestScreen}
        options={{
          title: 'Test Calibration',
        }}
      />
    </Stack.Navigator>
  );
};


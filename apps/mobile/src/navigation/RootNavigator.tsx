import React from 'react';

import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { RootStackParamList } from './types';
import { MainTabs } from './MainTabs';
import { DetailScreen } from '../screens/DetailScreen';
import { LoginScreen } from '../screens/LoginScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="Detail" component={DetailScreen} options={{ headerShown: true }} />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: true, presentation: 'modal' }}
      />
    </Stack.Navigator>
  );
}

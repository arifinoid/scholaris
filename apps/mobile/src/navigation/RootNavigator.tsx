import React from 'react';

import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { RootStackParamList } from './types';
import { MainTabs } from './MainTabs';
import { ApplicationDetailScreen } from '../screens/ApplicationDetailScreen';
import { DetailScreen } from '../screens/DetailScreen';
import { AuthCallbackScreen } from '../screens/AuthCallbackScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { AdminHomeScreen } from '../screens/admin/AdminHomeScreen';
import { AdminScholarshipsScreen } from '../screens/admin/AdminScholarshipsScreen';
import { AdminScholarshipEditScreen } from '../screens/admin/AdminScholarshipEditScreen';
import { AdminSourcesScreen } from '../screens/admin/AdminSourcesScreen';
import { AdminSourceEditScreen } from '../screens/admin/AdminSourceEditScreen';
import { AdminScrapeRunsScreen } from '../screens/admin/AdminScrapeRunsScreen';
import { AdminScrapeRunDetailScreen } from '../screens/admin/AdminScrapeRunDetailScreen';
import { AdminReportsScreen } from '../screens/admin/AdminReportsScreen';
import { AdminReportDetailScreen } from '../screens/admin/AdminReportDetailScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="Admin" component={AdminHomeScreen} options={{ headerShown: true }} />
      <Stack.Screen
        name="AdminScholarships"
        component={AdminScholarshipsScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminScholarshipEdit"
        component={AdminScholarshipEditScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminSources"
        component={AdminSourcesScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminSourceEdit"
        component={AdminSourceEditScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminScrapeRuns"
        component={AdminScrapeRunsScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminScrapeRunDetail"
        component={AdminScrapeRunDetailScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminReports"
        component={AdminReportsScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="AdminReportDetail"
        component={AdminReportDetailScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen name="Detail" component={DetailScreen} options={{ headerShown: true }} />
      <Stack.Screen
        name="ApplicationDetail"
        component={ApplicationDetailScreen}
        options={{ headerShown: true }}
      />
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: true, presentation: 'modal' }}
      />
      <Stack.Screen
        name="Register"
        component={RegisterScreen}
        options={{ headerShown: true, presentation: 'modal' }}
      />
      <Stack.Screen name="AuthCallback" component={AuthCallbackScreen} />
    </Stack.Navigator>
  );
}

import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { RootStackParamList } from './types';
import { useAppState } from '../state';
import { ServerScreen } from '../screens/ServerScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { CpeListScreen } from '../screens/CpeListScreen';
import { CpeDetailScreen } from '../screens/CpeDetailScreen';
import { AlertsScreen } from '../screens/AlertsScreen';
import { MoreScreen } from '../screens/MoreScreen';
import { OnuListScreen } from '../screens/OnuListScreen';
import { OnuDetailScreen } from '../screens/OnuDetailScreen';
import { OltListScreen } from '../screens/OltListScreen';
import { OltDetailScreen } from '../screens/OltDetailScreen';
import { SwitchListScreen } from '../screens/SwitchListScreen';
import { SwitchDetailScreen } from '../screens/SwitchDetailScreen';
import { ConnectedDevicesScreen } from '../screens/ConnectedDevicesScreen';
import { ReportsScreen } from '../screens/ReportsScreen';
import { DeliveryScreen } from '../screens/DeliveryScreen';
import { TasksScreen } from '../screens/TasksScreen';
import { FirmwareScreen } from '../screens/FirmwareScreen';
import { SupportScreen } from '../screens/SupportScreen';
import { RetentionScreen } from '../screens/RetentionScreen';
import {
  AcsSetupScreen,
  OltSetupScreen,
  SetupScreen,
  SwitchSetupScreen,
} from '../screens/SetupScreens';
import { PollHealthScreen } from '../screens/PollHealthScreen';
import {
  AdminsScreen,
  AlertChannelsScreen,
  AlertRulesScreen,
  ChangePasswordScreen,
  EscalationScreen,
} from '../screens/MasterScreens';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  const { bootRoute } = useAppState();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={bootRoute}>
      <Stack.Screen name="Server" component={ServerScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Dashboard" component={DashboardScreen} />
      <Stack.Screen name="Cpes" component={CpeListScreen} />
      <Stack.Screen name="Olts" component={OltListScreen} />
      <Stack.Screen name="Alerts" component={AlertsScreen} />
      <Stack.Screen name="More" component={MoreScreen} />
      <Stack.Screen name="CpeDetail" component={CpeDetailScreen} />
      <Stack.Screen name="OnuList" component={OnuListScreen} />
      <Stack.Screen name="OnuDetail" component={OnuDetailScreen} />
      <Stack.Screen name="OltList" component={OltListScreen} />
      <Stack.Screen name="OltDetail" component={OltDetailScreen} />
      <Stack.Screen name="SwitchList" component={SwitchListScreen} />
      <Stack.Screen name="SwitchDetail" component={SwitchDetailScreen} />
      <Stack.Screen name="ConnectedDevices" component={ConnectedDevicesScreen} />
      <Stack.Screen name="Reports" component={ReportsScreen} />
      <Stack.Screen name="Delivery" component={DeliveryScreen} />
      <Stack.Screen name="Tasks" component={TasksScreen} />
      <Stack.Screen name="Firmware" component={FirmwareScreen} />
      <Stack.Screen name="Support" component={SupportScreen} />
      <Stack.Screen name="Setup" component={SetupScreen} />
      <Stack.Screen name="Retention" component={RetentionScreen} />
      <Stack.Screen name="AcsSetup" component={AcsSetupScreen} />
      <Stack.Screen name="PollHealth" component={PollHealthScreen} />
      <Stack.Screen name="OltSetup" component={OltSetupScreen} />
      <Stack.Screen name="SwitchSetup" component={SwitchSetupScreen} />
      <Stack.Screen name="AlertRules" component={AlertRulesScreen} />
      <Stack.Screen name="AlertChannels" component={AlertChannelsScreen} />
      <Stack.Screen name="Escalation" component={EscalationScreen} />
      <Stack.Screen name="Admins" component={AdminsScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
    </Stack.Navigator>
  );
}

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import Toast from 'react-native-toast-message';
import { Provider } from '@/components/Provider';
import { EyeCareProvider } from '@/contexts/EyeCareContext';

import '../global.css';

LogBox.ignoreLogs([
  "TurboModuleRegistry.getEnforcing(...): 'RNMapsAirModule' could not be found",
]);

export default function RootLayout() {
  return (
    <Provider>
      <EyeCareProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          animation: 'slide_from_right',
          gestureEnabled: true,
          gestureDirection: 'horizontal',
          headerStyle: {
            backgroundColor: '#1a1a3e',
          },
          headerTintColor: '#fff',
          headerTitleStyle: {
            fontWeight: '600',
          },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen 
          name="index" 
          options={{ 
            title: "星浮",
            headerShown: true,
          }} 
        />
        <Stack.Screen 
          name="ideas" 
          options={{ 
            title: "灵感碎片",
          }} 
        />
        <Stack.Screen 
          name="notes" 
          options={{ 
            title: "笔记",
          }} 
        />
        <Stack.Screen 
          name="todos" 
          options={{ 
            title: "待办清单",
          }} 
        />
        <Stack.Screen 
          name="calendar" 
          options={{ 
            title: "星浮日历",
          }} 
        />
        <Stack.Screen 
          name="search" 
          options={{ 
            title: "全局搜索",
          }} 
        />
        <Stack.Screen 
          name="trash" 
          options={{ 
            title: "回收站",
          }} 
        />
        <Stack.Screen 
          name="lock" 
          options={{ 
            title: "隐私锁",
          }} 
        />
        <Stack.Screen 
          name="build" 
          options={{ 
            title: "建设空间",
          }} 
        />
        <Stack.Screen 
          name="inventory" 
          options={{ 
            title: "星浮背包",
          }} 
        />
        <Stack.Screen 
          name="privacy" 
          options={{ 
            title: "隐私政策",
          }} 
        />
        <Stack.Screen 
          name="note-detail" 
          options={{ 
            title: "笔记详情",
          }} 
        />
      </Stack>
      <Toast />
      </EyeCareProvider>
    </Provider>
  );
}

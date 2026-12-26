import { useCallback, useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LogBox } from 'react-native';
import Toast from 'react-native-toast-message';
import { toastConfig } from '@/components/toastConfig';
import { Provider } from '@/components/Provider';
import { WelcomeUniverse } from '@/components/WelcomeUniverse';
import { EyeCareProvider } from '@/contexts/EyeCareContext';

import '../global.css';

LogBox.ignoreLogs([
  "TurboModuleRegistry.getEnforcing(...): 'RNMapsAirModule' could not be found",
]);

// 欢迎页（粒子宇宙）仅在冷启动时播放一次
let welcomeShown = false;

export default function RootLayout() {
  const [welcomeVisible, setWelcomeVisible] = useState(!welcomeShown);

  const handleWelcomeFinish = useCallback(() => {
    welcomeShown = true;
    setWelcomeVisible(false);
  }, []);

  return (
    <Provider>
      <EyeCareProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          animation: 'slide_from_right',
          animationDuration: 200,
          gestureEnabled: true,
          gestureDirection: 'horizontal',
          headerStyle: {
            backgroundColor: '#fbf6ee',
          },
          headerTintColor: '#3e2e20',
          headerTitleStyle: {
            fontWeight: '600',
          },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen 
          name="index" 
          options={{ 
            title: "星海之岛",
            headerShown: true,
          }} 
        />
        <Stack.Screen 
          name="ideas" 
          options={{ 
            title: "灵感碎片",
            headerShown: false,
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
            title: "星海之岛日历",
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
            title: "星海之岛背包",
          }} 
        />
        <Stack.Screen 
          name="privacy" 
          options={{ 
            title: "隐私政策",
          }} 
        />
        <Stack.Screen
          name="ledger"
          options={{
            title: "记账",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="ledger-stats"
          options={{
            title: "统计",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="mine"
          options={{
            title: "我的",
            headerShown: false,
          }}
        />
        <Stack.Screen
          name="ledger-monthly"
          options={{
            title: "月度分析",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
        <Stack.Screen
          name="ledger-month-summary"
          options={{
            title: "月度汇总",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
        <Stack.Screen
          name="ledger-quarterly"
          options={{
            title: "季度汇总",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
        <Stack.Screen
          name="ledger-annual"
          options={{
            title: "年度汇总",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
        <Stack.Screen
          name="ledger-categories"
          options={{
            title: "分类管理",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
        <Stack.Screen
          name="world"
          options={{
            title: "我的世界",
            headerStyle: { backgroundColor: '#fbf6ee' },
            headerTintColor: '#3e2e20',
          }}
        />
      </Stack>
      {welcomeVisible ? <WelcomeUniverse onFinish={handleWelcomeFinish} /> : null}
      <Toast config={toastConfig} />
      </EyeCareProvider>
    </Provider>
  );
}

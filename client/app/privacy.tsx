import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';

const PRIVACY_CONTENT = `
# 隐私政策

**生效日期：2026年6月6日**

星海之岛（"我们"）非常重视您的隐私保护。本隐私政策说明了我们如何收集、使用和保护您的信息。

## 信息收集与使用

### 我们收集什么

星海之岛是一款灵感捕捉与行为养成的应用。我们仅在您主动使用时才收集以下信息：

- **灵感内容**：您记录的灵感文字
- **笔记内容**：您创建的笔记
- **待办事项**：您添加的待办任务
- **使用数据**：您使用应用的频率、打卡记录等

### 我们不收集什么

- 我们不会收集您的个人信息（姓名、电话、邮箱等）
- 我们不会追踪您的位置
- 我们不会向第三方分享任何数据

## 数据存储

所有数据均存储在您的设备本地，通过设备的安全存储系统保护。我们不会将您的数据传输到任何服务器。

## 权限使用

如需使用以下功能，我们会请求相应权限：

- **麦克风**：用于语音录制功能，您可以随时在系统设置中关闭
- **相册**：用于插入图片到笔记，您可以随时拒绝

## 您的权利

- 您可以随时删除应用来清除所有数据
- 您可以在应用内的回收站恢复或永久删除内容
- 回收站内容将在30天后自动清理

## 联系我们

如您对本隐私政策有任何疑问，请通过应用内反馈功能联系我们。

感谢您使用星海之岛！
`;

export default function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  const router = useSafeRouter();

  const renderContent = () => {
    const lines = PRIVACY_CONTENT.split('\n');
    return lines.map((line, index) => {
      if (line.startsWith('# ')) {
        return (
          <Text key={index} style={styles.h1}>
            {line.substring(2)}
          </Text>
        );
      }
      if (line.startsWith('## ')) {
        return (
          <Text key={index} style={styles.h2}>
            {line.substring(3)}
          </Text>
        );
      }
      if (line.startsWith('- **')) {
        const match = line.match(/- \*\*(.+?)\*\*：(.+)/);
        if (match) {
          return (
            <View key={index} style={styles.listItem}>
              <Text style={styles.boldText}>{match[1]}：</Text>
              <Text style={styles.normalText}>{match[2]}</Text>
            </View>
          );
        }
      }
      if (line.trim() === '') {
        return <View key={index} style={{ height: 8 }} />;
      }
      return (
        <Text key={index} style={styles.paragraph}>
          {line}
        </Text>
      );
    });
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#fbf6ee', '#f8f1e5', '#fbf6ee']}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#3e2e20" />
        </TouchableOpacity>
        <Text style={styles.title}>隐私政策</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#3e2e20',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 100,
  },
  h1: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#3e2e20',
    marginTop: 24,
    marginBottom: 16,
  },
  h2: {
    fontSize: 18,
    fontWeight: '600',
    color: '#3e2e20',
    marginTop: 20,
    marginBottom: 12,
  },
  paragraph: {
    fontSize: 15,
    color: '##6f5c49',
    lineHeight: 24,
    marginBottom: 8,
  },
  listItem: {
    flexDirection: 'row',
    marginBottom: 12,
    paddingLeft: 8,
  },
  boldText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#3e2e20',
  },
  normalText: {
    fontSize: 15,
    color: '##6f5c49',
    flex: 1,
  },
});

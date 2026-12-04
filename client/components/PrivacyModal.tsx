import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  Linking,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PRIVACY_AGREED_KEY = '@privacy_agreed';

interface PrivacyModalProps {
  visible: boolean;
  onAgree: () => void;
  onReadMore?: () => void;
}

export default function PrivacyModal({ visible, onAgree, onReadMore }: PrivacyModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
    >
      <View style={styles.overlay}>
        <View style={styles.modal}>
          {/* 标题 */}
          <View style={styles.header}>
            <Text style={styles.title}>隐私保护</Text>
            <Text style={styles.subtitle}>感谢你信任星海之岛</Text>
          </View>

          {/* 图标 */}
          <View style={styles.iconContainer}>
            <Text style={styles.icon}>🔒</Text>
          </View>

          {/* 说明 */}
          <ScrollView 
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.section}>
              <View style={styles.sectionItem}>
                <Text style={styles.sectionEmoji}>📱</Text>
                <View style={styles.sectionText}>
                  <Text style={styles.sectionTitle}>本地存储</Text>
                  <Text style={styles.sectionDesc}>
                    所有数据仅保存在你的设备上，不会上传到任何服务器
                  </Text>
                </View>
              </View>

              <View style={styles.sectionItem}>
                <Text style={styles.sectionEmoji}>🛡️</Text>
                <View style={styles.sectionText}>
                  <Text style={styles.sectionTitle}>隐私优先</Text>
                  <Text style={styles.sectionDesc}>
                    我们不会收集、追踪或分享你的任何个人信息
                  </Text>
                </View>
              </View>

              <View style={styles.sectionItem}>
                <Text style={styles.sectionEmoji}>📋</Text>
                <View style={styles.sectionText}>
                  <Text style={styles.sectionTitle}>权限说明</Text>
                  <Text style={styles.sectionDesc}>
                    如需使用语音、相机等功能，会请求相应权限，你可以随时拒绝
                  </Text>
                </View>
              </View>
            </View>

            {/* 隐私政策链接 */}
            <TouchableOpacity 
              style={styles.policyLink}
              onPress={onReadMore}
            >
              <Text style={styles.policyText}>阅读完整隐私政策</Text>
              <Feather name="chevron-right" size={16} color="#D4A574" />
            </TouchableOpacity>
          </ScrollView>

          {/* 按钮 */}
          <View style={styles.buttons}>
            <TouchableOpacity
              style={styles.agreeButton}
              onPress={async () => {
                await AsyncStorage.setItem(PRIVACY_AGREED_KEY, 'true');
                onAgree();
              }}
            >
              <Text style={styles.agreeText}>同意并继续</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export const checkPrivacyAgreed = async (): Promise<boolean> => {
  try {
    const agreed = await AsyncStorage.getItem(PRIVACY_AGREED_KEY);
    return agreed === 'true';
  } catch {
    return false;
  }
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modal: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFF',
    borderRadius: 28,
    overflow: 'hidden',
  },
  header: {
    alignItems: 'center',
    paddingTop: 28,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5D4E37',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    color: '#A89B8C',
  },
  iconContainer: {
    alignItems: 'center',
    marginVertical: 24,
  },
  icon: {
    fontSize: 60,
  },
  content: {
    maxHeight: 300,
    paddingHorizontal: 24,
  },
  section: {
    marginBottom: 20,
  },
  sectionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  sectionEmoji: {
    fontSize: 24,
    marginRight: 12,
  },
  sectionText: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#5D4E37',
    marginBottom: 4,
  },
  sectionDesc: {
    fontSize: 13,
    color: '#A89B8C',
    lineHeight: 18,
  },
  policyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginBottom: 8,
  },
  policyText: {
    fontSize: 14,
    color: '#D4A574',
    marginRight: 4,
  },
  buttons: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 28,
  },
  agreeButton: {
    backgroundColor: '#D4A574',
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  agreeText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
});

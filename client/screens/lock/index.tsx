import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Animated,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import * as LocalAuthentication from 'expo-local-authentication';
import { useTheme } from '@/hooks/useXingfu';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { lock } from '@/utils/storage';

type LockMode = 'locked' | 'setup' | 'verify' | 'disabled';

export default function LockScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const router = useSafeRouter();

  const [mode, setMode] = useState<LockMode>('locked');
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isSettingUp, setIsSettingUp] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [shakeAnim] = useState(new Animated.Value(0));
  const [hasHardware, setHasHardware] = useState(false);
  const [supportedTypes, setSupportedTypes] = useState<string[]>([]);

  const checkLockStatus = async () => {
    const isEnabled = await lock.isEnabled();
    if (isEnabled) {
      setMode('locked');
    } else {
      setMode('disabled');
    }
  };

  const checkBiometric = async () => {
    const compatible = await LocalAuthentication.hasHardwareAsync();
    setHasHardware(compatible);
    
    if (compatible) {
      const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
      const typeNames = types.map(t => {
        switch (t) {
          case LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION:
            return '面容';
          case LocalAuthentication.AuthenticationType.FINGERPRINT:
            return '指纹';
          default:
            return '';
        }
      }).filter(Boolean);
      setSupportedTypes(typeNames);
      
      const enabled = await lock.isBiometricEnabled();
      setBiometricEnabled(enabled);
    }
  };

  useEffect(() => {
    checkLockStatus();
    checkBiometric();
  }, []);

  const shake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const handleNumberPress = (num: string) => {
    if (pin.length < 4) {
      const newPin = pin + num;
      setPin(newPin);
      
      if (newPin.length === 4) {
        if (isSettingUp) {
          if (!confirmPin) {
            setConfirmPin(newPin);
            setPin('');
          } else {
            if (newPin === confirmPin) {
              handleSetupComplete(newPin);
            } else {
              shake();
              Alert.alert('错误', '两次输入的密码不一致，请重新设置');
              setPin('');
              setConfirmPin('');
            }
          }
        } else {
          verifyPin(newPin);
        }
      }
    }
  };

  const handleDelete = () => {
    if (pin.length > 0) {
      setPin(pin.slice(0, -1));
    }
  };

  const verifyPin = async (enteredPin: string) => {
    const savedPin = await lock.getPin();
    if (enteredPin === savedPin) {
      // 解锁成功
      setMode('disabled');
      setPin('');
    } else {
      shake();
      setPin('');
    }
  };

  const handleSetupComplete = async (newPin: string) => {
    await lock.setPin(newPin);
    await lock.setEnabled(true);
    if (biometricEnabled) {
      await lock.setBiometricEnabled(true);
    }
    setPin('');
    setConfirmPin('');
    setIsSettingUp(false);
    setMode('disabled');
    Alert.alert('设置成功', '您的隐私锁已启用');
  };

  const handleBiometricAuth = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: '验证身份',
        fallbackLabel: '使用密码',
      });
      
      if (result.success) {
        setMode('disabled');
      }
    } catch (error) {
      console.error('Biometric auth error:', error);
    }
  };

  const handleDisableLock = () => {
    Alert.alert(
      '关闭隐私锁',
      '确定要关闭隐私锁吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定',
          onPress: async () => {
            await lock.setEnabled(false);
            await lock.setBiometricEnabled(false);
            setMode('disabled');
            setBiometricEnabled(false);
          },
        },
      ]
    );
  };

  const handleForgetPassword = () => {
    Alert.alert(
      '忘记密码',
      '忘记密码将清空所有数据，确定要继续吗？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '确定',
          style: 'destructive',
          onPress: async () => {
            await lock.setPin('');
            await lock.setEnabled(false);
            await lock.setBiometricEnabled(false);
            // 这里可以添加清空数据的逻辑
            setMode('disabled');
            setBiometricEnabled(false);
            Alert.alert('已重置', '请重新设置隐私锁');
          },
        },
      ]
    );
  };

  const toggleBiometric = async () => {
    if (!biometricEnabled) {
      try {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: '验证身份以启用生物识别',
        });
        
        if (result.success) {
          setBiometricEnabled(true);
          await lock.setBiometricEnabled(true);
        }
      } catch (error) {
        console.error('Biometric setup error:', error);
      }
    } else {
      setBiometricEnabled(false);
      await lock.setBiometricEnabled(false);
    }
  };

  const renderDots = () => {
    return (
      <Animated.View 
        style={[
          styles.dotsContainer, 
          { transform: [{ translateX: shakeAnim }] }
        ]}
      >
        {[0, 1, 2, 3].map(i => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                backgroundColor: pin.length > i 
                  ? '#8B5CF6' 
                  : colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          />
        ))}
      </Animated.View>
    );
  };

  const renderNumberPad = () => {
    const numbers = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
      ['', '0', 'del'],
    ];

    return (
      <View style={styles.numberPad}>
        {numbers.map((row, rowIndex) => (
          <View key={rowIndex} style={styles.numberRow}>
            {row.map((num, numIndex) => (
              <TouchableOpacity
                key={numIndex}
                style={[
                  styles.numberButton,
                  num === '' && styles.emptyButton,
                ]}
                onPress={() => {
                  if (num === 'del') {
                    handleDelete();
                  } else if (num !== '') {
                    handleNumberPress(num);
                  }
                }}
                disabled={num === ''}
              >
                {num === 'del' ? (
                  <Feather name="delete" size={24} color={colors.foreground} />
                ) : (
                  <Text style={[styles.numberText, { color: colors.foreground }]}>
                    {num}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </View>
    );
  };

  // 禁用状态
  if (mode === 'disabled') {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={isDark 
            ? ['#0D1026', '#1E1B4B', '#0D1026'] 
            : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>隐私锁</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.lockIcon}>
            <Feather name="lock" size={48} color="#8B5CF6" />
          </View>
          <Text style={[styles.lockStatus, { color: colors.muted }]}>
            隐私锁已关闭
          </Text>

          <TouchableOpacity
            style={[styles.enableButton, { backgroundColor: '#8B5CF6' }]}
            onPress={() => {
              setIsSettingUp(true);
              setMode('setup');
            }}
          >
            <Feather name="unlock" size={20} color="#FFF" />
            <Text style={styles.enableButtonText}>启用隐私锁</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // 设置状态
  if (mode === 'setup' || isSettingUp) {
    return (
      <View style={styles.container}>
        <LinearGradient
          colors={isDark 
            ? ['#0D1026', '#1E1B4B', '#0D1026'] 
            : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
          style={StyleSheet.absoluteFill}
        />

        <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
          <TouchableOpacity onPress={() => {
            setIsSettingUp(false);
            setMode('disabled');
            setPin('');
            setConfirmPin('');
          }} style={styles.backButton}>
            <Feather name="x" size={24} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>设置密码</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.content}>
          <View style={styles.lockIcon}>
            <Feather name="lock" size={48} color="#8B5CF6" />
          </View>
          
          <Text style={[styles.setupTitle, { color: colors.foreground }]}>
            {confirmPin ? '确认密码' : '设置密码'}
          </Text>
          <Text style={[styles.setupHint, { color: colors.muted }]}>
            {confirmPin ? '请再次输入密码' : '请输入4位数字密码'}
          </Text>

          {renderDots()}
          {renderNumberPad()}

          {/* 生物识别选项 */}
          {hasHardware && supportedTypes.length > 0 && (
            <TouchableOpacity
              style={[styles.biometricButton, { backgroundColor: colors.surface }]}
              onPress={toggleBiometric}
            >
              <Feather 
                name={supportedTypes.includes('面容') ? 'user' : 'lock'} 
                size={24} 
                color={biometricEnabled ? '#8B5CF6' : colors.muted} 
              />
              <Text style={[styles.biometricText, { color: colors.foreground }]}>
                启用{supportedTypes[0]}解锁
              </Text>
              <View style={[
                styles.biometricToggle,
                { backgroundColor: biometricEnabled ? '#10B981' : colors.surfaceElevated }
              ]}>
                <Text style={{ color: '#FFF', fontSize: 12 }}>
                  {biometricEnabled ? '开' : '关'}
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }

  // 解锁状态
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={isDark 
          ? ['#0D1026', '#1E1B4B', '#0D1026'] 
          : ['#FFFBF5', '#FFF9F0', '#FFFBF5']}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>隐私锁</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <View style={styles.lockIcon}>
          <Feather name="lock" size={48} color="#8B5CF6" />
        </View>
        
        <Text style={[styles.setupTitle, { color: colors.foreground }]}>
          输入密码
        </Text>
        <Text style={[styles.setupHint, { color: colors.muted }]}>
          请输入4位数字密码
        </Text>

        {renderDots()}
        {renderNumberPad()}

        {/* 生物识别按钮 */}
        {biometricEnabled && hasHardware && (
          <TouchableOpacity
            style={[styles.biometricButton, { backgroundColor: colors.surface }]}
            onPress={handleBiometricAuth}
          >
            <Feather 
              name={supportedTypes.includes('面容') ? 'user' : 'lock'} 
              size={24} 
              color="#8B5CF6" 
            />
            <Text style={[styles.biometricText, { color: colors.foreground }]}>
              使用{supportedTypes[0]}解锁
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.forgetButton}
          onPress={handleForgetPassword}
        >
          <Text style={[styles.forgetText, { color: colors.muted }]}>
            忘记密码？
          </Text>
        </TouchableOpacity>
      </View>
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
  },
  content: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingTop: 40,
  },
  lockIcon: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(139, 92, 246, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  lockStatus: {
    fontSize: 16,
    marginBottom: 40,
  },
  setupTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  setupHint: {
    fontSize: 14,
    marginBottom: 30,
  },
  dotsContainer: {
    flexDirection: 'row',
    marginBottom: 40,
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginHorizontal: 12,
    borderWidth: 2,
  },
  numberPad: {
    width: '100%',
    maxWidth: 300,
  },
  numberRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
  },
  numberButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyButton: {
    backgroundColor: 'transparent',
  },
  numberText: {
    fontSize: 28,
    fontWeight: '500',
  },
  enableButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 25,
    gap: 8,
  },
  enableButtonText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
  },
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 16,
    marginTop: 30,
    gap: 12,
  },
  biometricText: {
    fontSize: 15,
    flex: 1,
  },
  biometricToggle: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  forgetButton: {
    marginTop: 30,
    padding: 10,
  },
  forgetText: {
    fontSize: 14,
  },
});

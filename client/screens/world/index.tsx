import React from 'react';
import { View, StyleSheet, Dimensions, Animated, Easing, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 花朵组件
const Flower: React.FC<{ x: number; delay: number }> = ({ x, delay }) => {
  const scaleAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      delay,
      friction: 3,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim, delay]);

  const colors = ['#FFB7C5', '#FF6B8A', '#FFD700', '#FF69B4', '#87CEEB'];
  const color = colors[Math.floor(Math.random() * colors.length)];

  return (
    <Animated.View
      style={[
        styles.flowerContainer,
        {
          left: x,
          bottom: SCREEN_HEIGHT * 0.15 + Math.random() * 20,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={[styles.flower, { backgroundColor: color }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '45deg' }] }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '90deg' }] }]} />
      <View style={[styles.flower, { backgroundColor: color, transform: [{ rotate: '135deg' }] }]} />
      <View style={styles.flowerCenter} />
    </Animated.View>
  );
};

export default function WorldScreen() {
  const insets = useSafeAreaInsets();
  const swayAnim = React.useRef(new Animated.Value(0)).current;
  const grassRefs = React.useRef<Animated.Value[]>([]);

  React.useEffect(() => {
    // 草随风摆动动画
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(swayAnim, {
          toValue: 1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(swayAnim, {
          toValue: -1,
          duration: 3000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [swayAnim]);

  // 生成草叶数据
  const grassBlades = React.useMemo(() => {
    const blades: Array<{ id: number; x: number; height: number; delay: number; color: string; depth: number }> = [];
    for (let i = 0; i < 80; i++) {
      blades.push({
        id: i,
        x: Math.random() * SCREEN_WIDTH,
        height: 40 + Math.random() * 80,
        delay: Math.random() * 2000,
        color: ['#228B22', '#32CD32', '#2E8B57', '#3CB371', '#66BB6A'][Math.floor(Math.random() * 5)],
        depth: 0.3 + Math.random() * 0.7,
      });
    }
    return blades;
  }, []);

  // 生成花朵数据
  const flowers = React.useMemo(() => {
    const flws: Array<{ id: number; x: number; delay: number }> = [];
    for (let i = 0; i < 20; i++) {
      flws.push({
        id: i,
        x: 20 + Math.random() * (SCREEN_WIDTH - 40),
        delay: i * 200,
      });
    }
    return flws;
  }, []);

  const rotation = swayAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-8deg', '8deg'],
  });

  return (
    <View style={styles.container}>
      {/* 天空渐变 */}
      <LinearGradient
        colors={['#87CEEB', '#98D8C8', '#90EE90']}
        style={StyleSheet.absoluteFill}
      />

      {/* 云朵 */}
      <View style={[styles.cloud, { top: insets.top + 30, left: 30 }]}>
        <View style={styles.cloudBall} />
        <View style={[styles.cloudBall, styles.cloudBall2]} />
        <View style={[styles.cloudBall, styles.cloudBall3]} />
      </View>
      <View style={[styles.cloud, { top: insets.top + 60, right: 50 }]}>
        <View style={[styles.cloudBall, { width: 30, height: 20 }]} />
        <View style={[styles.cloudBall, styles.cloudBall2, { width: 25, height: 18 }]} />
      </View>

      {/* 花朵 - 透视感 */}
      {flowers.map((flower) => (
        <Flower key={flower.id} x={flower.x} delay={flower.delay} />
      ))}

      {/* 草地 */}
      <View style={[styles.ground, { paddingBottom: insets.bottom + 20 }]}>
        {/* 草叶 - 近大远小 */}
        {grassBlades.map((blade) => (
          <Animated.View
            key={blade.id}
            style={[
              styles.grassBlade,
              {
                left: blade.x,
                height: blade.height * blade.depth,
                backgroundColor: blade.color,
                transform: [
                  { scaleY: blade.depth },
                  { rotate: rotation },
                ],
                opacity: 0.4 + blade.depth * 0.6,
              },
            ]}
          />
        ))}

        {/* 小房子 */}
        <Image
          source={require('@/assets/xiaofangzi.png')}
          style={styles.houseImage}
          resizeMode="contain"
        />

        {/* 提示文字 */}
        <View style={styles.tipContainer}>
          <Feather name="sun" size={20} color="#8B4513" />
          <Animated.Text style={styles.tipText}>你的灵感正在这片草地上生长...</Animated.Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#87CEEB',
  },
  cloud: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  cloudBall: {
    width: 40,
    height: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
  },
  cloudBall2: {
    width: 35,
    height: 28,
    marginLeft: -10,
  },
  cloudBall3: {
    width: 30,
    height: 24,
    marginLeft: -8,
  },
  ground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.35,
    backgroundColor: '#90EE90',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  grassBlade: {
    position: 'absolute',
    bottom: 0,
    width: 4,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    transformOrigin: 'bottom center',
  },
  flowerContainer: {
    position: 'absolute',
    alignItems: 'center',
  },
  flower: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  flowerCenter: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFD700',
  },
  houseImage: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.15,
    left: SCREEN_WIDTH / 2 - 60,
    width: 120,
    height: 120,
  },
  tipContainer: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tipText: {
    fontSize: 16,
    color: '#8B4513',
    fontWeight: '500',
  },
});

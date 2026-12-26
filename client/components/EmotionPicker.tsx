import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';

interface EmotionPickerProps {
  visible: boolean;
  selected?: string;
  onSelect: (emoji: string) => void;
  onClose: () => void;
}

const EMOTIONS = [
  { emoji: '😊', label: '开心', color: '#FCD34D' },
  { emoji: '😢', label: '难过', color: '#7b9e6b' },
  { emoji: '😤', label: '生气', color: '#F87171' },
  { emoji: '😴', label: '困倦', color: '#f3e6d3' },
  { emoji: '🤔', label: '思考', color: '#34D399' },
  { emoji: '😎', label: '得意', color: '#FB923C' },
  { emoji: '🥰', label: '幸福', color: '#F472B6' },
  { emoji: '😰', label: '焦虑', color: '#B7A68F' },
  { emoji: '😌', label: '平静', color: '#7b9e6b' },
  { emoji: '🤩', label: '兴奋', color: '#FBBF24' },
  { emoji: '😐', label: '一般', color: '#9a8674' },
  { emoji: '😷', label: '不适', color: '#9a8674' },
];

export default function EmotionPicker({ 
  visible, 
  selected, 
  onSelect, 
  onClose 
}: EmotionPickerProps) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <TouchableOpacity 
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <View style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>选择心情</Text>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.closeText}>完成</Text>
            </TouchableOpacity>
          </View>
          
          <View style={styles.grid}>
            {EMOTIONS.map((emotion, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.emotionItem,
                  selected === emotion.emoji && {
                    backgroundColor: emotion.color + '30',
                    borderColor: emotion.color,
                  },
                ]}
                onPress={() => onSelect(emotion.emoji)}
              >
                <Text style={styles.emoji}>{emotion.emoji}</Text>
                <Text style={[
                  styles.label,
                  selected === emotion.emoji && { color: emotion.color }
                ]}>
                  {emotion.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#3e2e20',
  },
  closeText: {
    fontSize: 15,
    color: '#b07b4f',
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  emotionItem: {
    width: '22%',
    aspectRatio: 1,
    backgroundColor: '#f6edde',
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emoji: {
    fontSize: 28,
    marginBottom: 4,
  },
  label: {
    fontSize: 11,
    color: '#9a8674',
    fontWeight: '500',
  },
});

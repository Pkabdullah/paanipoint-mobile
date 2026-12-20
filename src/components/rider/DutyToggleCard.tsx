import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Power } from 'lucide-react-native';

interface DutyToggleCardProps {
  onDuty: boolean;
  lang: 'en' | 'ur';
  onToggle: () => void;
}

export function DutyToggleCard({ onDuty, lang, onToggle }: DutyToggleCardProps) {
  return (
    <TouchableOpacity
      onPress={onToggle}
      activeOpacity={0.9}
      accessibilityRole="switch"
      accessibilityState={{ checked: onDuty }}
      style={{
        marginTop: 14,
        backgroundColor: onDuty ? '#FFFFFF' : 'rgba(15, 23, 42, 0.58)',
        borderRadius: 18,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        borderWidth: 1.5,
        borderColor: onDuty ? '#7DD3FC' : 'rgba(255, 255, 255, 0.22)',
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 19,
            backgroundColor: onDuty ? '#DCFCE7' : 'rgba(148, 163, 184, 0.22)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Power size={18} color={onDuty ? '#15803D' : '#E2E8F0'} />
        </View>

        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: onDuty ? '#16A34A' : '#94A3B8',
              }}
            />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 15,
                color: onDuty ? '#0F172A' : '#FFFFFF',
              }}
            >
              {onDuty
                ? lang === 'en'
                  ? 'On Duty'
                  : 'ڈیوٹی پر ہیں'
                : lang === 'en'
                ? 'Off Duty'
                : 'آف ڈیوٹی'}
            </Text>
          </View>
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 12,
              color: onDuty ? '#475569' : '#CBD5E1',
              marginTop: 2,
            }}
          >
            {onDuty
              ? lang === 'en'
                ? 'Tap switch to go offline'
                : 'آف لائن ہونے کے لیے سوئچ دبائیں'
              : lang === 'en'
              ? 'Tap switch to start shift'
              : 'شفٹ شروع کرنے کے لیے سوئچ دبائیں'}
          </Text>
        </View>
      </View>

      {/* Tactile Pill Track + Thumb */}
      <View
        style={{
          width: 56,
          height: 32,
          borderRadius: 16,
          padding: 3,
          backgroundColor: onDuty ? '#16A34A' : '#475569',
          justifyContent: 'center',
          alignItems: onDuty ? 'flex-end' : 'flex-start',
        }}
      >
        <View
          style={{
            width: 26,
            height: 26,
            borderRadius: 13,
            backgroundColor: '#FFFFFF',
          }}
        />
      </View>
    </TouchableOpacity>
  );
}
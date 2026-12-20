import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Radio } from 'lucide-react-native';
import { OwnerPresenceMode } from './useOwnerPresence';

interface OwnerPresencePillProps {
  isOnline: boolean;
  mode: OwnerPresenceMode;
  onCycleMode: () => void;
}

export function OwnerPresencePill({
  isOnline,
  mode,
  onCycleMode,
}: OwnerPresencePillProps) {
  const modeLabel =
    mode === 'auto' ? 'Auto' : mode === 'manual_online' ? 'Pinned On' : 'Offline';

  return (
    <TouchableOpacity
      onPress={onCycleMode}
      activeOpacity={0.85}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 999,
        backgroundColor: isOnline ? '#DCFCE7' : '#F1F5F9',
        borderWidth: 1,
        borderColor: isOnline ? '#86EFAC' : '#CBD5E1',
      }}
    >
      <View
        style={{
          width: 7,
          height: 7,
          borderRadius: 4,
          backgroundColor: isOnline ? '#16A34A' : '#64748B',
        }}
      />
      <Radio size={13} color={isOnline ? '#15803D' : '#475569'} />
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 11.5,
          color: isOnline ? '#15803D' : '#334155',
        }}
      >
        {isOnline ? 'Live' : 'Offline'} • {modeLabel}
      </Text>
    </TouchableOpacity>
  );
}
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Package, User } from 'lucide-react-native';

export type RiderNavTab = 'deliveries' | 'profile';

interface RiderBottomNavProps {
  activeTab: RiderNavTab;
  pendingCount: number;
  lang: 'en' | 'ur';
  onSelectTab: (tab: RiderNavTab) => void;
  onTriggerHaptic: () => void;
}

export function RiderBottomNav({
  activeTab,
  pendingCount,
  lang,
  onSelectTab,
  onTriggerHaptic,
}: RiderBottomNavProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: '#FFFFFF',
        borderTopWidth: 1,
        borderTopColor: '#E2E8F0',
        paddingTop: 8,
        paddingBottom: Math.max(insets.bottom, 10),
        paddingHorizontal: 16,
      }}
    >
      <TouchableOpacity
        onPress={() => {
          onTriggerHaptic();
          onSelectTab('deliveries');
        }}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
          paddingVertical: 4,
        }}
      >
        <View style={{ position: 'relative' }}>
          <Package size={20} color={activeTab === 'deliveries' ? '#0284C7' : '#64748B'} />
          {pendingCount > 0 ? (
            <View
              style={{
                position: 'absolute',
                top: -5,
                right: -11,
                backgroundColor: '#0284C7',
                borderRadius: 999,
                paddingHorizontal: 5,
                minWidth: 16,
                height: 16,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 10, color: '#FFFFFF' }}>
                {pendingCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 11.5,
            color: activeTab === 'deliveries' ? '#0284C7' : '#64748B',
          }}
        >
          {lang === 'en' ? 'Deliveries' : 'ڈیلیوری'}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => {
          onTriggerHaptic();
          onSelectTab('profile');
        }}
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: 3,
          paddingVertical: 4,
        }}
      >
        <User size={20} color={activeTab === 'profile' ? '#0284C7' : '#64748B'} />
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 11.5,
            color: activeTab === 'profile' ? '#0284C7' : '#64748B',
          }}
        >
          {lang === 'en' ? 'Profile' : 'پروفائل'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
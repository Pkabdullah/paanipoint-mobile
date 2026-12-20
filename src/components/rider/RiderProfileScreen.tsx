import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, Building2, Globe, LogOut, Hash, Truck } from 'lucide-react-native';

interface RiderProfileScreenProps {
  riderName: string;
  plantName: string;
  riderCode?: string | null;
  vehicle?: string | null;
  onDuty: boolean;
  lang: 'en' | 'ur';
  onToggleLang: () => void;
  onLogout: () => void;
  onTriggerHaptic: () => void;
}

export function RiderProfileScreen({
  riderName,
  plantName,
  riderCode,
  vehicle,
  onDuty,
  lang,
  onToggleLang,
  onLogout,
  onTriggerHaptic,
}: RiderProfileScreenProps) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F0F9FF' }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 18, paddingBottom: 32, gap: 14 }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 20,
            color: '#0F172A',
          }}
        >
          {lang === 'en' ? 'Rider Profile' : 'پروفائل'}
        </Text>

        {/* Identity Card */}
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 18,
            borderWidth: 1,
            borderColor: '#BAE6FD',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: '#E0F2FE',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <User size={26} color="#0284C7" />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 18,
                color: '#0F172A',
              }}
            >
              {riderName}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 }}>
              <Building2 size={14} color="#475569" />
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13,
                  color: '#475569',
                }}
              >
                {plantName}
              </Text>
            </View>
          </View>

          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              backgroundColor: onDuty ? '#DCFCE7' : '#F1F5F9',
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                color: onDuty ? '#15803D' : '#475569',
              }}
            >
              {onDuty ? 'ON DUTY' : 'OFF DUTY'}
            </Text>
          </View>
        </View>

        {/* Details Card */}
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            gap: 12,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Hash size={16} color="#0284C7" />
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#475569' }}>
                {lang === 'en' ? 'Rider ID' : 'رائیڈر آئی ڈی'}
              </Text>
            </View>
            <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13.5, color: '#0F172A' }}>
              {riderCode || '—'}
            </Text>
          </View>

          <View style={{ height: 1, backgroundColor: '#F1F5F9' }} />

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Truck size={16} color="#0284C7" />
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#475569' }}>
                {lang === 'en' ? 'Vehicle' : 'گاڑی'}
              </Text>
            </View>
            <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13.5, color: '#0F172A' }}>
              {vehicle || 'Bike + Bottle Rack'}
            </Text>
          </View>

          <View style={{ height: 1, backgroundColor: '#F1F5F9' }} />

          <TouchableOpacity
            onPress={() => {
              onTriggerHaptic();
              onToggleLang();
            }}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 4,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Globe size={16} color="#0284C7" />
              <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13.5, color: '#0F172A' }}>
                {lang === 'en' ? 'Language' : 'زبان'}
              </Text>
            </View>
            <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 13, color: '#0284C7' }}>
              {lang === 'en' ? 'English → اردو' : 'اردو → English'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Logout Action */}
        <TouchableOpacity
          onPress={() => {
            onTriggerHaptic();
            onLogout();
          }}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            paddingVertical: 14,
            borderRadius: 16,
            backgroundColor: '#FEF2F2',
            borderWidth: 1,
            borderColor: '#FECACA',
            marginTop: 4,
          }}
        >
          <LogOut size={18} color="#DC2626" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15,
              color: '#DC2626',
            }}
          >
            {lang === 'en' ? 'Log Out' : 'لاگ آؤٹ'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
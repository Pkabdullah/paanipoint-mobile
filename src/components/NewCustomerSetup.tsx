import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Image,
  ImageSourcePropType,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, MapPin, ArrowRight, ArrowLeft } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

export type PlaceType = 'home' | 'shop' | 'office' | 'mosque';
export type HomeSubType = 'house' | 'flat';

export interface CustomerProfile {
  name: string;
  placeType: PlaceType;
  homeSubType?: HomeSubType;
  hasLift?: boolean;
  floor?: string;
  area: string;
  address: string;
}

interface NewCustomerSetupProps {
  phone: string;
  initialProfile?: Partial<CustomerProfile>;
  onSaveProfile: (profile: CustomerProfile) => void;
  onBack?: () => void;
}

const KARACHI_AREAS = [
  'Federal B Area',
  'Gulshan-e-Iqbal',
  'North Nazimabad',
  'Gulistan-e-Johar',
  'PECHS / Tariq Rd',
  'DHA / Clifton',
];

const FLOOR_OPTIONS = [
  'Ground',
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
  '9th',
  '10th',
];

const VENUE_OPTIONS: {
  id: PlaceType;
  label: string;
  urdu: string;
  accent: string;
  tint: string;
  iconSource: ImageSourcePropType;
}[] = [
  {
    id: 'home',
    label: 'Home',
    urdu: 'گھر',
    accent: '#0284C7',
    tint: '#E0F2FE',
    iconSource: require('../../assets/onboarding/apartment.png'),
  },
  {
    id: 'shop',
    label: 'Shop',
    urdu: 'دکان',
    accent: '#D97706',
    tint: '#FEF3C7',
    iconSource: require('../../assets/onboarding/store.png'),
  },
  {
    id: 'office',
    label: 'Office',
    urdu: 'آفس',
    accent: '#0C4A6E',
    tint: '#E0F2FE',
    iconSource: require('../../assets/onboarding/workplace.png'),
  },
  {
    id: 'mosque',
    label: 'Mosque',
    urdu: 'مسجد',
    accent: '#0D9488',
    tint: '#CCFBF1',
    iconSource: require('../../assets/onboarding/mosque.png'),
  },
];

function normalizePhoneDigits(raw?: string | null): string {
  return String(raw || '').replace(/\D/g, '');
}

export async function loadCustomerProfileFromSupabase(
  fallbackPhone?: string
): Promise<CustomerProfile | null> {
  const { data: sessionRes } = await supabase.auth.getSession();
  const authUser = sessionRes?.session?.user;

  let appUser: { id: string } | null = null;

  if (authUser?.id) {
    const { data: byAuth } = await supabase
      .from('users')
      .select('id')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();
    appUser = byAuth;
  }

  const normalizedPhone = normalizePhoneDigits(authUser?.phone || fallbackPhone);
  if (!appUser && normalizedPhone) {
    const { data: byPhone } = await supabase
      .from('users')
      .select('id')
      .eq('phone', normalizedPhone)
      .maybeSingle();
    appUser = byPhone;
  }

  if (!appUser?.id) return null;

  const { data: row } = await supabase
    .from('customer_profiles')
    .select('*')
    .eq('user_id', appUser.id)
    .maybeSingle();

  if (!row) return null;

  return {
    name: row.full_name,
    placeType: (row.place_type as PlaceType) || 'home',
    homeSubType: (row.home_sub_type as HomeSubType) || undefined,
    hasLift: typeof row.has_lift === 'boolean' ? row.has_lift : undefined,
    floor: row.floor || undefined,
    area: row.area,
    address: row.address,
  };
}

export async function persistCustomerProfileToSupabase(
  profile: CustomerProfile,
  phone?: string
): Promise<{ ok: boolean; error?: string }> {
  const { data: sessionRes } = await supabase.auth.getSession();
  const authUser = sessionRes?.session?.user;
  const normalizedPhone = normalizePhoneDigits(authUser?.phone || phone);

  let appUser: { id: string } | null = null;

  if (authUser?.id) {
    const { data: byAuth, error: authErr } = await supabase
      .from('users')
      .select('id')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();
    if (authErr) {
      return { ok: false, error: authErr.message };
    }
    appUser = byAuth;
  }

  if (!appUser && normalizedPhone) {
    const { data: byPhone, error: phoneErr } = await supabase
      .from('users')
      .select('id')
      .eq('phone', normalizedPhone)
      .maybeSingle();
    if (phoneErr) {
      return { ok: false, error: phoneErr.message };
    }
    appUser = byPhone;
  }

  if (!appUser?.id) {
    return {
      ok: false,
      error: 'Could not find user record.',
    };
  }

  const { error: updateUserErr } = await supabase
    .from('users')
    .update({
      full_name: profile.name.trim(),
      ...(authUser?.id ? { auth_user_id: authUser.id } : {}),
    })
    .eq('id', appUser.id);

  if (updateUserErr) {
    return { ok: false, error: updateUserErr.message };
  }

  const { error: custErr } = await supabase.from('customer_profiles').upsert(
    {
      user_id: appUser.id,
      full_name: profile.name.trim(),
      place_type: profile.placeType,
      home_sub_type: profile.homeSubType ?? null,
      has_lift: profile.hasLift ?? null,
      floor: profile.floor ?? null,
      area: profile.area,
      address: profile.address.trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (custErr) {
    return { ok: false, error: custErr.message };
  }

  return { ok: true };
}

export function NewCustomerSetup({
  phone,
  initialProfile,
  onSaveProfile,
  onBack,
}: NewCustomerSetupProps) {
  const [placeType, setPlaceType] = useState<PlaceType>(
    initialProfile?.placeType ?? 'home'
  );
  const [homeSubType, setHomeSubType] = useState<HomeSubType>(
    initialProfile?.homeSubType ?? 'house'
  );
  const [hasLift, setHasLift] = useState<boolean>(
    initialProfile?.hasLift ?? false
  );
  const [floor, setFloor] = useState<string>(initialProfile?.floor ?? '1st');

  const [name, setName] = useState(initialProfile?.name ?? '');
  const [selectedArea, setSelectedArea] = useState<string>(
    initialProfile?.area ?? 'Federal B Area'
  );
  const [address, setAddress] = useState(initialProfile?.address ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleSubmit = async () => {
    if (saving) return;

    const trimmedName = name.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName) {
      setError('Please enter your name.');
      return;
    }
    if (!trimmedAddress) {
      setError('Please enter your house, shop, office, or mosque address.');
      return;
    }

    const isFlat = placeType === 'home' && homeSubType === 'flat';
    const nextProfile: CustomerProfile = {
      name: trimmedName,
      placeType,
      homeSubType: placeType === 'home' ? homeSubType : undefined,
      hasLift: isFlat ? hasLift : undefined,
      floor: isFlat ? floor : undefined,
      area: selectedArea,
      address: trimmedAddress,
    };

    try {
      setSaving(true);
      setError(null);
      const res = await persistCustomerProfileToSupabase(nextProfile);
      if (!res.ok) {
        setError(res.error || 'Could not save profile to database.');
        return;
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }

      onSaveProfile(nextProfile);
    } catch (err: any) {
      setError(err?.message || 'Unexpected error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const activeVenueLabel =
    VENUE_OPTIONS.find((v) => v.id === placeType)?.label ?? 'Home';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 32,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back Button */}
          <TouchableOpacity
            onPress={() => {
              triggerHaptic();
              if (onBack) onBack();
            }}
            activeOpacity={0.85}
            style={{
              alignSelf: 'flex-start',
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#E2E8F0',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              marginBottom: 14,
            }}
          >
            <ArrowLeft size={16} color="#0C4A6E" strokeWidth={2.2} />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 12.5,
                color: '#0C4A6E',
                marginLeft: 5,
              }}
            >
              Back
            </Text>
          </TouchableOpacity>

          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 24,
              color: '#0C4A6E',
              lineHeight: 31,
            }}
          >
            Where are we delivering?
          </Text>
          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 13.5,
              color: '#64748B',
              lineHeight: 20,
              marginTop: 5,
              marginBottom: 18,
            }}
          >
            One-time setup for {phone}. Choose Home, Shop, Office, or Mosque so
            your plant rider knows your exact drop point.
          </Text>

          {/* Main Card */}
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 24,
              padding: 18,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              shadowColor: '#0C4A6E',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.05,
              shadowRadius: 14,
              elevation: 2,
            }}
          >
            {/* 1. Delivery Location Type */}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: '#0C4A6E',
                marginBottom: 10,
              }}
            >
              Delivery Location Type
            </Text>

            <View style={{ gap: 10, marginBottom: 16 }}>
              {[0, 2].map((startIdx) => (
                <View key={startIdx} style={{ flexDirection: 'row', gap: 10 }}>
                  {VENUE_OPTIONS.slice(startIdx, startIdx + 2).map((item) => {
                    const selected = placeType === item.id;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        onPress={() => {
                          triggerHaptic();
                          setPlaceType(item.id);
                          if (error) setError(null);
                        }}
                        activeOpacity={0.85}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingVertical: 12,
                          paddingHorizontal: 12,
                          borderRadius: 16,
                          borderWidth: selected ? 2 : 1,
                          borderColor: selected ? item.accent : '#E2E8F0',
                          backgroundColor: selected ? '#F8FAFC' : '#FFFFFF',
                        }}
                      >
                        <View
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            backgroundColor: selected ? item.tint : '#F1F5F9',
                            alignItems: 'center',
                            justifyContent: 'center',
                            marginRight: 10,
                          }}
                        >
                          <Image
                            source={item.iconSource}
                            style={{ width: 22, height: 22 }}
                            resizeMode="contain"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 13.5,
                              color: selected ? item.accent : '#0C4A6E',
                            }}
                          >
                            {item.label}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: 'Inter_500Medium',
                              fontSize: 11,
                              color: '#64748B',
                              marginTop: 1,
                            }}
                          >
                            {item.urdu}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* Simple Home vs Flat Toggle (Only shown when Home is selected) */}
            {placeType === 'home' ? (
              <View
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: 16,
                  padding: 12,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  marginBottom: 18,
                }}
              >
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(
                    [
                      { id: 'house', label: 'House / Ground' },
                      { id: 'flat', label: 'Apartment / Flat' },
                    ] as const
                  ).map((opt) => {
                    const active = homeSubType === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => {
                          triggerHaptic();
                          setHomeSubType(opt.id);
                        }}
                        activeOpacity={0.85}
                        style={{
                          flex: 1,
                          paddingVertical: 9,
                          borderRadius: 11,
                          backgroundColor: active ? '#0284C7' : '#FFFFFF',
                          borderWidth: 1,
                          borderColor: active ? '#0284C7' : '#CBD5E1',
                          alignItems: 'center',
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 12,
                            color: active ? '#FFFFFF' : '#475569',
                          }}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* If Flat: Lift Yes/No + Floor */}
                {homeSubType === 'flat' ? (
                  <View style={{ marginTop: 12, gap: 10 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: '#0C4A6E',
                        }}
                      >
                        Lift Available?
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {[
                          { val: true, label: 'Yes' },
                          { val: false, label: 'No' },
                        ].map((opt) => {
                          const active = hasLift === opt.val;
                          return (
                            <TouchableOpacity
                              key={opt.label}
                              onPress={() => {
                                triggerHaptic();
                                setHasLift(opt.val);
                              }}
                              style={{
                                paddingHorizontal: 14,
                                paddingVertical: 6,
                                borderRadius: 999,
                                backgroundColor: active ? '#0284C7' : '#FFFFFF',
                                borderWidth: 1,
                                borderColor: active ? '#0284C7' : '#CBD5E1',
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: 'PlusJakartaSans_700Bold',
                                  fontSize: 11.5,
                                  color: active ? '#FFFFFF' : '#475569',
                                }}
                              >
                                {opt.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>

                    <View>
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: '#0C4A6E',
                          marginBottom: 6,
                        }}
                      >
                        Select Floor
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6 }}
                      >
                        {FLOOR_OPTIONS.map((f) => {
                          const active = floor === f;
                          return (
                            <TouchableOpacity
                              key={f}
                              onPress={() => {
                                triggerHaptic();
                                setFloor(f);
                              }}
                              style={{
                                minWidth: 52,
                                paddingHorizontal: 12,
                                paddingVertical: 7,
                                borderRadius: 10,
                                backgroundColor: active ? '#0284C7' : '#FFFFFF',
                                borderWidth: 1,
                                borderColor: active ? '#0284C7' : '#CBD5E1',
                                alignItems: 'center',
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: 'PlusJakartaSans_700Bold',
                                  fontSize: 11.5,
                                  color: active ? '#FFFFFF' : '#475569',
                                }}
                              >
                                {f}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* 2. Full Name */}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: '#0C4A6E',
                marginBottom: 8,
              }}
            >
              Your Full Name
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F8FAFC',
                borderWidth: 1.5,
                borderColor: '#E2E8F0',
                borderRadius: 14,
                paddingHorizontal: 13,
                height: 48,
                marginBottom: 18,
              }}
            >
              <User size={17} color="#64748B" />
              <TextInput
                value={name}
                onChangeText={(t) => {
                  setName(t);
                  if (error) setError(null);
                }}
                placeholder="e.g. Ahmed Raza"
                placeholderTextColor="#94A3B8"
                style={{
                  flex: 1,
                  marginLeft: 10,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 14,
                  color: '#0C4A6E',
                }}
              />
            </View>

            {/* 3. Karachi Area */}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: '#0C4A6E',
                marginBottom: 10,
              }}
            >
              Select Karachi Area / Town
            </Text>
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 18,
              }}
            >
              {KARACHI_AREAS.map((area) => {
                const active = selectedArea === area;
                return (
                  <TouchableOpacity
                    key={area}
                    onPress={() => {
                      triggerHaptic();
                      setSelectedArea(area);
                    }}
                    activeOpacity={0.85}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 8,
                      borderRadius: 999,
                      backgroundColor: active ? '#0284C7' : '#F1F5F9',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: active
                          ? 'PlusJakartaSans_700Bold'
                          : 'Inter_500Medium',
                        fontSize: 12,
                        color: active ? '#FFFFFF' : '#475569',
                      }}
                    >
                      {area}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 4. Street / Block / Building Address */}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: '#0C4A6E',
                marginBottom: 8,
              }}
            >
              Complete Address & Block
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#F8FAFC',
                borderWidth: 1.5,
                borderColor: '#E2E8F0',
                borderRadius: 14,
                paddingHorizontal: 13,
                height: 48,
                marginBottom: 18,
              }}
            >
              <MapPin size={17} color="#0284C7" />
              <TextInput
                value={address}
                onChangeText={(t) => {
                  setAddress(t);
                  if (error) setError(null);
                }}
                placeholder={
                  placeType === 'home' && homeSubType === 'flat'
                    ? 'e.g. Flat 302, Al-Noor Heights, Block 14'
                    : 'e.g. House 42-B / Shop 4, Block 14'
                }
                placeholderTextColor="#94A3B8"
                style={{
                  flex: 1,
                  marginLeft: 10,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 14,
                  color: '#0C4A6E',
                }}
              />
            </View>

            {error ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12.5,
                  color: '#DC2626',
                  marginBottom: 12,
                }}
              >
                {error}
              </Text>
            ) : null}

            {/* Submit CTA */}
            <TouchableOpacity
              onPress={handleSubmit}
              disabled={saving}
              activeOpacity={0.88}
              style={{
                height: 52,
                borderRadius: 16,
                backgroundColor: '#0284C7',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: saving ? 0.75 : 1,
              }}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15.5,
                      color: '#FFFFFF',
                      marginRight: 8,
                    }}
                  >
                    Save {activeVenueLabel} & Continue
                  </Text>
                  <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
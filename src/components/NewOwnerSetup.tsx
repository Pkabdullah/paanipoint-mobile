import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  User,
  IdCard,
  MapPin,
  FileCheck2,
  Upload,
  ShieldCheck,
  Droplets,
  Clock,
  Globe,
  Plus,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';

export type DayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface DaySchedule {
  day: DayKey;
  urduDay: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  label?: string;
}

export type DeliveryFeeMode = 'free' | 'flat' | 'custom';

export interface DeliveryPricingConfig {
  mode: DeliveryFeeMode;
  flatFee: number;
  perBottleFee: number;
  walkUpFloorFee: number;
  zoneRates: Record<string, number>;
}

export interface OwnerProfile {
  ownerName: string;
  plantName: string;
  cnicNumber: string;
  primaryArea: string;
  serviceAreas: string[];
  plantAddress: string;
  rate19L: number;
  tdsPpm: number;
  deliveryPricing: DeliveryPricingConfig;
  openTime: string;
  closeTime: string;
  weeklySchedule: DaySchedule[];
  labCertUri: string | null;
  labCertName: string | null;
  verificationStatus: 'verified' | 'pending';
}

interface NewOwnerSetupProps {
  phone: string;
  onSaveProfile: (profile: OwnerProfile) => void;
  onBack: () => void;
}

const DEFAULT_WEEKLY_SCHEDULE: DaySchedule[] = [
  { day: 'Mon', urduDay: 'پیر', isOpen: true, openTime: '08:00 AM', closeTime: '11:00 PM', label: '08:00 AM – 11:00 PM' },
  { day: 'Tue', urduDay: 'منگل', isOpen: true, openTime: '08:00 AM', closeTime: '11:00 PM', label: '08:00 AM – 11:00 PM' },
  { day: 'Wed', urduDay: 'بدھ', isOpen: true, openTime: '08:00 AM', closeTime: '11:00 PM', label: '08:00 AM – 11:00 PM' },
  { day: 'Thu', urduDay: 'جمعرات', isOpen: true, openTime: '08:00 AM', closeTime: '11:00 PM', label: '08:00 AM – 11:00 PM' },
  { day: 'Fri', urduDay: 'جمعہ', isOpen: true, openTime: '08:00 AM', closeTime: '10:00 PM', label: '08:00 AM – 10:00 PM' },
  { day: 'Sat', urduDay: 'ہفتہ', isOpen: true, openTime: '08:00 AM', closeTime: '11:00 PM', label: '08:00 AM – 11:00 PM' },
  { day: 'Sun', urduDay: 'اتوار', isOpen: false, openTime: '10:00 AM', closeTime: '06:00 PM', label: 'Closed' },
];

const THEME = {
  bg: '#F8FAFC',
  cardBg: '#FFFFFF',
  inputBg: '#FFFFFF',
  rowBg: '#F8FAFC',
  pillBlueBg: '#E0F2FE',
  borderInput: '#CBD5E1',
  borderCard: '#E2E8F0',
  borderAccent: '#BAE6FD',
  primary: '#0284C7',
  primaryBright: '#0EA5E9',
  primaryDark: '#0369A1',
  textHeading: '#0369A1',
  textBody: '#0F172A',
  textMuted: '#64748B',
  gradient: ['#0EA5E9', '#0284C7', '#0369A1'] as const,
};

function formatPakistaniCnic(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

function splitTimeAndPeriod(raw: string): { time: string; period: 'AM' | 'PM' } {
  const parts = raw.trim().split(/\s+/);
  const period = parts[1]?.toUpperCase() === 'PM' ? 'PM' : 'AM';
  const time = parts[0] || '08:00';
  return { time, period };
}

function joinTimeAndPeriod(time: string, period: 'AM' | 'PM'): string {
  return `${time.trim()} ${period}`;
}

export function serializeWorkingHoursArray(schedule: DaySchedule[]) {
  return (schedule ?? []).map((d) => ({
    day: d.day,
    urduDay: d.urduDay,
    isOpen: Boolean(d.isOpen),
    openTime: d.openTime || '',
    closeTime: d.closeTime || '',
    label: d.isOpen
      ? d.openTime && d.closeTime
        ? `${d.openTime} – ${d.closeTime}`
        : d.label || ''
      : 'Closed',
  }));
}

function parseWorkingHoursFromDb(raw: unknown): DaySchedule[] {
  let parsed = raw;
  if (typeof parsed === 'string') {
    const trimmed = parsed.trim();
    if (!trimmed) return DEFAULT_WEEKLY_SCHEDULE;
    if (trimmed.startsWith('[')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return DEFAULT_WEEKLY_SCHEDULE;
      }
    } else {
      const [rawOpen, rawClose] = trimmed.split('–').map((s) => s.trim());
      return DEFAULT_WEEKLY_SCHEDULE.map((d, idx) =>
        idx === 0
          ? {
              ...d,
              openTime: rawOpen || d.openTime,
              closeTime: rawClose || d.closeTime,
              label: trimmed,
            }
          : d
      );
    }
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return DEFAULT_WEEKLY_SCHEDULE;
  }

  return DEFAULT_WEEKLY_SCHEDULE.map((defaultDay, idx) => {
    const matched =
      parsed.find(
        (slot: any) =>
          slot &&
          String(slot.day ?? '').toLowerCase() === defaultDay.day.toLowerCase()
      ) ?? parsed[idx];

    if (!matched || typeof matched !== 'object') return defaultDay;

    const isOpen =
      matched.isOpen !== undefined ? Boolean(matched.isOpen) : defaultDay.isOpen;
    const openTime = matched.openTime
      ? String(matched.openTime)
      : defaultDay.openTime;
    const closeTime = matched.closeTime
      ? String(matched.closeTime)
      : defaultDay.closeTime;

    return {
      day: defaultDay.day,
      urduDay: matched.urduDay ? String(matched.urduDay) : defaultDay.urduDay,
      isOpen,
      openTime,
      closeTime,
      label: matched.label
        ? String(matched.label)
        : isOpen && openTime && closeTime
        ? `${openTime} – ${closeTime}`
        : 'Closed',
    };
  });
}

export async function loadOwnerProfileFromSupabase(): Promise<OwnerProfile | null> {
  const { data: sessionRes } = await supabase.auth.getSession();
  const authUser = sessionRes?.session?.user;
  if (!authUser) return null;

  const { data: appUser } = await supabase
    .from('users')
    .select('id, full_name, phone')
    .eq('auth_user_id', authUser.id)
    .maybeSingle();

  if (!appUser?.id) return null;

  const { data: plantRow, error } = await supabase
    .from('plants')
    .select('*')
    .eq('owner_user_id', appUser.id)
    .maybeSingle();

  if (error || !plantRow) return null;

  const primaryArea = String(plantRow.area || '');
  const serviceAreas = primaryArea
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);

  const schedule = parseWorkingHoursFromDb(plantRow.working_hours);
  const firstOpen = schedule.find((d) => d.isOpen) ?? schedule[0];

  return {
    ownerName: String(appUser.full_name || ''),
    plantName: String(plantRow.name || ''),
    cnicNumber: plantRow.cnic_number ? String(plantRow.cnic_number) : '',
    primaryArea: serviceAreas[0] || primaryArea,
    serviceAreas,
    plantAddress: String(plantRow.address || ''),
    rate19L: Number(plantRow.price_per_bottle) || 0,
    tdsPpm: Number(plantRow.tds_level) || 0,
    deliveryPricing: {
      mode: 'free',
      flatFee: 0,
      perBottleFee: 0,
      walkUpFloorFee: 0,
      zoneRates: {},
    },
    openTime: firstOpen?.openTime || '08:00 AM',
    closeTime: firstOpen?.closeTime || '11:00 PM',
    weeklySchedule: schedule,
    labCertUri: null,
    labCertName: null,
    verificationStatus: 'verified',
  };
}

export async function persistOwnerProfileToSupabase(
  profile: OwnerProfile,
  phone: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const { data: sessionRes } = await supabase.auth.getSession();
    const authUser = sessionRes?.session?.user;
    if (!authUser) {
      return { ok: false, error: 'No active session found.' };
    }

    const { data: appUser } = await supabase
      .from('users')
      .select('id')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();

    if (!appUser?.id) {
      return { ok: false, error: 'User profile record not found.' };
    }

    await supabase
      .from('users')
      .update({ full_name: profile.ownerName.trim() })
      .eq('id', appUser.id);

    const workingHoursArray = serializeWorkingHoursArray(profile.weeklySchedule);
    const areaValue =
      profile.serviceAreas && profile.serviceAreas.length > 0
        ? profile.serviceAreas.join(', ')
        : profile.primaryArea || '';

    const { data: existingPlant } = await supabase
      .from('plants')
      .select('id')
      .eq('owner_user_id', appUser.id)
      .maybeSingle();

    const payload: Record<string, any> = {
      owner_user_id: appUser.id,
      name: profile.plantName.trim(),
      urdu_name: profile.plantName.trim(),
      cnic_number: profile.cnicNumber.trim(),
      area: areaValue,
      address: profile.plantAddress.trim(),
      phone: phone.trim(),
      tds_level: profile.tdsPpm ? String(profile.tdsPpm) : null,
      working_hours: workingHoursArray,
      is_open: workingHoursArray.some((slot) => slot.isOpen),
    };

    if (profile.rate19L > 0) {
      payload.price_per_bottle = profile.rate19L;
    }

    if (existingPlant?.id) {
      const { error } = await supabase
        .from('plants')
        .update(payload)
        .eq('id', existingPlant.id);
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.from('plants').insert(payload);
      if (error) return { ok: false, error: error.message };
    }

    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to save plant profile.' };
  }
}

export function NewOwnerSetup({
  phone,
  onSaveProfile,
  onBack,
}: NewOwnerSetupProps) {
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [step, setStep] = useState<1 | 2>(1);
  const [saving, setSaving] = useState(false);

  const [ownerName, setOwnerName] = useState('');
  const [plantName, setPlantName] = useState('');
  const [cnicNumber, setCnicNumber] = useState('');
  const [plantAddress, setPlantAddress] = useState('');
  const [customAreaInput, setCustomAreaInput] = useState('');
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);

  const [tdsPpm, setTdsPpm] = useState('');

  const [weeklySchedule, setWeeklySchedule] = useState<DaySchedule[]>(
    DEFAULT_WEEKLY_SCHEDULE
  );

  const [labCertUri, setLabCertUri] = useState<string | null>(null);
  const [labCertName, setLabCertName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isUrdu = lang === 'ur';

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleAddCustomArea = () => {
    const cleaned = customAreaInput.trim();
    if (!cleaned) return;
    triggerHaptic();
    setServiceAreas((prev) =>
      prev.some((a) => a.toLowerCase() === cleaned.toLowerCase())
        ? prev
        : [...prev, cleaned]
    );
    setCustomAreaInput('');
    if (error) setError(null);
  };

  const handleRemoveArea = (target: string) => {
    triggerHaptic();
    setServiceAreas((prev) => prev.filter((a) => a !== target));
  };

  const toggleDayOpen = (day: DayKey) => {
    triggerHaptic();
    setWeeklySchedule((prev) =>
      prev.map((item) =>
        item.day === day ? { ...item, isOpen: !item.isOpen } : item
      )
    );
  };

  const adjustClockMinutes = (
    day: DayKey,
    field: 'openTime' | 'closeTime',
    deltaMinutes: number
  ) => {
    triggerHaptic();
    setWeeklySchedule((prev) =>
      prev.map((item) => {
        if (item.day !== day) return item;
        const { time, period } = splitTimeAndPeriod(item[field]);
        const [hStr = '8', mStr = '0'] = time.split(':');
        const hour = parseInt(hStr, 10) || 8;
        const minute = parseInt(mStr, 10) || 0;

        let totalMinutes = hour * 60 + minute + deltaMinutes;
        if (totalMinutes < 60) totalMinutes = 12 * 60 + 30;
        if (totalMinutes > 12 * 60 + 30) totalMinutes = 60;

        const nextHour = Math.floor(totalMinutes / 60);
        const nextMin = totalMinutes % 60;
        const formatted = `${String(nextHour).padStart(2, '0')}:${String(
          nextMin
        ).padStart(2, '0')}`;

        return { ...item, [field]: joinTimeAndPeriod(formatted, period) };
      })
    );
  };

  const toggleDayPeriod = (day: DayKey, field: 'openTime' | 'closeTime') => {
    triggerHaptic();
    setWeeklySchedule((prev) =>
      prev.map((item) => {
        if (item.day !== day) return item;
        const { time, period } = splitTimeAndPeriod(item[field]);
        const nextPeriod: 'AM' | 'PM' = period === 'AM' ? 'PM' : 'AM';
        return { ...item, [field]: joinTimeAndPeriod(time, nextPeriod) };
      })
    );
  };

  const applyMondayToAllOpenDays = () => {
    triggerHaptic();
    const mon = weeklySchedule[0];
    setWeeklySchedule((prev) =>
      prev.map((item) =>
        item.isOpen
          ? { ...item, openTime: mon.openTime, closeTime: mon.closeTime }
          : item
      )
    );
  };

  const handleAttachCertificate = async () => {
    triggerHaptic();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,image/*';
      input.onchange = () => {
        const file = input.files?.[0];
        if (file) {
          setLabCertName(file.name);
          setLabCertUri(URL.createObjectURL(file));
          if (error) setError(null);
        }
      };
      input.click();
      return;
    }

    setError(
      isUrdu
        ? 'براہ کرم واٹر لیب سرٹیفکیٹ کی فائل منتخب کریں'
        : 'Select a certificate file from your device.'
    );
  };

  const handleNextStep = () => {
    const cnicDigits = cnicNumber.replace(/\D/g, '');
    if (!ownerName.trim()) {
      setError(
        isUrdu
          ? 'مالک کا پورا نام درج کریں'
          : 'Please enter the plant owner’s full name.'
      );
      return;
    }
    if (!plantName.trim()) {
      setError(
        isUrdu
          ? 'آر او پلانٹ یا دکان کا نام درج کریں'
          : 'Please enter your RO Plant / Brand name.'
      );
      return;
    }
    if (cnicDigits.length !== 13) {
      setError(
        isUrdu
          ? 'درست 13 ہندسوں کا شناختی کارڈ (CNIC) نمبر درج کریں'
          : 'Please enter a valid 13-digit CNIC number (e.g. 42101-1234567-1).'
      );
      return;
    }
    if (!plantAddress.trim()) {
      setError(
        isUrdu
          ? 'پلانٹ کا مکمل پتہ درج کریں'
          : 'Please enter your complete RO plant address.'
      );
      return;
    }
    if (serviceAreas.length === 0) {
      setError('Please add at least one delivery area, apartment, or suite.');
      return;
    }
    triggerHaptic();
    setError(null);
    setStep(2);
  };

  const handleCompleteRegistration = async () => {
    if (saving) return;

    const parsedTds = parseInt(tdsPpm, 10);
    if (
      tdsPpm.trim() &&
      (Number.isNaN(parsedTds) || parsedTds < 10 || parsedTds > 600)
    ) {
      setError('Please enter a valid TDS reading (10–600 ppm).');
      return;
    }

    const firstOpenDay =
      weeklySchedule.find((d) => d.isOpen) ?? weeklySchedule[0];

    const builtProfile: OwnerProfile = {
      ownerName: ownerName.trim(),
      plantName: plantName.trim(),
      cnicNumber: cnicNumber.trim(),
      primaryArea: serviceAreas[0] || '',
      serviceAreas,
      plantAddress: plantAddress.trim(),
      rate19L: 0,
      tdsPpm: Number.isNaN(parsedTds) ? 0 : parsedTds,
      deliveryPricing: {
        mode: 'free',
        flatFee: 0,
        perBottleFee: 0,
        walkUpFloorFee: 0,
        zoneRates: {},
      },
      openTime: firstOpenDay.openTime,
      closeTime: firstOpenDay.closeTime,
      weeklySchedule,
      labCertUri,
      labCertName,
      verificationStatus: labCertName ? 'verified' : 'pending',
    };

    try {
      setSaving(true);
      setError(null);
      const res = await persistOwnerProfileToSupabase(builtProfile, phone);
      if (!res.ok) {
        setError(res.error || 'Could not save plant to database.');
        return;
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      }

      onSaveProfile(builtProfile);
    } catch (err: any) {
      setError(err?.message || 'Unexpected error saving plant.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: THEME.bg }}>
      <LinearGradient
        colors={THEME.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{
          paddingBottom: 20,
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
        }}
      >
        <SafeAreaView edges={['top']}>
          <View style={{ paddingHorizontal: 20, paddingTop: 10 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic();
                  if (step === 2) {
                    setStep(1);
                    setError(null);
                  } else {
                    onBack();
                  }
                }}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.35)',
                  paddingHorizontal: 12,
                  paddingVertical: 7,
                  borderRadius: 999,
                }}
              >
                <ArrowLeft size={15} color="#FFFFFF" strokeWidth={2.3} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12,
                    color: '#FFFFFF',
                    marginLeft: 5,
                  }}
                >
                  {step === 2
                    ? isUrdu
                      ? 'مرحلہ 1'
                      : 'Step 1'
                    : isUrdu
                    ? 'واپس'
                    : 'Back'}
                </Text>
              </TouchableOpacity>

              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.35)',
                  paddingHorizontal: 11,
                  paddingVertical: 4,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 11,
                    color: '#FFFFFF',
                  }}
                >
                  {isUrdu ? `مرحلہ ${step} از 2` : `Step ${step} of 2`}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => {
                  triggerHaptic();
                  setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.35)',
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                }}
              >
                <Globe size={13} color="#FFFFFF" />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 11.5,
                    color: '#FFFFFF',
                    marginLeft: 4,
                  }}
                >
                  {isUrdu ? 'EN' : 'اردو'}
                </Text>
              </TouchableOpacity>
            </View>

            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 22,
                color: '#FFFFFF',
                lineHeight: 28,
              }}
            >
              {step === 1
                ? isUrdu
                  ? 'آر او پلانٹ رجسٹریشن'
                  : 'Register Your RO Plant'
                : isUrdu
                ? 'واٹر TDS، اوقات کار اور لیب رپورٹ'
                : 'Water Quality, Schedule & Lab Report'}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12.5,
                color: '#E0F2FE',
                marginTop: 4,
              }}
            >
              {step === 1
                ? `${phone} • ${
                    isUrdu
                      ? 'اپنے پلانٹ، شناختی کارڈ اور علاقوں کے نام شامل کریں'
                      : 'Add plant details, CNIC & custom apartment/suite zones'
                  }`
                : isUrdu
                ? 'قیمتیں اور ڈلیوری چارجز کیٹلاگ میں سیٹ کریں؛ یہاں ٹائمنگ اور لیب رپورٹ دیں'
                : 'Configure bottle prices & delivery fees in Catalog; set hours & lab report here'}
            </Text>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
              <View
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor: '#FFFFFF',
                }}
              />
              <View
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 4,
                  backgroundColor:
                    step === 2 ? '#FFFFFF' : 'rgba(255,255,255,0.35)',
                }}
              />
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingTop: 16,
            paddingBottom: 36,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {step === 1 ? (
            <View
              style={{
                backgroundColor: THEME.cardBg,
                borderRadius: 22,
                padding: 18,
                borderWidth: 1,
                borderColor: THEME.borderCard,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: THEME.textHeading,
                  marginBottom: 7,
                }}
              >
                {isUrdu ? 'مالک کا پورا نام' : 'Owner Full Name'}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: THEME.inputBg,
                  borderWidth: 1.5,
                  borderColor: THEME.borderInput,
                  borderRadius: 14,
                  paddingHorizontal: 13,
                  height: 48,
                  marginBottom: 16,
                }}
              >
                <User size={17} color={THEME.primary} />
                <TextInput
                  value={ownerName}
                  onChangeText={(t) => {
                    setOwnerName(t);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Haji Muhammad Irfan"
                  placeholderTextColor="#94A3B8"
                  style={{
                    flex: 1,
                    marginLeft: 10,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 14,
                    color: THEME.textBody,
                  }}
                />
              </View>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: THEME.textHeading,
                  marginBottom: 7,
                }}
              >
                {isUrdu ? 'آر او پلانٹ / برانڈ کا نام' : 'RO Plant / Shop Name'}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: THEME.inputBg,
                  borderWidth: 1.5,
                  borderColor: THEME.borderInput,
                  borderRadius: 14,
                  paddingHorizontal: 13,
                  height: 48,
                  marginBottom: 16,
                }}
              >
                <Building2 size={17} color={THEME.primary} />
                <TextInput
                  value={plantName}
                  onChangeText={(t) => {
                    setPlantName(t);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Al-Madina Pure RO Plant"
                  placeholderTextColor="#94A3B8"
                  style={{
                    flex: 1,
                    marginLeft: 10,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 14,
                    color: THEME.textBody,
                  }}
                />
              </View>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: THEME.textHeading,
                  marginBottom: 7,
                }}
              >
                {isUrdu ? 'شناختی کارڈ نمبر (CNIC)' : 'Owner CNIC Number'}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: THEME.inputBg,
                  borderWidth: 1.5,
                  borderColor: THEME.borderInput,
                  borderRadius: 14,
                  paddingHorizontal: 13,
                  height: 48,
                  marginBottom: 16,
                }}
              >
                <IdCard size={17} color={THEME.primary} />
                <TextInput
                  value={cnicNumber}
                  onChangeText={(t) => {
                    setCnicNumber(formatPakistaniCnic(t));
                    if (error) setError(null);
                  }}
                  keyboardType="number-pad"
                  maxLength={15}
                  placeholder="e.g. 42101-1234567-1"
                  placeholderTextColor="#94A3B8"
                  style={{
                    flex: 1,
                    marginLeft: 10,
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 14,
                    color: THEME.textBody,
                    fontVariant: ['tabular-nums'],
                  }}
                />
              </View>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: THEME.textHeading,
                  marginBottom: 7,
                }}
              >
                {isUrdu ? 'پلانٹ کا مکمل پتہ' : 'Complete Plant Address'}
              </Text>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: THEME.inputBg,
                  borderWidth: 1.5,
                  borderColor: THEME.borderInput,
                  borderRadius: 14,
                  paddingHorizontal: 13,
                  height: 48,
                  marginBottom: 16,
                }}
              >
                <MapPin size={17} color={THEME.primary} />
                <TextInput
                  value={plantAddress}
                  onChangeText={(t) => {
                    setPlantAddress(t);
                    if (error) setError(null);
                  }}
                  placeholder="e.g. Plot 18-C, Block 15, Gulistan-e-Johar"
                  placeholderTextColor="#94A3B8"
                  style={{
                    flex: 1,
                    marginLeft: 10,
                    fontFamily: 'Inter_500Medium',
                    fontSize: 14,
                    color: THEME.textBody,
                  }}
                />
              </View>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: THEME.textHeading,
                  marginBottom: 4,
                }}
              >
                {isUrdu
                  ? 'ڈلیوری علاقے / اپارٹمنٹس / سوئٹس'
                  : 'Delivery Areas, Apartments or Suites'}
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: THEME.textMuted,
                  marginBottom: 10,
                }}
              >
                {isUrdu
                  ? 'اپنے مطابق اپارٹمنٹ، سوئٹ یا بلاک کا نام لکھ کر شامل کریں'
                  : 'Add exact apartments, suites, blocks, or societies you deliver to'}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: THEME.inputBg,
                    borderWidth: 1.5,
                    borderColor: THEME.borderInput,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    height: 46,
                  }}
                >
                  <Plus size={16} color={THEME.primary} />
                  <TextInput
                    value={customAreaInput}
                    onChangeText={setCustomAreaInput}
                    onSubmitEditing={handleAddCustomArea}
                    returnKeyType="done"
                    placeholder="e.g. Saima Square, Suite 402..."
                    placeholderTextColor="#94A3B8"
                    style={{
                      flex: 1,
                      marginLeft: 8,
                      fontFamily: 'Inter_500Medium',
                      fontSize: 13.5,
                      color: THEME.textBody,
                    }}
                  />
                </View>

                <TouchableOpacity
                  onPress={handleAddCustomArea}
                  activeOpacity={0.85}
                  style={{
                    height: 46,
                    paddingHorizontal: 15,
                    borderRadius: 14,
                    backgroundColor: THEME.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13,
                      color: '#FFFFFF',
                    }}
                  >
                    {isUrdu ? 'شامل' : 'Add'}
                  </Text>
                </TouchableOpacity>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginBottom: 18,
                }}
              >
                {serviceAreas.map((area) => (
                  <TouchableOpacity
                    key={area}
                    onPress={() => handleRemoveArea(area)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 11,
                      borderWidth: 1,
                      borderColor: THEME.primaryBright,
                      backgroundColor: THEME.pillBlueBg,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: THEME.primaryDark,
                      }}
                    >
                      {area}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12.5,
                        color: THEME.primary,
                        marginLeft: 6,
                      }}
                    >
                      ×
                    </Text>
                  </TouchableOpacity>
                ))}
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

              <TouchableOpacity
                onPress={handleNextStep}
                activeOpacity={0.88}
                style={{
                  height: 52,
                  borderRadius: 16,
                  backgroundColor: THEME.primary,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15,
                    color: '#FFFFFF',
                    marginRight: 8,
                  }}
                >
                  {isUrdu ? 'اگلا مرحلہ: ٹائمنگ اور لیب' : 'Continue to Hours & Lab'}
                </Text>
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 14 }}>
              <View
                style={{
                  backgroundColor: THEME.cardBg,
                  borderRadius: 22,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: THEME.borderCard,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12.5,
                    color: THEME.textHeading,
                    marginBottom: 7,
                  }}
                >
                  {isUrdu ? 'واٹر TDS (ppm)' : 'Water TDS (ppm)'}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: THEME.inputBg,
                    borderWidth: 1.5,
                    borderColor: THEME.borderInput,
                    borderRadius: 14,
                    paddingHorizontal: 12,
                    height: 46,
                    marginBottom: 8,
                  }}
                >
                  <Droplets size={16} color={THEME.primaryBright} />
                  <TextInput
                    value={tdsPpm}
                    onChangeText={(val) => {
                      setTdsPpm(val);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. 140"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    maxLength={3}
                    style={{
                      flex: 1,
                      marginLeft: 8,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 14.5,
                      color: THEME.textBody,
                    }}
                  />
                </View>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 11.5,
                    color: THEME.textMuted,
                  }}
                >
                  {isUrdu
                    ? 'بوتل کی قیمتیں اور ڈلیوری چارجز کیٹلاگ میں سیٹ کریں'
                    : 'Set bottle rates and delivery fees inside Catalog & Rates.'}
                </Text>
              </View>

              <View
                style={{
                  backgroundColor: THEME.cardBg,
                  borderRadius: 22,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: THEME.borderCard,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Clock size={15} color={THEME.primary} />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        color: THEME.textHeading,
                        marginLeft: 6,
                      }}
                    >
                      {isUrdu ? 'ہفتہ وار اوقات کار' : 'Day-Wise Opening Schedule'}
                    </Text>
                  </View>

                  <TouchableOpacity
                    onPress={applyMondayToAllOpenDays}
                    style={{
                      flexShrink: 0,
                      backgroundColor: THEME.pillBlueBg,
                      borderWidth: 1,
                      borderColor: THEME.borderAccent,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11,
                        color: THEME.primaryDark,
                      }}
                    >
                      {isUrdu ? 'پیر سب پر لاگو' : 'Copy Mon'}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={{ gap: 8 }}>
                  {weeklySchedule.map((item) => (
                    <View
                      key={item.day}
                      style={{
                        backgroundColor: item.isOpen ? THEME.rowBg : '#FEF2F2',
                        borderRadius: 13,
                        paddingHorizontal: 12,
                        paddingVertical: 9,
                        borderWidth: 1,
                        borderColor: item.isOpen
                          ? THEME.borderCard
                          : '#FECACA',
                      }}
                    >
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
                            fontSize: 13,
                            color: item.isOpen ? THEME.textBody : '#B91C1C',
                          }}
                        >
                          {isUrdu ? item.urduDay : item.day}
                          {!item.isOpen
                            ? ` • ${isUrdu ? 'بند' : 'Closed'}`
                            : ''}
                        </Text>

                        <Switch
                          value={item.isOpen}
                          onValueChange={() => toggleDayOpen(item.day)}
                          trackColor={{ false: '#FCA5A5', true: '#7DD3FC' }}
                          thumbColor={item.isOpen ? THEME.primary : '#DC2626'}
                        />
                      </View>

                      {item.isOpen ? (
                        <View style={{ gap: 7, marginTop: 8 }}>
                          {(['openTime', 'closeTime'] as const).map((field) => {
                            const parts = splitTimeAndPeriod(item[field]);
                            const label = field === 'openTime' ? 'Open' : 'Close';

                            return (
                              <View
                                key={field}
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: 6,
                                }}
                              >
                                <Text
                                  style={{
                                    fontFamily: 'Inter_600SemiBold',
                                    fontSize: 11.5,
                                    color: THEME.textMuted,
                                    width: 44,
                                  }}
                                >
                                  {label}
                                </Text>

                                <View
                                  style={{
                                    flex: 1,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    backgroundColor: THEME.inputBg,
                                    borderWidth: 1,
                                    borderColor: THEME.borderInput,
                                    borderRadius: 9,
                                    height: 36,
                                    paddingHorizontal: 6,
                                  }}
                                >
                                  <TouchableOpacity
                                    onPress={() =>
                                      adjustClockMinutes(item.day, field, -30)
                                    }
                                    style={{
                                      paddingHorizontal: 6,
                                      paddingVertical: 4,
                                    }}
                                  >
                                    <Text
                                      style={{
                                        fontFamily: 'PlusJakartaSans_700Bold',
                                        fontSize: 14,
                                        color: THEME.primary,
                                      }}
                                    >
                                      −
                                    </Text>
                                  </TouchableOpacity>

                                  <Text
                                    numberOfLines={1}
                                    style={{
                                      fontFamily: 'Inter_600SemiBold',
                                      fontSize: 13,
                                      color: THEME.textBody,
                                      fontVariant: ['tabular-nums'],
                                    }}
                                  >
                                    {parts.time}
                                  </Text>

                                  <TouchableOpacity
                                    onPress={() =>
                                      adjustClockMinutes(item.day, field, 30)
                                    }
                                    style={{
                                      paddingHorizontal: 6,
                                      paddingVertical: 4,
                                    }}
                                  >
                                    <Text
                                      style={{
                                        fontFamily: 'PlusJakartaSans_700Bold',
                                        fontSize: 14,
                                        color: THEME.primary,
                                      }}
                                    >
                                      +
                                    </Text>
                                  </TouchableOpacity>
                                </View>

                                <TouchableOpacity
                                  onPress={() => toggleDayPeriod(item.day, field)}
                                  style={{
                                    flexShrink: 0,
                                    width: 44,
                                    height: 36,
                                    borderRadius: 9,
                                    backgroundColor: '#FFFFFF',
                                    borderWidth: 1,
                                    borderColor: THEME.borderInput,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <Text
                                    style={{
                                      fontFamily: 'PlusJakartaSans_700Bold',
                                      fontSize: 11.5,
                                      color: THEME.primaryDark,
                                    }}
                                  >
                                    {parts.period}
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>

              <View
                style={{
                  backgroundColor: THEME.cardBg,
                  borderRadius: 22,
                  padding: 18,
                  borderWidth: 1,
                  borderColor: THEME.borderCard,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13.5,
                    color: THEME.textHeading,
                    marginBottom: 4,
                  }}
                >
                  {isUrdu
                    ? 'واٹر لیب ٹیسٹ سرٹیفکیٹ'
                    : 'Water Lab Test Certificate'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 11.5,
                    color: THEME.textMuted,
                    marginBottom: 10,
                  }}
                >
                  {isUrdu
                    ? 'PCSIR یا منظور شدہ لیب رپورٹ منسلک کریں'
                    : 'Attach your PCSIR / Sindh Food Authority water test report'}
                </Text>

                <TouchableOpacity
                  onPress={handleAttachCertificate}
                  activeOpacity={0.85}
                  style={{
                    borderWidth: 1.5,
                    borderStyle: 'dashed',
                    borderColor: THEME.borderInput,
                    backgroundColor: THEME.rowBg,
                    borderRadius: 16,
                    padding: 15,
                    alignItems: 'center',
                    marginBottom: 16,
                  }}
                >
                  {labCertName ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <FileCheck2 size={18} color={THEME.primary} />
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12.5,
                          color: THEME.textBody,
                          marginLeft: 8,
                        }}
                      >
                        {labCertName} (Attached)
                      </Text>
                    </View>
                  ) : (
                    <View style={{ alignItems: 'center' }}>
                      <Upload size={20} color={THEME.primary} />
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 13,
                          color: THEME.textBody,
                          marginTop: 6,
                        }}
                      >
                        {isUrdu
                          ? 'لیب رپورٹ منسلک کریں'
                          : 'Attach Lab Test Certificate'}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>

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

                <TouchableOpacity
                  onPress={handleCompleteRegistration}
                  disabled={saving}
                  activeOpacity={0.88}
                  style={{
                    height: 52,
                    borderRadius: 16,
                    backgroundColor: THEME.primary,
                    opacity: saving ? 0.75 : 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {saving ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <ShieldCheck size={19} color="#FFFFFF" strokeWidth={2.3} />
                  )}
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15,
                      color: '#FFFFFF',
                      marginLeft: 8,
                    }}
                  >
                    {saving
                      ? isUrdu
                        ? 'محفوظ ہو رہا ہے...'
                        : 'Saving Plant...'
                      : isUrdu
                      ? 'رجسٹریشن مکمل کریں'
                      : 'Submit & Launch Plant Dashboard'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
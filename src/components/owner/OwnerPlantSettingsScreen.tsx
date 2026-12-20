import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  Modal,
  Linking,
} from 'react-native';
import {
  Settings,
  Headphones,
  LogOut,
  ChevronRight,
  ShieldCheck,
  MapPin,
  Droplets,
  Clock,
  Plus,
  X,
  Phone,
  MessageCircle,
  ArrowLeft,
  FileText,
  Lock,
  Check,
} from 'lucide-react-native';
import { OwnerProfile } from '../NewOwnerSetup';
import { OWNER_THEME } from './ownerTheme';

export interface WorkingHourSlot {
  day: string;
  isOpen: boolean;
  openTime?: string;
  closeTime?: string;
  label?: string;
}

interface OwnerPlantSettingsScreenProps {
  profile: OwnerProfile;
  ownerCode?: string;
  plantCode?: string;
  onUpdateProfile: (updated: OwnerProfile) => void;
  onPersistProfile?: (updated: OwnerProfile) => void | Promise<void>;
  onLogout?: () => void;
  supportPhone?: string;
  supportWhatsApp?: string;
  termsUrl?: string;
  privacyUrl?: string;
}

type ActiveSubScreen = 'main' | 'plant-settings' | 'terms' | 'privacy';

function parseWorkingHoursArray(raw: unknown): WorkingHourSlot[] {
  let parsed = raw;
  if (typeof parsed === 'string') {
    const trimmed = parsed.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        return [{ day: 'Daily', isOpen: true, label: trimmed }];
      }
    } else {
      return [{ day: 'Daily', isOpen: true, label: trimmed }];
    }
  }

  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry: any, idx) => ({
      day: entry.day ? String(entry.day) : `Slot ${idx + 1}`,
      isOpen: entry.isOpen !== undefined ? Boolean(entry.isOpen) : true,
      openTime: entry.openTime ? String(entry.openTime) : '',
      closeTime: entry.closeTime ? String(entry.closeTime) : '',
      label: entry.label ? String(entry.label) : '',
    }));
}

function getInitialWorkingHoursSlots(profile: OwnerProfile): WorkingHourSlot[] {
  const anyProfile = profile as any;
  const fromWorkingHours = parseWorkingHoursArray(anyProfile.workingHours);
  if (fromWorkingHours.length > 0) return fromWorkingHours;

  const fromSnakeCase = parseWorkingHoursArray(anyProfile.working_hours);
  if (fromSnakeCase.length > 0) return fromSnakeCase;

  if (Array.isArray(profile.weeklySchedule) && profile.weeklySchedule.length > 0) {
    return profile.weeklySchedule.map((d) => ({
      day: d.day,
      isOpen: Boolean(d.isOpen),
      openTime: d.openTime || '',
      closeTime: d.closeTime || '',
      label:
        d.openTime && d.closeTime ? `${d.openTime} – ${d.closeTime}` : '',
    }));
  }

  return [];
}

function getWorkingHoursSummaryText(slots: WorkingHourSlot[]): string {
  if (!slots.length) return '';
  const firstOpen = slots.find((s) => s.isOpen && s.openTime && s.closeTime);
  if (firstOpen) return `${firstOpen.openTime} – ${firstOpen.closeTime}`;

  const firstWithLabel = slots.find((s) => s.label && s.label.trim());
  if (firstWithLabel?.label) return firstWithLabel.label.trim();

  return '';
}

function buildWorkingHoursArray(
  slots: WorkingHourSlot[],
  hoursInputText: string,
  weeklySchedule: OwnerProfile['weeklySchedule']
): WorkingHourSlot[] {
  const cleanText = hoursInputText.trim();

  if (Array.isArray(weeklySchedule) && weeklySchedule.length > 0) {
    return weeklySchedule.map((dayItem, idx) => {
      const existing = slots.find((s) => s.day === dayItem.day) ?? slots[idx];
      const dayTimeRange =
        dayItem.openTime && dayItem.closeTime
          ? `${dayItem.openTime} – ${dayItem.closeTime}`
          : existing?.openTime && existing?.closeTime
          ? `${existing.openTime} – ${existing.closeTime}`
          : '';

      const slotLabel = dayItem.isOpen
        ? dayTimeRange || cleanText || existing?.label || ''
        : 'Closed';

      return {
        day: dayItem.day,
        isOpen: Boolean(dayItem.isOpen),
        openTime: dayItem.openTime || existing?.openTime || '',
        closeTime: dayItem.closeTime || existing?.closeTime || '',
        label: slotLabel,
      };
    });
  }

  if (slots.length > 0) {
    return slots.map((s, idx) => ({
      ...s,
      label:
        s.isOpen === false
          ? 'Closed'
          : s.openTime && s.closeTime
          ? `${s.openTime} – ${s.closeTime}`
          : idx === 0 && cleanText
          ? cleanText
          : s.label || '',
    }));
  }

  if (cleanText) {
    return [{ day: 'Daily', isOpen: true, label: cleanText }];
  }

  return [];
}



export function OwnerPlantSettingsScreen({
  profile,
  ownerCode,
  plantCode,
  onUpdateProfile,
  onPersistProfile,
  onLogout,
  supportPhone,
  supportWhatsApp,
  termsUrl,
  privacyUrl,
}: OwnerPlantSettingsScreenProps) {
  const [activeScreen, setActiveScreen] = useState<ActiveSubScreen>('main');
  const [supportOpen, setSupportOpen] = useState(false);

  const [plantNameText, setPlantNameText] = useState(profile.plantName || '');
  const [ownerNameText, setOwnerNameText] = useState(profile.ownerName || '');
  const [tdsText, setTdsText] = useState(
    profile.tdsPpm !== undefined && profile.tdsPpm !== null
      ? String(profile.tdsPpm)
      : ''
  );
  const [workingHoursSlots, setWorkingHoursSlots] = useState<WorkingHourSlot[]>(
    () => getInitialWorkingHoursSlots(profile)
  );
  const [workingHoursText, setWorkingHoursText] = useState(() =>
    getWorkingHoursSummaryText(getInitialWorkingHoursSlots(profile))
  );
  const [newArea, setNewArea] = useState('');

  useEffect(() => {
    if (activeScreen !== 'plant-settings') {
      const nextSlots = getInitialWorkingHoursSlots(profile);
      setPlantNameText(profile.plantName || '');
      setOwnerNameText(profile.ownerName || '');
      setTdsText(
        profile.tdsPpm !== undefined && profile.tdsPpm !== null
          ? String(profile.tdsPpm)
          : ''
      );
      setWorkingHoursSlots(nextSlots);
      setWorkingHoursText(getWorkingHoursSummaryText(nextSlots));
    }
  }, [profile, activeScreen]);

  const commitProfile = (next: OwnerProfile) => {
    onUpdateProfile(next);
    void onPersistProfile?.(next);
  };

  const openPlantSettingsPage = () => {
    const nextSlots = getInitialWorkingHoursSlots(profile);
    setPlantNameText(profile.plantName || '');
    setOwnerNameText(profile.ownerName || '');
    setTdsText(
      profile.tdsPpm !== undefined && profile.tdsPpm !== null
        ? String(profile.tdsPpm)
        : ''
    );
    setWorkingHoursSlots(nextSlots);
    setWorkingHoursText(getWorkingHoursSummaryText(nextSlots));
    setNewArea('');
    setActiveScreen('plant-settings');
  };

  const handleSaveBasicInfo = () => {
    const parsedTds = Number(tdsText.replace(/[^0-9]/g, '')) || 0;
    const trimmedName = plantNameText.trim() || profile.plantName;
    const trimmedOwner = ownerNameText.trim() || profile.ownerName;
    const areas = profile.serviceAreas ?? [];
    const nextSlots = buildWorkingHoursArray(
      workingHoursSlots,
      workingHoursText,
      profile.weeklySchedule
    );

    setWorkingHoursSlots(nextSlots);

    commitProfile({
      ...profile,
      plantName: trimmedName,
      ownerName: trimmedOwner,
      primaryArea: areas[0] || profile.primaryArea,
      tdsPpm: parsedTds,
      ...({
        workingHours: nextSlots,
        working_hours: nextSlots,
      } as any),
    });
    setActiveScreen('main');
  };

  const handleAddArea = () => {
    const trimmed = newArea.trim();
    if (!trimmed) return;
    const current = profile.serviceAreas ?? [];
    if (!current.includes(trimmed)) {
      const nextAreas = [...current, trimmed];
      commitProfile({
        ...profile,
        primaryArea: nextAreas[0] || profile.primaryArea,
        serviceAreas: nextAreas,
      });
    }
    setNewArea('');
  };

  const handleRemoveArea = (areaToRemove: string) => {
    const current = profile.serviceAreas ?? [];
    const nextAreas = current.filter((a) => a !== areaToRemove);
    commitProfile({
      ...profile,
      primaryArea: nextAreas[0] || profile.primaryArea,
      serviceAreas: nextAreas,
    });
  };

  const handleToggleDay = (index: number, isOpen: boolean) => {
    const schedule = profile.weeklySchedule ?? [];
    const updatedSchedule = schedule.map((dayItem, idx) =>
      idx === index ? { ...dayItem, isOpen } : dayItem
    );
    const nextSlots = buildWorkingHoursArray(
      workingHoursSlots,
      workingHoursText,
      updatedSchedule
    );
    setWorkingHoursSlots(nextSlots);

    commitProfile({
      ...profile,
      weeklySchedule: updatedSchedule,
      ...({
        workingHours: nextSlots,
        working_hours: nextSlots,
      } as any),
    });
  };

  const initials = (profile.ownerName || profile.plantName || 'OP')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const areaCount = (profile.serviceAreas ?? []).length;

  // Full Screen: Plant Settings (No Popup)
  if (activeScreen === 'plant-settings') {
    return (
      <View style={{ gap: 16, paddingBottom: 32 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => setActiveScreen('main')}
              activeOpacity={0.75}
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: OWNER_THEME.rowBg,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowLeft size={18} color={OWNER_THEME.textBody} />
            </TouchableOpacity>
            <View>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              >
                Plant Settings
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                Details, water TDS, areas & hours
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSaveBasicInfo}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: OWNER_THEME.primary,
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 11,
            }}
          >
            <Check size={15} color="#FFFFFF" />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 12.5,
                color: '#FFFFFF',
              }}
            >
              Save
            </Text>
          </TouchableOpacity>
        </View>

        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            gap: 10,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14,
              color: OWNER_THEME.textBody,
            }}
          >
            Plant & Owner Details
          </Text>

          {plantCode || ownerCode ? (
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 11.5,
                color: OWNER_THEME.textMuted,
              }}
            >
              {[
                plantCode ? `Plant ID: ${plantCode}` : null,
                ownerCode ? `Owner ID: ${ownerCode}` : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </Text>
          ) : null}

          <TextInput
            value={plantNameText}
            onChangeText={setPlantNameText}
            placeholder="RO Plant Name"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              borderRadius: 12,
              paddingHorizontal: 12,
              height: 44,
              fontFamily: 'Inter_500Medium',
              fontSize: 13.5,
              color: OWNER_THEME.textBody,
            }}
          />

          <TextInput
            value={ownerNameText}
            onChangeText={setOwnerNameText}
            placeholder="Owner Name"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              borderRadius: 12,
              paddingHorizontal: 12,
              height: 44,
              fontFamily: 'Inter_500Medium',
              fontSize: 13.5,
              color: OWNER_THEME.textBody,
            }}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Droplets size={14} color={OWNER_THEME.primary} />
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 12.5,
                color: OWNER_THEME.textBody,
              }}
            >
              Water TDS (ppm)
            </Text>
          </View>

          <TextInput
            value={tdsText}
            onChangeText={setTdsText}
            keyboardType="numeric"
            placeholder="TDS (ppm)"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              borderRadius: 12,
              paddingHorizontal: 12,
              height: 44,
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14,
              color: OWNER_THEME.textBody,
            }}
          />
        </View>

        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <MapPin size={14} color={OWNER_THEME.primary} />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: OWNER_THEME.textBody,
              }}
            >
              Delivery Areas
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={newArea}
              onChangeText={setNewArea}
              onSubmitEditing={handleAddArea}
              returnKeyType="done"
              placeholder="Add apartment, block, area..."
              placeholderTextColor="#94A3B8"
              textAlignVertical="center"
              style={{
                flex: 1,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                borderRadius: 12,
                paddingHorizontal: 12,
                height: 44,
                fontFamily: 'Inter_500Medium',
                fontSize: 13,
                color: OWNER_THEME.textBody,
              }}
            />
            <TouchableOpacity
              onPress={handleAddArea}
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: OWNER_THEME.primary,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
            {(profile.serviceAreas ?? []).map((area) => (
              <View
                key={area}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: OWNER_THEME.pillBlueBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderAccent,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 999,
                  gap: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12,
                    color: OWNER_THEME.primaryDark,
                  }}
                >
                  {area}
                </Text>
                <TouchableOpacity onPress={() => handleRemoveArea(area)}>
                  <X size={13} color={OWNER_THEME.primaryDark} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>

        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Clock size={14} color={OWNER_THEME.primary} />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: OWNER_THEME.textBody,
              }}
            >
              Working Hours & Schedule
            </Text>
          </View>

          <TextInput
            value={workingHoursText}
            onChangeText={setWorkingHoursText}
            placeholder="Working hours (e.g. 08:00 AM – 11:00 PM)"
            placeholderTextColor="#94A3B8"
            textAlignVertical="center"
            style={{
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: OWNER_THEME.borderInput,
              borderRadius: 12,
              paddingHorizontal: 12,
              height: 44,
              fontFamily: 'Inter_500Medium',
              fontSize: 13.5,
              color: OWNER_THEME.textBody,
            }}
          />

          {(profile.weeklySchedule ?? []).map((dayItem, index) => (
            <View
              key={dayItem.day}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: OWNER_THEME.rowBg,
                paddingHorizontal: 12,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  {dayItem.day}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 11.5,
                    color: OWNER_THEME.textMuted,
                  }}
                >
                  {dayItem.isOpen
                    ? dayItem.openTime && dayItem.closeTime
                      ? `${dayItem.openTime} – ${dayItem.closeTime}`
                      : workingHoursText.trim()
                    : 'Closed'}
                </Text>
              </View>

              <Switch
                value={Boolean(dayItem.isOpen)}
                onValueChange={(val) => handleToggleDay(index, val)}
                trackColor={{ false: '#CBD5E1', true: OWNER_THEME.primary }}
              />
            </View>
          ))}
        </View>

        <TouchableOpacity
          onPress={handleSaveBasicInfo}
          activeOpacity={0.85}
          style={{
            paddingVertical: 13,
            borderRadius: 14,
            alignItems: 'center',
            backgroundColor: OWNER_THEME.primary,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14,
              color: '#FFFFFF',
            }}
          >
            Save Changes
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Full Screen: Terms & Conditions or Privacy Policy
  if (activeScreen === 'terms' || activeScreen === 'privacy') {
    const isTerms = activeScreen === 'terms';
    const externalUrl = isTerms ? termsUrl : privacyUrl;

    return (
      <View style={{ gap: 16, paddingBottom: 32 }}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 18,
            paddingHorizontal: 14,
            paddingVertical: 12,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => setActiveScreen('main')}
              activeOpacity={0.75}
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: OWNER_THEME.rowBg,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowLeft size={18} color={OWNER_THEME.textBody} />
            </TouchableOpacity>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 16,
                color: OWNER_THEME.textBody,
              }}
            >
              {isTerms ? 'Terms & Conditions' : 'Privacy Policy'}
            </Text>
          </View>

          {externalUrl ? (
            <TouchableOpacity
              onPress={() => Linking.openURL(externalUrl).catch(() => {})}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 6,
                borderRadius: 9,
                backgroundColor: OWNER_THEME.pillBlueBg,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12,
                  color: OWNER_THEME.primaryDark,
                }}
              >
                Open Web
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            gap: 12,
          }}
        >
          {isTerms ? (
            <>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                1. Plant Operations & Accuracy
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                You are responsible for maintaining accurate water TDS readings, delivery zones, opening hours, and pricing for your RO plant.
              </Text>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                2. Orders, Riders & Khata Records
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                Timely order fulfillment, rider assignment, and accurate Khata ledger entries help ensure reliable customer service and smooth billing.
              </Text>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                3. Account Conduct
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                Misuse of the platform, misleading water quality claims, or unauthorized access may result in account suspension.
              </Text>
            </>
          ) : (
            <>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                1. Information We Collect
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                We store your plant details, delivery areas, operating hours, catalog items, rider assignments, and Khata records needed to run your operations.
              </Text>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                2. How Data Is Used
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                Your information is used strictly to power order routing, customer deliveries, ledger tracking, and account support. We do not sell your operational data.
              </Text>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                3. Security & Retention
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 13,
                  color: OWNER_THEME.textMuted,
                  lineHeight: 20,
                }}
              >
                We apply standard safeguards to protect account data and retain records as required for active service operations and compliance.
              </Text>
            </>
          )}
        </View>
      </View>
    );
  }

  // Main Plant & Account Screen
  return (
    <View style={{ gap: 16, paddingBottom: 24 }}>
      {/* 1. Owner & Plant Profile Card */}
      <View
        style={{
          backgroundColor: OWNER_THEME.cardBg,
          borderRadius: 22,
          padding: 18,
          borderWidth: 1,
          borderColor: OWNER_THEME.borderCard,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: OWNER_THEME.pillBlueBg,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderAccent,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 18,
                color: OWNER_THEME.primaryDark,
              }}
            >
              {initials}
            </Text>
          </View>

          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                {profile.plantName}
              </Text>
              <ShieldCheck size={16} color={OWNER_THEME.primary} />
            </View>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 13,
                color: OWNER_THEME.textMuted,
                marginTop: 2,
              }}
            >
              Owner: {profile.ownerName}
            </Text>
            {plantCode ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12,
                  color: OWNER_THEME.primaryDark,
                  marginTop: 2,
                }}
              >
                Plant ID: {plantCode}
              </Text>
            ) : null}
            {ownerCode ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12,
                  color: OWNER_THEME.textMuted,
                  marginTop: 1,
                }}
              >
                Owner ID: {ownerCode}
              </Text>
            ) : null}
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            backgroundColor: OWNER_THEME.rowBg,
            borderRadius: 14,
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
          }}
        >
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 11,
                color: OWNER_THEME.textMuted,
              }}
            >
              Water TDS
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: OWNER_THEME.primaryDark,
                marginTop: 2,
              }}
            >
              {profile.tdsPpm ?? ''} ppm
            </Text>
          </View>

          <View
            style={{
              width: 1,
              backgroundColor: OWNER_THEME.borderCard,
              marginHorizontal: 8,
            }}
          />

          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 11,
                color: OWNER_THEME.textMuted,
              }}
            >
              Delivery Areas
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: OWNER_THEME.textBody,
                marginTop: 2,
              }}
            >
              {areaCount} {areaCount === 1 ? 'Area' : 'Areas'}
            </Text>
          </View>
        </View>
      </View>

      {/* 2. Clean Action Menu Card */}
      <View
        style={{
          backgroundColor: OWNER_THEME.cardBg,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: OWNER_THEME.borderCard,
          overflow: 'hidden',
        }}
      >
        <TouchableOpacity
          onPress={openPlantSettingsPage}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 15,
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              backgroundColor: OWNER_THEME.pillBlueBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Settings size={18} color={OWNER_THEME.primary} />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14.5,
                color: OWNER_THEME.textBody,
              }}
            >
              Plant Settings
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12,
                color: OWNER_THEME.textMuted,
                marginTop: 1,
              }}
            >
              Edit plant info, TDS, delivery areas & schedule
            </Text>
          </View>

          <ChevronRight size={18} color={OWNER_THEME.textMuted} />
        </TouchableOpacity>

        <View
          style={{
            height: 1,
            backgroundColor: OWNER_THEME.borderCard,
            marginLeft: 66,
          }}
        />

        <TouchableOpacity
          onPress={() => setSupportOpen(true)}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 15,
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              backgroundColor: '#ECFDF5',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Headphones size={18} color="#059669" />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14.5,
                color: OWNER_THEME.textBody,
              }}
            >
              Support & Help
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12,
                color: OWNER_THEME.textMuted,
                marginTop: 1,
              }}
            >
              Contact support team on WhatsApp or call
            </Text>
          </View>

          <ChevronRight size={18} color={OWNER_THEME.textMuted} />
        </TouchableOpacity>

        <View
          style={{
            height: 1,
            backgroundColor: OWNER_THEME.borderCard,
            marginLeft: 66,
          }}
        />

        <TouchableOpacity
          onPress={() => setActiveScreen('terms')}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 15,
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              backgroundColor: OWNER_THEME.rowBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <FileText size={18} color={OWNER_THEME.primaryDark} />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14.5,
                color: OWNER_THEME.textBody,
              }}
            >
              Terms & Conditions
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12,
                color: OWNER_THEME.textMuted,
                marginTop: 1,
              }}
            >
              Platform rules, operations & account terms
            </Text>
          </View>

          <ChevronRight size={18} color={OWNER_THEME.textMuted} />
        </TouchableOpacity>

        <View
          style={{
            height: 1,
            backgroundColor: OWNER_THEME.borderCard,
            marginLeft: 66,
          }}
        />

        <TouchableOpacity
          onPress={() => setActiveScreen('privacy')}
          activeOpacity={0.75}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 16,
            paddingVertical: 15,
            gap: 12,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 11,
              backgroundColor: OWNER_THEME.rowBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Lock size={18} color={OWNER_THEME.primaryDark} />
          </View>

          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14.5,
                color: OWNER_THEME.textBody,
              }}
            >
              Privacy Policy
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12,
                color: OWNER_THEME.textMuted,
                marginTop: 1,
              }}
            >
              How your plant & customer data is handled
            </Text>
          </View>

          <ChevronRight size={18} color={OWNER_THEME.textMuted} />
        </TouchableOpacity>

        {onLogout ? (
          <>
            <View
              style={{
                height: 1,
                backgroundColor: OWNER_THEME.borderCard,
                marginLeft: 66,
              }}
            />

            <TouchableOpacity
              onPress={onLogout}
              activeOpacity={0.75}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 16,
                paddingVertical: 15,
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  backgroundColor: '#FEF2F2',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <LogOut size={18} color="#DC2626" />
              </View>

              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14.5,
                    color: '#DC2626',
                  }}
                >
                  Log Out
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 12,
                    color: OWNER_THEME.textMuted,
                    marginTop: 1,
                  }}
                >
                  Sign out of your plant owner account
                </Text>
              </View>
            </TouchableOpacity>
          </>
        ) : null}
      </View>

      {/* Support Modal */}
      <Modal
        visible={supportOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSupportOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 22,
              padding: 18,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
              gap: 12,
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
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              >
                Support & Help
              </Text>
              <TouchableOpacity
                onPress={() => setSupportOpen(false)}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: OWNER_THEME.rowBg,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={15} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12.5,
                color: OWNER_THEME.textMuted,
                lineHeight: 18,
              }}
            >
              Need help setting up your RO plant, managing Khata invoices, or adding riders? Reach out anytime.
            </Text>

            {supportWhatsApp ? (
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(
                    `https://wa.me/${supportWhatsApp.replace(/\D/g, '')}`
                  ).catch(() => {})
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 12,
                  borderRadius: 12,
                  backgroundColor: '#059669',
                }}
              >
                <MessageCircle size={16} color="#FFFFFF" />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: '#FFFFFF',
                  }}
                >
                  WhatsApp Support
                </Text>
              </TouchableOpacity>
            ) : null}

            {supportPhone ? (
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(`tel:${supportPhone}`).catch(() => {})
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  paddingVertical: 11,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.rowBg,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                }}
              >
                <Phone size={15} color={OWNER_THEME.primaryDark} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: OWNER_THEME.primaryDark,
                  }}
                >
                  Call Helpline ({supportPhone})
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}
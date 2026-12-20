import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Image, Platform, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { RiderStopItem, mapOrderRowToStop, toDateKey } from '../../components/rider/types';
import { DutyToggleCard } from '../../components/rider/DutyToggleCard';
import { RiderDeliveriesTab } from '../../components/rider/RiderDeliveriesTab';
import { RiderProfileScreen } from '../../components/rider/RiderProfileScreen';
import { RiderBottomNav, RiderNavTab } from '../../components/rider/RiderBottomNav';

const HEADER_SPLASH_BG = require('../../../assets/images/blue-splash-background.png');
const DAILY_BONUS_TARGET = 10;

interface RiderHomeProps {
  riderName?: string;
  plantName?: string;
  onLogout: () => void;
}

export function RiderHome({
  riderName = 'Rider',
  plantName = 'RO Water Plant',
  onLogout,
}: RiderHomeProps) {
  const [loadingDb, setLoadingDb] = useState(true);
  const [riderLinkId, setRiderLinkId] = useState<string | null>(null);
  const [riderUserId, setRiderUserId] = useState<string | null>(null);
  const [plantId, setPlantId] = useState<string | null>(null);
  const [resolvedName, setResolvedName] = useState<string>(riderName);
  const [resolvedPlantName, setResolvedPlantName] = useState<string>(plantName);
  const [riderCode, setRiderCode] = useState<string | null>(null);
  const [vehicle, setVehicle] = useState<string | null>(null);

  const [navTab, setNavTab] = useState<RiderNavTab>('deliveries');
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [onDuty, setOnDuty] = useState(false);
  const [stops, setStops] = useState<RiderStopItem[]>([]);

  const todayKey = useMemo(() => toDateKey(new Date()), []);
  const yesterdayKey = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return toDateKey(d);
  }, []);
  const monthPrefix = useMemo(() => todayKey.slice(0, 7), [todayKey]);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const syncRiderActiveInPlantJson = useCallback(
    async (
      targetPlantId: string,
      targetLinkId: string | null,
      targetRiderUserId: string | null,
      nextActive: boolean
    ) => {
      const { data: plantRow, error } = await supabase
        .from('plants')
        .select('rider')
        .eq('id', targetPlantId)
        .maybeSingle();

      if (error || !plantRow) return;

      let list: any[] = [];
      if (Array.isArray(plantRow.rider)) {
        list = plantRow.rider;
      } else if (typeof plantRow.rider === 'string') {
        try {
          const parsed = JSON.parse(plantRow.rider);
          if (Array.isArray(parsed)) list = parsed;
        } catch {
          list = [];
        }
      }
      if (list.length === 0) return;

      const updatedList = list.map((item) => {
        const matchesLink = targetLinkId && String(item?.id) === targetLinkId;
        const matchesRider =
          targetRiderUserId &&
          (String(item?.rider_id) === targetRiderUserId || String(item?.id) === targetRiderUserId);
        return matchesLink || matchesRider ? { ...item, active: nextActive } : item;
      });

      await supabase.from('plants').update({ rider: updatedList }).eq('id', targetPlantId);
    },
    []
  );

  const loadRiderDataFromDb = useCallback(async () => {
    setLoadingDb(true);
    try {
      const { data: sessionRes } = await supabase.auth.getSession();
      const authUser = sessionRes?.session?.user;
      if (!authUser) return;

      const { data: appUser } = await supabase
        .from('users')
        .select('id, full_name, user_code')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      if (!appUser?.id) return;

      const uid = String(appUser.id);
      setRiderUserId(uid);
      if (appUser.full_name) setResolvedName(String(appUser.full_name));
      if (appUser.user_code) setRiderCode(String(appUser.user_code));

      const { data: linkRow } = await supabase
        .from('plant_riders')
        .select('id, plant_id, on_duty, rider_code, vehicle')
        .eq('rider_id', uid)
        .maybeSingle();

      let targetPlantId: string | null = null;
      if (linkRow) {
        setRiderLinkId(String(linkRow.id));
        setOnDuty(Boolean(linkRow.on_duty));
        if (linkRow.rider_code) setRiderCode(String(linkRow.rider_code));
        if (linkRow.vehicle) setVehicle(String(linkRow.vehicle));
        targetPlantId = linkRow.plant_id ? String(linkRow.plant_id) : null;
        setPlantId(targetPlantId);
      } else {
        setOnDuty(false);
      }

      if (targetPlantId) {
        const { data: plantRow } = await supabase
          .from('plants')
          .select('name')
          .eq('id', targetPlantId)
          .maybeSingle();
        if (plantRow?.name) setResolvedPlantName(String(plantRow.name));
      }

      let orderRows: any[] = [];
      const { data: assignedOrders } = await supabase
        .from('orders')
        .select('*')
        .eq('rider_id', uid)
        .order('created_at', { ascending: false });

      if (assignedOrders && assignedOrders.length > 0) {
        orderRows = assignedOrders;
      } else if (targetPlantId) {
        const { data: plantOrders } = await supabase
          .from('orders')
          .select('*')
          .eq('plant_id', targetPlantId)
          .order('created_at', { ascending: false });
        orderRows = plantOrders || [];
      }

      setStops(orderRows.map(mapOrderRowToStop));
    } catch (err) {
      console.error('Failed to load rider data from Supabase:', err);
    } finally {
      setLoadingDb(false);
    }
  }, []);

  useEffect(() => {
    loadRiderDataFromDb();
  }, [loadRiderDataFromDb]);

  const handleToggleDuty = async () => {
    triggerHaptic();
    const nextDuty = !onDuty;
    setOnDuty(nextDuty);

    if (riderLinkId) {
      await supabase.from('plant_riders').update({ on_duty: nextDuty }).eq('id', riderLinkId);
    }
    if (plantId) {
      await syncRiderActiveInPlantJson(plantId, riderLinkId, riderUserId, nextDuty);
    }
  };

  const handleConfirmDelivery = async (stopId: string, empties: number) => {
    triggerHaptic();
    const nowIso = new Date().toISOString();
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

    setStops((prev) =>
      prev.map((item) =>
        item.id === stopId
          ? { ...item, status: 'delivered', emptyReturned: empties, deliveredAt: nowTime, deliveredDateKey: todayKey }
          : item
      )
    );

    await supabase
      .from('orders')
      .update({ status: 'delivered', step_index: 3, empty_return: empties, updated_at: nowIso })
      .eq('id', stopId);
  };

  const pendingCount = useMemo(() => stops.filter((s) => s.status === 'pending').length, [stops]);

  const remainingForBonus = useMemo(() => {
    const todayDone = stops.filter(
      (s) => s.status === 'delivered' && (s.deliveredDateKey || todayKey) === todayKey
    ).length;
    return Math.max(0, DAILY_BONUS_TARGET - todayDone);
  }, [stops, todayKey]);

  if (loadingDb) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#F0F9FF', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#0284C7" />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F0F9FF' }}>
      {navTab === 'deliveries' ? (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
          <View style={{ position: 'relative', backgroundColor: '#0284C7', overflow: 'hidden' }}>
            <Image
              source={HEADER_SPLASH_BG}
              resizeMode="stretch"
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', opacity: 0.65 }}
            />
            <LinearGradient
              colors={['rgba(3, 105, 161, 0.56)', 'rgba(2, 132, 199, 0.40)', 'rgba(14, 165, 233, 0.25)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ paddingBottom: 18 }}
            >
              <SafeAreaView edges={['top']}>
                <View style={{ paddingHorizontal: 18, paddingTop: 10 }}>
                  <Text style={{ fontFamily: 'PlusJakartaSans_700Bold', fontSize: 18, color: '#FFFFFF' }}>
                    {lang === 'en' ? 'Shift & Duty' : 'ڈیوٹی کنٹرول'}
                  </Text>
                  <DutyToggleCard
                    onDuty={onDuty}
                    lang={lang}
                    onToggle={handleToggleDuty}
                  />
                </View>
              </SafeAreaView>
            </LinearGradient>
          </View>

          <RiderDeliveriesTab
            lang={lang}
            stops={stops}
            todayKey={todayKey}
            yesterdayKey={yesterdayKey}
            monthPrefix={monthPrefix}
            remainingForBonus={remainingForBonus}
            onConfirmDelivery={handleConfirmDelivery}
            onTriggerHaptic={triggerHaptic}
          />
        </ScrollView>
      ) : (
        <RiderProfileScreen
          riderName={resolvedName}
          plantName={resolvedPlantName}
          riderCode={riderCode}
          vehicle={vehicle}
          onDuty={onDuty}
          lang={lang}
          onToggleLang={() => setLang((prev) => (prev === 'en' ? 'ur' : 'en'))}
          onLogout={onLogout}
          onTriggerHaptic={triggerHaptic}
        />
      )}

      <RiderBottomNav
        activeTab={navTab}
        pendingCount={pendingCount}
        lang={lang}
        onSelectTab={setNavTab}
        onTriggerHaptic={triggerHaptic}
      />
    </View>
  );
}
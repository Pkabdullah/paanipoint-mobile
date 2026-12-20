import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
  ActivityIndicator,
  Alert,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Truck,
  BookOpen,
  Package,
  Users,
  Store,
  Bell,
  Search,
  X,
  Globe,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '@/lib/supabase';
import { OwnerProfile } from '@/components/NewOwnerSetup';
import { OWNER_THEME } from '@/components/owner/ownerTheme';
import { DeliveryPricingConfig } from '@/components/owner/ownerTypes';
import {
  OwnerAnalyticsCard,
  PlantPerformanceMetrics,
} from '@/components/owner/OwnerAnalyticsCard';
import {
  OwnerNotificationsModal,
  OwnerNotificationItem,
} from '@/components/owner/OwnerNotificationsModal';
import {
  OwnerOrdersScreen,
  OwnerOrder,
  NewManualOrderInput,
  calculateDeliveryFee,
} from '@/components/owner/OwnerOrdersScreen';
import {
  OwnerKhataScreen,
  KhataAccount,
} from '@/components/owner/OwnerKhataScreen';
import {
  OwnerCatalogScreen,
  CatalogItem,
  BottleSizeOption,
  INITIAL_CATALOG_ITEMS,
  BottleInventoryState,
  INITIAL_BOTTLE_INVENTORY,
  normalizeOwnerCatalogArray,
} from '@/components/owner/OwnerCatalogScreen';
import {
  EditRiderPayload,
  OwnerRidersScreen,
  PlantRiderItem,
} from '@/components/owner/OwnerRidersScreen';
import { OwnerPlantSettingsScreen } from '@/components/owner/OwnerPlantSettingsScreen';
import { useOwnerPresence } from '@/components/owner/useOwnerPresence';
import { OwnerPresencePill } from '@/components/owner/OwnerPresencePill';

const HEADER_SPLASH_BG = require('../../assets/images/blue-splash-background.png');

const VALID_SIZES: BottleSizeOption[] = [
  '19L',
  '15L',
  '10L',
  '6L',
  '1.5L',
  '500ml',
];

function normalizeBottleSize(raw: unknown): BottleSizeOption {
  const value = String(raw ?? '').trim();
  return (VALID_SIZES as string[]).includes(value)
    ? (value as BottleSizeOption)
    : '19L';
}

function toDbMobile(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (/^03\d{9}$/.test(digits)) {
    return `+92${digits.slice(1)}`;
  }
  if (/^923\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  if (/^3\d{9}$/.test(digits)) {
    return `+92${digits}`;
  }
  return digits.startsWith('+') ? digits : `+${digits}`;
}

function toDisplayMobile(raw: string): string {
  const digits = String(raw ?? '').replace(/\D/g, '');
  if (/^923\d{9}$/.test(digits)) {
    return `0${digits.slice(2)}`;
  }
  if (/^03\d{9}$/.test(digits)) {
    return digits;
  }
  if (/^3\d{9}$/.test(digits)) {
    return `0${digits}`;
  }
  return String(raw ?? '').trim();
}

function stripRiderCode(rawName: string): string {
  return String(rawName ?? '').replace(/\s*\([^)]*\)\s*$/, '').trim();
}

function normalizeWorkingHoursArray(updated: OwnerProfile) {
  const anyProfile = updated as any;
  const raw = anyProfile.workingHours ?? anyProfile.working_hours;

  if (Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw === 'string' && raw.trim()) {
    if (raw.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // ignore parse error
      }
    }
    return [{ day: 'Daily', isOpen: true, label: raw.trim() }];
  }
  if (Array.isArray(updated.weeklySchedule) && updated.weeklySchedule.length > 0) {
    return updated.weeklySchedule.map((d) => ({
      day: d.day,
      isOpen: Boolean(d.isOpen),
      openTime: d.openTime || '',
      closeTime: d.closeTime || '',
      label: d.isOpen
        ? d.openTime && d.closeTime
          ? `${d.openTime} – ${d.closeTime}`
          : ''
        : 'Closed',
    }));
  }
  return [];
}

interface StoredRiderJsonItem {
  id: string;
  rider_id?: string | null;
  name: string;
  phone: string;
  vehicle: string;
  assignedZones: string[];
  active: boolean;
}

function buildRidersArray(riderList: PlantRiderItem[]): StoredRiderJsonItem[] {
  return riderList.map((r) => ({
    id: r.id,
    rider_id: r.id,
    name: r.name,
    phone: toDisplayMobile(r.phone),
    vehicle: r.vehicle || 'Bike + Bottle Rack',
    assignedZones: r.assignedZones ?? [],
    active: Boolean(r.active),
  }));
}

function parseRidersJsonFromPlantRow(
  row: any,
  defaultAreas: string[]
): PlantRiderItem[] {
  let raw: unknown = row?.rider;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = [];
    }
  }
  if (!Array.isArray(raw)) return [];

  return raw
    .filter((item) => item && (item.name || item.phone))
    .map((item, idx) => ({
      id: String(item.id || item.rider_id || `rider-${idx + 1}`),
      name: String(item.name ?? 'Rider').trim(),
      phone: item.phone ? toDisplayMobile(String(item.phone)) : '',
      vehicle: String(item.vehicle ?? 'Bike + Bottle Rack').trim(),
      assignedZones:
        Array.isArray(item.assignedZones) && item.assignedZones.length > 0
          ? item.assignedZones.map(String)
          : defaultAreas,
      active: item.active !== undefined ? Boolean(item.active) : true,
    }));
}

interface OwnerHomeProps {
  profile: OwnerProfile;
  onUpdateProfile: (updated: OwnerProfile) => void;
  onLogout: () => void;
}

type OwnerScreenKey = 'home' | 'khata' | 'stock' | 'riders' | 'plant';

function normalizeStage(
  status?: string | null
): 'incoming' | 'accepted' | 'dispatched' | 'delivered' {
  if (
    status === 'accepted' ||
    status === 'dispatched' ||
    status === 'delivered'
  ) {
    return status;
  }
  if (status === 'out_for_delivery') return 'dispatched';
  return 'incoming';
}

function mapOrderRowToOwnerOrder(row: any): OwnerOrder {
  const bottles = Number(row.total_bottles) || 1;
  const parsedAmount = Number(row.total_amount);
  const rawFulfillment = String(row.fulfillment_type ?? '').toLowerCase();
  const fulfillmentType: 'delivery' | 'shop_pickup' =
    rawFulfillment === 'shop_pickup' || rawFulfillment === 'pickup'
      ? 'shop_pickup'
      : 'delivery';

  return {
    id: String(row.id),
    orderNumber: row.order_number ? String(row.order_number) : undefined,
    customerName: String(row.customer_name ?? ''),
    phone: String(row.customer_phone ?? ''),
    fulfillmentType,
    zone: String(row.delivery_area ?? ''),
    addressDetail: String(row.delivery_address ?? ''),
    itemsSummary: row.items_summary
      ? String(row.items_summary)
      : `${bottles} × 19L ${bottles > 1 ? 'Bottles' : 'Bottle'}`,
    totalAmount:
      Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : undefined,
    bottles,
    emptyReturned:
      typeof row.empty_return === 'number' ? row.empty_return : undefined,
    floorLabel: row.floor_label ? String(row.floor_label) : 'Ground',
    hasLift: typeof row.has_lift === 'boolean' ? row.has_lift : true,
    paymentType:
      String(row.payment_mode ?? '').toLowerCase() === 'cod' ? 'COD' : 'Khata',
    stage: normalizeStage(row.status),
    riderName: row.rider_name ? String(row.rider_name) : undefined,
    placedAt: row.created_at
      ? new Date(row.created_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '',
  };
}

function mapCatalogFromPlantRow(
  row: any,
  targetPlantId?: string | null
): CatalogItem[] {
  const normalized = normalizeOwnerCatalogArray(row?.catalog);
  return normalized.map((item, idx) => ({
    ...item,
    id: String(item.id || `item-${idx + 1}`),
    plantId: targetPlantId ?? (row?.id ? String(row.id) : undefined),
    sizeLabel: normalizeBottleSize(item.sizeLabel),
  }));
}

function parseInventoryFromPlantRow(row: any): BottleInventoryState {
  let rawInv = row?.bottle_inventory;
  if (typeof rawInv === 'string') {
    try {
      rawInv = JSON.parse(rawInv);
    } catch {
      rawInv = null;
    }
  }
  return {
    filledAtShop: Math.max(
      0,
      Number(
        row?.filled_bottles ?? row?.filled_at_shop ?? rawInv?.filledAtShop ?? 0
      ) || 0
    ),
    emptyAtShop: Math.max(
      0,
      Number(
        row?.empty_bottles ?? row?.empty_at_shop ?? rawInv?.emptyAtShop ?? 0
      ) || 0
    ),
  };
}

function parseDeliveryFromPlantRow(row: any): DeliveryPricingConfig {
  let rawCfg = row?.delivery_config;
  if (typeof rawCfg === 'string') {
    try {
      rawCfg = JSON.parse(rawCfg);
    } catch {
      rawCfg = null;
    }
  }
  const mode =
    rawCfg?.mode === 'free' || rawCfg?.mode === 'custom' || rawCfg?.mode === 'flat'
      ? rawCfg.mode
      : 'free';
  return {
    mode,
    flatFee: Math.max(0, Number(rawCfg?.flatFee) || 0),
    zoneFees:
      rawCfg?.zoneFees && typeof rawCfg.zoneFees === 'object'
        ? rawCfg.zoneFees
        : {},
  };
}

export function OwnerHome({
  profile,
  onUpdateProfile,
  onLogout,
}: OwnerHomeProps) {
  const [ownerUserId, setOwnerUserId] = useState<string | null>(null);
  const [plantId, setPlantId] = useState<string | null>(null);
  const [plantCode, setPlantCode] = useState<string>('');
  const [ownerCode, setOwnerCode] = useState<string>('');
  const [loadingDb, setLoadingDb] = useState(true);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const onUpdateProfileRef = useRef(onUpdateProfile);
  onUpdateProfileRef.current = onUpdateProfile;

  const serviceAreasRef = useRef(profile.serviceAreas ?? []);
  serviceAreasRef.current = profile.serviceAreas ?? [];

  const syncedInitialProfileRef = useRef(false);
  const initializedRidersRef = useRef(false);
  const notifiedThresholdsRef = useRef<Record<string, number>>({});

  const {
    mode: presenceMode,
    cycleMode: cyclePresenceMode,
    isOnline: isOwnerOnline,
  } = useOwnerPresence(plantId);

  const [screen, setScreen] = useState<OwnerScreenKey>('home');
  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [orderSearch, setOrderSearch] = useState('');
  const [lang, setLang] = useState<'en' | 'ur'>('en');

  const [orders, setOrders] = useState<OwnerOrder[]>([]);
  const [khata, setKhata] = useState<KhataAccount[]>([]);
  const [riders, setRiders] = useState<PlantRiderItem[]>([]);
  const [catalogItems, setCatalogItems] =
    useState<CatalogItem[]>(INITIAL_CATALOG_ITEMS);
  const [bottleInventory, setBottleInventory] = useState<BottleInventoryState>(
    INITIAL_BOTTLE_INVENTORY
  );
  const [notifications, setNotifications] = useState<OwnerNotificationItem[]>([]);
  const [metrics, setMetrics] = useState<PlantPerformanceMetrics>({
    bottlesDeliveredToday: 0,
    bottlesDeliveredMonth: 0,
    emptyCollectedToday: 0,
    earningsToday: 0,
    earningsYesterday: 0,
    earningsWeekly: 0,
    earningsMonthly: 0,
    cashCollectedToday: 0,
    khataAddedToday: 0,
    expensesMonthly: 0,
  });
  const [deliveryConfig, setDeliveryConfig] = useState<DeliveryPricingConfig>({
    mode: 'free',
    flatFee: 0,
    zoneFees: {},
  });

  const [seenOrderIds, setSeenOrderIds] = useState<Record<string, true>>({});
  const [seenKhataIds, setSeenKhataIds] = useState<Record<string, true>>({});
  const [seenRiderIds, setSeenRiderIds] = useState<Record<string, true>>({});

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const checkAndNotifyKhataThreshold = useCallback(
    async (acc: KhataAccount) => {
      const limit = Number(acc.creditLimit || 0);
      const due = Number(acc.balanceDue || 0);
      if (limit <= 0 || due < limit * 0.9) return;
      if (notifiedThresholdsRef.current[acc.id] === limit) return;

      notifiedThresholdsRef.current[acc.id] = limit;

      const reached = due >= limit;
      const title = reached
        ? `Khata Limit Reached — ${acc.name}`
        : `Khata Near Limit — ${acc.name}`;
      const body = reached
        ? `${acc.name} reached Rs. ${due.toLocaleString()} (limit Rs. ${limit.toLocaleString()}).`
        : `${acc.name} is at Rs. ${due.toLocaleString()} near limit Rs. ${limit.toLocaleString()}.`;

      setNotifications((prev) => [
        {
          id: `khata-limit-${acc.id}-${Date.now()}`,
          title,
          detail: body,
          time: 'Just now',
          unread: true,
        },
        ...prev,
      ]);

      if (ownerUserId) {
        await supabase.from('notifications').insert({
          user_id: ownerUserId,
          title,
          body,
          unread: true,
        });
      }
    },
    [ownerUserId]
  );

  useEffect(() => {
    if (screen === 'home') {
      const incoming = orders.filter((o) => o.stage === 'incoming');
      if (incoming.some((o) => !seenOrderIds[o.id])) {
        setSeenOrderIds((prev) => {
          const next = { ...prev };
          incoming.forEach((o) => {
            next[o.id] = true;
          });
          return next;
        });
      }
    } else if (screen === 'khata') {
      const pending = khata.filter((acc) => acc.status === 'pending');
      if (pending.some((acc) => !seenKhataIds[acc.id])) {
        setSeenKhataIds((prev) => {
          const next = { ...prev };
          pending.forEach((acc) => {
            next[acc.id] = true;
          });
          return next;
        });
      }
    } else if (screen === 'riders') {
      if (riders.some((r) => !seenRiderIds[r.id])) {
        setSeenRiderIds((prev) => {
          const next = { ...prev };
          riders.forEach((r) => {
            next[r.id] = true;
          });
          return next;
        });
      }
    }
  }, [screen, orders, khata, riders, seenOrderIds, seenKhataIds, seenRiderIds]);

  const fetchCatalogFromPlantDb = useCallback(async (targetPlantId: string) => {
    setLoadingCatalog(true);
    try {
      const { data, error } = await supabase
        .from('plants')
        .select('id, catalog')
        .eq('id', targetPlantId)
        .maybeSingle();

      if (error) {
        console.warn('Failed to load plants.catalog:', error.message);
        return;
      }

      setCatalogItems(mapCatalogFromPlantRow(data, targetPlantId));
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  const persistRidersJsonToPlant = useCallback(
    async (targetPlantId: string, riderList: PlantRiderItem[]) => {
      const { error } = await supabase
        .from('plants')
        .update({
          rider: buildRidersArray(riderList),
        })
        .eq('id', targetPlantId);

      if (error) {
        console.warn('Failed to save plants.rider:', error.message);
      }
    },
    []
  );

  const fetchRidersForPlant = useCallback(
    async (
      targetPlantId: string,
      plantRow?: any
    ): Promise<PlantRiderItem[]> => {
      const defaultAreas = serviceAreasRef.current;
      const jsonRiders = parseRidersJsonFromPlantRow(plantRow, defaultAreas);

      const { data: rpcRows, error: rpcErr } = await supabase.rpc(
        'get_plant_riders',
        { p_plant_id: targetPlantId }
      );

      if (!rpcErr && Array.isArray(rpcRows) && rpcRows.length > 0) {
        return rpcRows.map((row: any) => {
          const phoneValue = row.phone ? toDisplayMobile(String(row.phone)) : '';
          const matchedJson = jsonRiders.find(
            (jr) => jr.id === String(row.link_id) || jr.phone === phoneValue
          );

          const rawName = row.full_name ? String(row.full_name).trim() : '';
          const userCode = row.user_code ? String(row.user_code).trim() : '';
          const formattedName =
            rawName && userCode
              ? `${rawName} (${userCode})`
              : rawName ||
                matchedJson?.name ||
                userCode ||
                (plantRow?.rider_name ? String(plantRow.rider_name).trim() : 'Rider');

          const vehicleText =
            row.vehicle && !String(row.vehicle).trim().startsWith('[')
              ? String(row.vehicle).trim()
              : matchedJson?.vehicle || 'Bike + Bottle Rack';

          return {
            id: String(row.link_id),
            name: formattedName,
            phone: phoneValue || matchedJson?.phone || '',
            vehicle: vehicleText,
            assignedZones:
              Array.isArray(row.assigned_zones) && row.assigned_zones.length > 0
                ? row.assigned_zones
                : matchedJson?.assignedZones?.length
                ? matchedJson.assignedZones
                : defaultAreas,
            active: row.on_duty !== undefined ? Boolean(row.on_duty) : true,
          };
        });
      }

      const { data: riderLinks, error: linksErr } = await supabase
        .from('plant_riders')
        .select('*')
        .eq('plant_id', targetPlantId)
        .order('created_at', { ascending: false });

      const links = !linksErr && Array.isArray(riderLinks) ? riderLinks : [];

      if (links.length > 0) {
        const riderIds = Array.from(
          new Set(links.map((r: any) => r.rider_id).filter(Boolean))
        );

        const riderUsersMap = new Map<
          string,
          { full_name?: string; phone?: string; user_code?: string }
        >();

        if (riderIds.length > 0) {
          const { data: riderUsers } = await supabase
            .from('users')
            .select('id, full_name, phone, user_code')
            .in('id', riderIds);

          (riderUsers || []).forEach((ru: any) => {
            riderUsersMap.set(String(ru.id), {
              full_name: ru.full_name ? String(ru.full_name) : undefined,
              phone: ru.phone ? String(ru.phone) : undefined,
              user_code: ru.user_code ? String(ru.user_code) : undefined,
            });
          });
        }

        return links.map((row: any) => {
          const ru = riderUsersMap.get(String(row.rider_id));
          const localPhone = ru?.phone ? toDisplayMobile(ru.phone) : '';
          const matchedJson = jsonRiders.find(
            (jr) => jr.id === String(row.id) || (localPhone && jr.phone === localPhone)
          );

          const rawName = ru?.full_name ? String(ru.full_name).trim() : '';
          const formattedName =
            rawName && ru?.user_code
              ? `${rawName} (${ru.user_code})`
              : rawName ||
                matchedJson?.name ||
                (ru?.user_code ? String(ru.user_code) : '') ||
                (plantRow?.rider_name ? String(plantRow.rider_name).trim() : 'Rider');

          const vehicleText =
            row.vehicle && !String(row.vehicle).trim().startsWith('[')
              ? String(row.vehicle)
              : matchedJson?.vehicle || 'Bike + Bottle Rack';

          return {
            id: String(row.id),
            name: formattedName,
            phone:
              localPhone ||
              matchedJson?.phone ||
              (plantRow?.rider_phone
                ? toDisplayMobile(String(plantRow.rider_phone))
                : ''),
            vehicle: vehicleText,
            assignedZones:
              Array.isArray(row.assigned_zones) && row.assigned_zones.length > 0
                ? row.assigned_zones
                : matchedJson?.assignedZones?.length
                ? matchedJson.assignedZones
                : defaultAreas,
            active: row.on_duty !== undefined ? Boolean(row.on_duty) : true,
          };
        });
      }

      if (jsonRiders.length > 0) {
        return jsonRiders;
      }

      if (plantRow?.rider_name || plantRow?.rider_phone) {
        return [
          {
            id: plantRow?.rider_id
              ? String(plantRow.rider_id)
              : `plant-rider-${targetPlantId}`,
            name: String(plantRow.rider_name ?? 'Rider').trim(),
            phone: plantRow.rider_phone
              ? toDisplayMobile(String(plantRow.rider_phone))
              : '',
            vehicle:
              plantRow.rider_vehicle &&
              !String(plantRow.rider_vehicle).trim().startsWith('[')
                ? String(plantRow.rider_vehicle).trim()
                : 'Bike + Bottle Rack',
            assignedZones: defaultAreas,
            active: true,
          },
        ];
      }

      return [];
    },
    []
  );

  const buildMappedKhata = useCallback(
    async (khataRows: any[], orderRows: any[] = []): Promise<KhataAccount[]> => {
      const activeRows = (khataRows || []).filter(
        (row: any) => row?.status === 'active' || row?.status === 'pending'
      );
      if (activeRows.length === 0) return [];

      const customerIds = Array.from(
        new Set(activeRows.map((k: any) => k.customer_user_id).filter(Boolean))
      );

      const userMap = new Map<string, { full_name?: string; phone?: string }>();
      const profileMap = new Map<
        string,
        { name?: string; phone?: string; area?: string; address?: string }
      >();

      if (customerIds.length > 0) {
        const [usersLookup, custProfilesLookup] = await Promise.all([
          supabase
            .from('users')
            .select('id, full_name, phone')
            .in('id', customerIds),
          supabase
            .from('customer_profiles')
            .select('*')
            .in('user_id', customerIds),
        ]);

        (usersLookup.data || []).forEach((u: any) => {
          if (!u?.id) return;
          userMap.set(String(u.id), {
            full_name: u.full_name ? String(u.full_name).trim() : undefined,
            phone: u.phone ? String(u.phone).trim() : undefined,
          });
        });

        (custProfilesLookup.data || []).forEach((cp: any) => {
          const uid = cp?.user_id ?? cp?.id;
          if (!uid) return;
          profileMap.set(String(uid), {
            name: cp.full_name ? String(cp.full_name).trim() : undefined,
            phone: cp.phone ? String(cp.phone).trim() : undefined,
            area: cp.area ? String(cp.area).trim() : undefined,
            address: cp.address
              ? String(cp.address).trim()
              : cp.delivery_address
              ? String(cp.delivery_address).trim()
              : undefined,
          });
        });
      }

      const orderContactMap = new Map<
        string,
        { name?: string; phone?: string; area?: string; address?: string }
      >();
      (orderRows || []).forEach((ord: any) => {
        const uid = ord?.customer_user_id;
        if (!uid) return;
        const key = String(uid);
        if (!orderContactMap.has(key)) {
          orderContactMap.set(key, {
            name: ord.customer_name ? String(ord.customer_name).trim() : undefined,
            phone: ord.customer_phone ? String(ord.customer_phone).trim() : undefined,
            area: ord.delivery_area ? String(ord.delivery_area).trim() : undefined,
            address: ord.delivery_address
              ? String(ord.delivery_address).trim()
              : undefined,
          });
        }
      });

      return activeRows.map((row: any) => {
        const uid = String(row.customer_user_id ?? '');
        const uInfo = userMap.get(uid);
        const pInfo = profileMap.get(uid);
        const oInfo = orderContactMap.get(uid);

        const resolvedName =
          row.customer_name ||
          uInfo?.full_name ||
          pInfo?.name ||
          oInfo?.name ||
          '';

        const resolvedPhone =
          row.customer_phone ||
          uInfo?.phone ||
          pInfo?.phone ||
          oInfo?.phone ||
          '';

        const areaText =
          row.customer_area || pInfo?.area || oInfo?.area || '';
        const addressText =
          row.customer_address || pInfo?.address || oInfo?.address || '';
        const zoneDisplay = addressText
          ? areaText
            ? `${areaText} • ${addressText}`
            : addressText
          : areaText;

        const normalizedStatus: 'pending' | 'active' =
          row.status === 'pending' ? 'pending' : 'active';

        return {
          id: String(row.id),
          name: String(resolvedName),
          zone: String(zoneDisplay),
          phone: String(resolvedPhone),
          bottlesAtHome: Number(row.empties_held) || 0,
          monthlyBottles: Number(row.total_full_month) || 0,
          balanceDue: Number(row.pending_dues) || 0,
          status: normalizedStatus,
          creditLimit:
            row.credit_limit !== undefined && row.credit_limit !== null
              ? Number(row.credit_limit) || null
              : null,
        };
      });
    },
    []
  );

  const refreshKhataFromDb = useCallback(async () => {
    if (!plantId) return;

    const [khataRes, ordersRes] = await Promise.all([
      supabase
        .from('khata_accounts')
        .select('*')
        .eq('plant_id', plantId)
        .order('updated_at', { ascending: false }),
      supabase
        .from('orders')
        .select(
          'customer_user_id, customer_name, customer_phone, delivery_area, delivery_address'
        )
        .eq('plant_id', plantId)
        .order('created_at', { ascending: false }),
    ]);

    if (khataRes.error || !khataRes.data) return;

    const mappedKhata = await buildMappedKhata(
      khataRes.data,
      ordersRes.data || []
    );
    setKhata(mappedKhata);
    mappedKhata.forEach((acc) => {
      void checkAndNotifyKhataThreshold(acc);
    });
  }, [buildMappedKhata, checkAndNotifyKhataThreshold, plantId]);

  const refreshOrdersFromDb = useCallback(async () => {
    if (!plantId) return;

    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('plant_id', plantId)
      .order('created_at', { ascending: false });

    if (error || !data) return;
    setOrders(data.map(mapOrderRowToOwnerOrder));
  }, [plantId]);

  const openApprovedKhata = useCallback(() => {
    triggerHaptic();
    setScreen('khata');
    void refreshKhataFromDb();
  }, [refreshKhataFromDb, triggerHaptic]);

  const handleApproveKhata = useCallback(
    async (id: string) => {
      triggerHaptic();
      setKhata((prev) =>
        prev.map((acc) => (acc.id === id ? { ...acc, status: 'active' } : acc))
      );
      setSeenKhataIds((prev) => ({ ...prev, [id]: true }));

      const { error } = await supabase
        .from('khata_accounts')
        .update({
          status: 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) {
        Alert.alert('Khata Approval Failed', error.message);
        return;
      }

      setScreen('khata');
    },
    [triggerHaptic]
  );

  const handleSetKhataThreshold = useCallback(
    async (id: string, limit: number | null) => {
      triggerHaptic();
      delete notifiedThresholdsRef.current[id];

      let updatedAcc: KhataAccount | null = null;
      setKhata((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c;
          updatedAcc = { ...c, creditLimit: limit };
          return updatedAcc;
        })
      );

      const { error } = await supabase
        .from('khata_accounts')
        .update({
          credit_limit: limit,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) {
        Alert.alert('Threshold Update Failed', error.message);
        return;
      }

      if (updatedAcc) {
        void checkAndNotifyKhataThreshold(updatedAcc);
      }
    },
    [checkAndNotifyKhataThreshold, triggerHaptic]
  );

  const handleEditRider = async (updated: EditRiderPayload) => {
    triggerHaptic();
    const cleanName = stripRiderCode(updated.name);
    const localPhone = toDisplayMobile(updated.phone);
    const dbPhone = toDbMobile(localPhone);
    const cleanVehicle = updated.vehicle.trim() || 'Bike + Bottle Rack';

    const nextRiders = riders.map((r) =>
      r.id === updated.id
        ? {
            ...r,
            name: updated.name,
            phone: localPhone,
            vehicle: cleanVehicle,
            assignedZones: updated.assignedZones,
            active: updated.active,
          }
        : r
    );
    setRiders(nextRiders);

    const { data: linkRow, error: riderLinkErr } = await supabase
      .from('plant_riders')
      .update({
        on_duty: updated.active,
        vehicle: cleanVehicle,
        assigned_zones: updated.assignedZones,
      })
      .eq('id', updated.id)
      .select('rider_id')
      .maybeSingle();

    if (riderLinkErr) {
      Alert.alert('Rider Update Failed', riderLinkErr.message);
      return;
    }

    if (linkRow?.rider_id) {
      await supabase
        .from('users')
        .update({ full_name: cleanName, phone: dbPhone })
        .eq('id', linkRow.rider_id);
    }

    if (plantId) {
      await persistRidersJsonToPlant(plantId, nextRiders);
    }
  };

  const handleRemoveRider = async (riderLinkId: string) => {
    triggerHaptic();
    const nextRiders = riders.filter((r) => r.id !== riderLinkId);
    setRiders(nextRiders);

    if (!plantId) return;

    const { error } = await supabase.rpc('remove_plant_rider', {
      p_plant_id: plantId,
      p_link_id: riderLinkId,
    });

    if (error) {
      Alert.alert('Remove Rider Failed', error.message);
      return;
    }

    await persistRidersJsonToPlant(plantId, nextRiders);
  };

  const loadAllOwnerDataFromDb = useCallback(async () => {
    setLoadingDb(true);
    try {
      const { data: sessionRes } = await supabase.auth.getSession();
      const authUser = sessionRes?.session?.user;
      if (!authUser) {
        setLoadingDb(false);
        return;
      }

      const { data: appUser } = await supabase
        .from('users')
        .select('id, user_code')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();

      if (!appUser?.id) {
        setLoadingDb(false);
        return;
      }

      const resolvedOwnerId = String(appUser.id);
      setOwnerUserId(resolvedOwnerId);

      const { data: plantRow } = await supabase
        .from('plants')
        .select('*')
        .eq('owner_user_id', resolvedOwnerId)
        .maybeSingle();

      const resolvedPlantId = plantRow?.id ? String(plantRow.id) : null;
      setPlantId(resolvedPlantId);
      setPlantCode(plantRow?.plant_code ? String(plantRow.plant_code) : '');
      setOwnerCode(plantRow?.owner_code ? String(plantRow.owner_code) : '');

      const dbWorkingHours = plantRow?.working_hours
        ? String(plantRow.working_hours)
        : '';
      if (dbWorkingHours && !syncedInitialProfileRef.current) {
        syncedInitialProfileRef.current = true;
        onUpdateProfileRef.current({
          ...profileRef.current,
          ...({ workingHours: dbWorkingHours } as any),
        });
      }

      setCatalogItems(mapCatalogFromPlantRow(plantRow, resolvedPlantId));
      setBottleInventory(parseInventoryFromPlantRow(plantRow));
      setDeliveryConfig(parseDeliveryFromPlantRow(plantRow));

      const [ordersRes, khataRes, loadedRiders, notifsRes] =
        await Promise.all([
          resolvedPlantId
            ? supabase
                .from('orders')
                .select('*')
                .eq('plant_id', resolvedPlantId)
                .order('created_at', { ascending: false })
            : Promise.resolve({ data: [] as any[], error: null }),
          resolvedPlantId
            ? supabase
                .from('khata_accounts')
                .select('*')
                .eq('plant_id', resolvedPlantId)
                .order('updated_at', { ascending: false })
            : Promise.resolve({ data: [] as any[], error: null }),
          resolvedPlantId
            ? fetchRidersForPlant(resolvedPlantId, plantRow)
            : Promise.resolve([] as PlantRiderItem[]),
          supabase
            .from('notifications')
            .select('*')
            .eq('user_id', resolvedOwnerId)
            .order('created_at', { ascending: false }),
        ]);

      const orderRows = ordersRes.data || [];
      const mappedOrders = orderRows.map(mapOrderRowToOwnerOrder);
      setOrders(mappedOrders);

      const deliveredRows = orderRows.filter(
        (r: any) => r.status === 'delivered'
      );
      const bottlesDeliveredTotal = deliveredRows.reduce(
        (sum: number, r: any) => sum + (Number(r.total_bottles) || 0),
        0
      );
      const emptiesCollectedTotal = deliveredRows.reduce(
        (sum: number, r: any) => sum + (Number(r.empty_return) || 0),
        0
      );
      const earningsTotal = deliveredRows.reduce(
        (sum: number, r: any) => sum + (Number(r.total_amount) || 0),
        0
      );
      const codTotal = deliveredRows
        .filter(
          (r: any) => String(r.payment_mode ?? '').toLowerCase() === 'cod'
        )
        .reduce((sum: number, r: any) => sum + (Number(r.total_amount) || 0), 0);
      const khataTotal = deliveredRows
        .filter(
          (r: any) => String(r.payment_mode ?? '').toLowerCase() !== 'cod'
        )
        .reduce((sum: number, r: any) => sum + (Number(r.total_amount) || 0), 0);

      setMetrics({
        bottlesDeliveredToday: bottlesDeliveredTotal,
        bottlesDeliveredMonth: bottlesDeliveredTotal,
        emptyCollectedToday: emptiesCollectedTotal,
        earningsToday: earningsTotal,
        earningsYesterday: 0,
        earningsWeekly: earningsTotal,
        earningsMonthly: earningsTotal,
        cashCollectedToday: codTotal,
        khataAddedToday: khataTotal,
        expensesMonthly: 0,
      });

      const mappedKhata = await buildMappedKhata(
        khataRes.data || [],
        orderRows
      );
      setKhata(mappedKhata);
      mappedKhata.forEach((acc) => {
        void checkAndNotifyKhataThreshold(acc);
      });

      setRiders(loadedRiders);

      if (!initializedRidersRef.current) {
        initializedRidersRef.current = true;
        const initialSeen: Record<string, true> = {};
        loadedRiders.forEach((r) => {
          initialSeen[r.id] = true;
        });
        setSeenRiderIds(initialSeen);
      }

      const mappedNotifs: OwnerNotificationItem[] = (notifsRes.data || []).map(
        (row: any) => ({
          id: String(row.id),
          title: String(row.title ?? ''),
          detail: String(row.body ?? ''),
          time: row.created_at
            ? new Date(row.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })
            : '',
          unread: Boolean(row.unread),
        })
      );
      setNotifications(mappedNotifs);
    } catch (err) {
      console.error('Failed to load owner data from Supabase:', err);
    } finally {
      setLoadingDb(false);
    }
  }, [buildMappedKhata, checkAndNotifyKhataThreshold, fetchRidersForPlant]);

  useEffect(() => {
    void loadAllOwnerDataFromDb();
  }, [loadAllOwnerDataFromDb]);

  // Point 2: Realtime subscription with status & payload logging
  useEffect(() => {
    if (!plantId) return;

    const channel = supabase
      .channel(`owner-tab-badges-${plantId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `plant_id=eq.${plantId}`,
        },
        (payload) => {
          console.log('[REALTIME orders]', payload.eventType, payload.new);
          void refreshOrdersFromDb();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'khata_accounts',
          filter: `plant_id=eq.${plantId}`,
        },
        (payload) => {
          console.log('[REALTIME khata]', payload.eventType, payload.new);
          void refreshKhataFromDb();
        }
      )
      .subscribe((status, err) => {
        console.log('[REALTIME status]', status, err);
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [plantId, refreshOrdersFromDb, refreshKhataFromDb]);

  // Point 3: AppState foreground re-sync + 15s fallback poll for dropped WebSockets
  useEffect(() => {
    if (!plantId) return;

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void refreshOrdersFromDb();
        void refreshKhataFromDb();
      }
    });

    const interval = setInterval(() => {
      void refreshOrdersFromDb();
      void refreshKhataFromDb();
    }, 15000);

    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, [plantId, refreshOrdersFromDb, refreshKhataFromDb]);

  const active19LRate = useMemo(() => {
    const single19L = catalogItems.find(
      (item) => item.sizeLabel === '19L' && item.packType === 'single'
    );
    return single19L?.price && single19L.price > 0 ? single19L.price : 0;
  }, [catalogItems]);

  const totalCustodyBottles = useMemo(
    () => khata.reduce((sum, acc) => sum + Math.max(0, acc.bottlesAtHome), 0),
    [khata]
  );

  const tabBadgeCounts = useMemo<Record<OwnerScreenKey, number>>(() => {
    const newIncomingOrdersCount =
      screen === 'home'
        ? 0
        : orders.filter(
            (o) => o.stage === 'incoming' && !seenOrderIds[o.id]
          ).length;

    const newKhataRequestsCount =
      screen === 'khata'
        ? 0
        : khata.filter(
            (acc) => acc.status === 'pending' && !seenKhataIds[acc.id]
          ).length;

    const newRidersCount =
      screen === 'riders'
        ? 0
        : riders.filter((r) => !seenRiderIds[r.id]).length;

    return {
      home: newIncomingOrdersCount,
      khata: newKhataRequestsCount,
      stock: 0,
      riders: newRidersCount,
      plant: 0,
    };
  }, [screen, orders, khata, riders, seenOrderIds, seenKhataIds, seenRiderIds]);

  const handlePersistCatalog = async (nextItems: CatalogItem[]) => {
    if (!plantId) {
      throw new Error('Plant record not found in database.');
    }

    const normalized = normalizeOwnerCatalogArray(nextItems).map((it, idx) => ({
      id:
        it.id && !String(it.id).startsWith('pending-')
          ? String(it.id)
          : `item-${Date.now()}-${idx}`,
      price: Math.max(0, Number(it.price) || 0),
      title: String(it.title),
      packType: it.packType,
      quantity:
        it.packType === 'single' ? 1 : Math.max(2, Number(it.quantity) || 2),
      available: Boolean(it.available),
      sizeLabel: it.sizeLabel,
    }));

    const updatePayload: Record<string, any> = {
      catalog: normalized,
    };

    const single19L = normalized.find(
      (item) => item.sizeLabel === '19L' && item.packType === 'single'
    );
    if (single19L && Number(single19L.price) > 0) {
      updatePayload.price_per_bottle = Number(single19L.price);
    }

    const { error } = await supabase
      .from('plants')
      .update(updatePayload)
      .eq('id', plantId);

    if (error) {
      throw new Error(error.message);
    }

    await fetchCatalogFromPlantDb(plantId);
  };

  const handlePersistInventory = async (nextInv: BottleInventoryState) => {
    const clean: BottleInventoryState = {
      filledAtShop: Math.max(0, Number(nextInv.filledAtShop) || 0),
      emptyAtShop: Math.max(0, Number(nextInv.emptyAtShop) || 0),
    };
    setBottleInventory(clean);
    if (!plantId) return;

    const { error } = await supabase
      .from('plants')
      .update({
        filled_bottles: clean.filledAtShop,
        empty_bottles: clean.emptyAtShop,
        bottle_inventory: clean,
      })
      .eq('id', plantId);

    if (error) {
      throw new Error(error.message);
    }
  };

  const handlePersistDeliveryConfig = async (nextCfg: DeliveryPricingConfig) => {
    setDeliveryConfig(nextCfg);
    if (!plantId) return;

    const { error } = await supabase
      .from('plants')
      .update({
        delivery_config: nextCfg,
      })
      .eq('id', plantId);

    if (error) {
      throw new Error(error.message);
    }
  };

  const handlePersistProfile = async (updated: OwnerProfile) => {
    const workingHoursArray = normalizeWorkingHoursArray(updated);
    onUpdateProfile({
      ...updated,
      ...({ workingHours: workingHoursArray } as any),
    });

    if (!plantId) return;

    const { error } = await supabase
      .from('plants')
      .update({
        name: updated.plantName,
        area: updated.primaryArea || updated.serviceAreas?.[0] || '',
        address: updated.plantAddress,
        tds_ppm: updated.tdsPpm,
        working_hours: workingHoursArray,
      })
      .eq('id', plantId);

    if (error) {
      Alert.alert('Plant Update Failed', error.message);
    }
  };

  const applyCompletedSale = (
    bottles: number,
    emptyReturned: number,
    earned: number,
    paymentType: 'COD' | 'Khata'
  ) => {
    setMetrics((m) => ({
      ...m,
      bottlesDeliveredToday: m.bottlesDeliveredToday + bottles,
      bottlesDeliveredMonth: m.bottlesDeliveredMonth + bottles,
      emptyCollectedToday: m.emptyCollectedToday + emptyReturned,
      earningsToday: m.earningsToday + earned,
      earningsWeekly: m.earningsWeekly + earned,
      earningsMonthly: m.earningsMonthly + earned,
      cashCollectedToday:
        paymentType === 'COD'
          ? m.cashCollectedToday + earned
          : m.cashCollectedToday,
      khataAddedToday:
        paymentType === 'Khata'
          ? m.khataAddedToday + earned
          : m.khataAddedToday,
    }));
  };

  const handleQuickCounterSale = async () => {
    triggerHaptic();
    applyCompletedSale(1, 1, active19LRate, 'COD');
    if (plantId) {
      const { error } = await supabase.from('orders').insert({
        customer_user_id: null,
        plant_id: plantId,
        plant_name: profile.plantName,
        items_summary: '1 × 19L Bottle (Counter Sale)',
        total_bottles: 1,
        returnable_bottles: 1,
        empty_return: 1,
        total_amount: active19LRate,
        payment_mode: 'cod',
        status: 'delivered',
        step_index: 3,
        delivery_area: profile.primaryArea || '',
        delivery_address: profile.plantAddress || '',
      });
      if (error) {
        Alert.alert('Counter Sale Failed', error.message);
      }
    }
  };

  const handleAcceptOrder = async (id: string) => {
    triggerHaptic();
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, stage: 'accepted' } : o))
    );
    setSeenOrderIds((prev) => ({ ...prev, [id]: true }));
    const { error } = await supabase
      .from('orders')
      .update({
        status: 'accepted',
        step_index: 1,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) {
      Alert.alert('Update Failed', error.message);
    }
  };

  const handleDispatchOrder = async (id: string, riderName?: string) => {
    triggerHaptic();
    const assigned = riderName || riders.find((r) => r.active)?.name || '';
    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === id
          ? { ...ord, stage: 'dispatched', riderName: assigned || undefined }
          : ord
      )
    );
    const { error } = await supabase
      .from('orders')
      .update({
        status: 'dispatched',
        step_index: 2,
        rider_name: assigned || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) {
      Alert.alert('Dispatch Failed', error.message);
    }
  };

  const handleDeliverOrder = async (id: string, emptyReturned?: number) => {
    triggerHaptic();
    const target = orders.find((o) => o.id === id);
    if (!target) return;

    const empties =
      typeof emptyReturned === 'number' ? emptyReturned : target.bottles;
    const is19LSummary =
      !target.itemsSummary ||
      target.itemsSummary.toLowerCase().includes('19l');
    const subtotal = is19LSummary ? target.bottles * active19LRate : 0;
    const delFee =
      subtotal > 0
        ? calculateDeliveryFee(
            deliveryConfig,
            target.bottles,
            subtotal,
            target.zone,
            target.fulfillmentType ?? 'delivery'
          )
        : 0;
    const earned =
      typeof target.totalAmount === 'number' && target.totalAmount > 0
        ? target.totalAmount
        : subtotal + delFee;

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === id
          ? { ...ord, stage: 'delivered', emptyReturned: empties }
          : ord
      )
    );
    applyCompletedSale(target.bottles, empties, earned, target.paymentType);

    const { error } = await supabase
      .from('orders')
      .update({
        status: 'delivered',
        step_index: 3,
        empty_return: empties,
        total_amount: earned,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) {
      Alert.alert('Delivery Update Failed', error.message);
    }
  };

  const handleCreateManualOrder = async (input: NewManualOrderInput) => {
    if (!plantId) {
      Alert.alert('Plant Not Ready', 'Plant record is still loading.');
      return;
    }

    triggerHaptic();
    const isInstant = Boolean(input.instantCompleteShopPickup);
    const empties =
      typeof input.emptyReturned === 'number'
        ? input.emptyReturned
        : input.bottles;
    const subtotal = input.bottles * active19LRate;
    const delFee = calculateDeliveryFee(
      deliveryConfig,
      input.bottles,
      subtotal,
      input.zone,
      input.fulfillmentType
    );
    const totalAmount = subtotal + delFee;
    const itemsSummary = `${input.bottles} × 19L ${
      input.bottles > 1 ? 'Bottles' : 'Bottle'
    }`;

    const { data: inserted, error } = await supabase
      .from('orders')
      .insert({
        customer_user_id: null,
        customer_name: input.customerName,
        customer_phone: input.phone,
        plant_id: plantId,
        plant_name: profile.plantName,
        items_summary: itemsSummary,
        total_bottles: input.bottles,
        returnable_bottles: input.bottles,
        empty_return: isInstant ? empties : 0,
        total_amount: totalAmount,
        payment_mode: input.paymentType === 'COD' ? 'cod' : 'khata',
        status: isInstant ? 'delivered' : 'accepted',
        step_index: isInstant ? 3 : 1,
        delivery_area: input.zone,
        delivery_address: input.addressDetail,
      })
      .select('*')
      .single();

    if (error) {
      Alert.alert('Order Failed', error.message);
      return;
    }

    const assignedCode = inserted?.order_number
      ? String(inserted.order_number)
      : '';

    const created: OwnerOrder = {
      id: inserted?.id ? String(inserted.id) : assignedCode,
      orderNumber: assignedCode || undefined,
      customerName: input.customerName,
      phone: input.phone,
      fulfillmentType: input.fulfillmentType,
      zone: input.zone,
      addressDetail: input.addressDetail,
      itemsSummary,
      totalAmount,
      bottles: input.bottles,
      emptyReturned: isInstant ? empties : undefined,
      floorLabel: input.floorLabel,
      hasLift: input.hasLift,
      paymentType: input.paymentType,
      stage: isInstant ? 'delivered' : 'accepted',
      placedAt: '',
    };

    setOrders((prev) => [created, ...prev]);
    if (isInstant) {
      applyCompletedSale(input.bottles, empties, totalAmount, input.paymentType);
    }
  };

  const handleRecordKhataPayment = async (id: string, amount: number) => {
    triggerHaptic();
    const target = khata.find((c) => c.id === id);
    const nextBalance = target ? Math.max(0, target.balanceDue - amount) : 0;

    setKhata((prev) =>
      prev.map((c) => (c.id === id ? { ...c, balanceDue: nextBalance } : c))
    );

    if (target) {
      void checkAndNotifyKhataThreshold({ ...target, balanceDue: nextBalance });
    }

    const { error } = await supabase
      .from('khata_accounts')
      .update({
        pending_dues: nextBalance,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      Alert.alert('Khata Update Failed', error.message);
    }
  };

  const handleAddRider = async (
    name: string,
    phone: string,
    vehicle: string,
    selectedAreas?: string[]
  ): Promise<void> => {
    if (!plantId) {
      throw new Error('Plant record not loaded yet.');
    }

    const cleanName = name.trim();
    const localPhone = toDisplayMobile(phone);
    const dbPhone = toDbMobile(localPhone);
    const cleanVehicle = vehicle.trim() || 'Bike + Bottle Rack';
    const zones =
      selectedAreas && selectedAreas.length > 0
        ? selectedAreas
        : profile.serviceAreas ?? [];

    if (!cleanName) {
      throw new Error('Rider name is required.');
    }
    if (!/^03\d{9}$/.test(localPhone)) {
      throw new Error('Mobile number must be 10 digits after +92 (3XXXXXXXXX).');
    }

    triggerHaptic();

    const { data, error } = await supabase.rpc('add_plant_rider', {
      p_plant_id: plantId,
      p_rider_name: cleanName,
      p_rider_phone: dbPhone,
      p_rider_vehicle: cleanVehicle,
      p_assigned_zones: zones,
    });

    if (error) {
      throw new Error(error.message);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.link_id) {
      throw new Error('Failed to register rider.');
    }

    const riderCode = row.user_code ? String(row.user_code) : '';
    const resolvedName = row.full_name ? String(row.full_name).trim() : cleanName;
    const resolvedPhone = row.phone
      ? toDisplayMobile(String(row.phone))
      : localPhone;
    const resolvedVehicle =
      row.vehicle && !String(row.vehicle).trim().startsWith('[')
        ? String(row.vehicle).trim()
        : cleanVehicle;
    const resolvedZones =
      Array.isArray(row.assigned_zones) && row.assigned_zones.length > 0
        ? row.assigned_zones
        : zones;

    const newLinkId = String(row.link_id);
    const formattedName = riderCode
      ? `${resolvedName} (${riderCode})`
      : resolvedName;

    const nextRiders = [
      {
        id: newLinkId,
        name: formattedName,
        phone: resolvedPhone,
        vehicle: resolvedVehicle,
        assignedZones: resolvedZones,
        active: row.on_duty !== undefined ? Boolean(row.on_duty) : false,
      },
      ...riders.filter((r) => r.id !== newLinkId && r.phone !== resolvedPhone),
    ];

    setSeenRiderIds((prev) => ({ ...prev, [newLinkId]: true }));
    setRiders(nextRiders);

    await persistRidersJsonToPlant(plantId, nextRiders);
  };

  const unreadCount = notifications.filter((n) => n.unread).length;

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        (o.orderNumber ? o.orderNumber.toLowerCase().includes(q) : false) ||
        o.customerName.toLowerCase().includes(q) ||
        o.zone.toLowerCase().includes(q) ||
        o.addressDetail.toLowerCase().includes(q) ||
        (o.itemsSummary ? o.itemsSummary.toLowerCase().includes(q) : false)
    );
  }, [orders, orderSearch]);

  const tabTitleMap: Record<Exclude<OwnerScreenKey, 'home'>, string> = {
    khata: lang === 'en' ? 'Khata & Bills' : 'کھاتہ اور بل',
    stock: lang === 'en' ? 'Catalog & Rates' : 'کیٹلاگ اور ریٹس',
    riders: lang === 'en' ? 'Delivery Riders' : 'ڈیلیوری رائیڈرز',
    plant: lang === 'en' ? 'Plant & Account' : 'پلانٹ اور اکاؤنٹ',
  };

  const tabLabelMap: Record<OwnerScreenKey, string> = {
    home: lang === 'en' ? 'Home' : 'ہوم',
    khata: lang === 'en' ? 'Khata' : 'کھاتہ',
    stock: lang === 'en' ? 'Catalog' : 'کیٹلاگ',
    riders: lang === 'en' ? 'Riders' : 'رائیڈرز',
    plant: lang === 'en' ? 'Plant' : 'پلانٹ',
  };

  const openNotifications = async () => {
    triggerHaptic();
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
    setNotifModalOpen(true);
    if (ownerUserId) {
      await supabase
        .from('notifications')
        .update({ unread: false })
        .eq('user_id', ownerUserId);
    }
  };

  if (loadingDb) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: OWNER_THEME.bg,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color={OWNER_THEME.primary} />
      </SafeAreaView>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: OWNER_THEME.bg }}>
      <OwnerNotificationsModal
        visible={notifModalOpen}
        notifications={notifications}
        onClose={() => setNotifModalOpen(false)}
        onClearAll={async () => {
          setNotifications([]);
          if (ownerUserId) {
            await supabase
              .from('notifications')
              .delete()
              .eq('user_id', ownerUserId);
          }
        }}
      />

      <ScrollView
        contentContainerStyle={{
          paddingBottom: 96,
        }}
        showsVerticalScrollIndicator={false}
      >
        {screen === 'home' ? (
          <View
            style={{
              position: 'relative',
              backgroundColor: '#0284C7',
              overflow: 'hidden',
            }}
          >
            <Image
              source={HEADER_SPLASH_BG}
              resizeMode="stretch"
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                width: '100%',
                height: '100%',
                opacity: 0.65,
              }}
            />

            <LinearGradient
              colors={[
                'rgba(3, 105, 161, 0.52)',
                'rgba(2, 132, 199, 0.36)',
                'rgba(14, 165, 233, 0.22)',
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                paddingBottom: 18,
              }}
            >
              <SafeAreaView edges={['top']}>
                <View style={{ paddingHorizontal: 18, paddingTop: 10 }}>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15.5,
                        color: '#FFFFFF',
                      }}
                    >
                      {profile.plantName}
                    </Text>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                        flexShrink: 0,
                      }}
                    >
                      <OwnerPresencePill
                        isOnline={isOwnerOnline}
                        mode={presenceMode}
                        onCycleMode={() => {
                          triggerHaptic();
                          cyclePresenceMode();
                        }}
                      />

                      <TouchableOpacity
                        onPress={() => {
                          triggerHaptic();
                          setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
                        }}
                        activeOpacity={0.85}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          height: 34,
                          paddingHorizontal: 9,
                          borderRadius: 17,
                          backgroundColor: 'rgba(255,255,255,0.2)',
                          borderWidth: 1,
                          borderColor: 'rgba(255,255,255,0.35)',
                        }}
                      >
                        <Globe size={13} color="#FFFFFF" />
                        <Text
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 11,
                            color: '#FFFFFF',
                          }}
                        >
                          {lang === 'en' ? 'اردو' : 'EN'}
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={openNotifications}
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 17,
                          backgroundColor: 'rgba(255,255,255,0.2)',
                          borderWidth: 1,
                          borderColor: 'rgba(255,255,255,0.35)',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Bell size={15} color="#FFFFFF" />
                        {unreadCount > 0 ? (
                          <View
                            style={{
                              position: 'absolute',
                              top: 6,
                              right: 6,
                              width: 8,
                              height: 8,
                              borderRadius: 4,
                              backgroundColor: '#EF4444',
                            }}
                          />
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 17,
                      color: '#FFFFFF',
                      marginTop: 14,
                    }}
                  >
                    {lang === 'en'
                      ? 'Fresh RO water orders & khata'
                      : 'تازہ آر او آرڈرز اور کھاتہ'}
                  </Text>

                  <View
                    style={{
                      marginTop: 10,
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#FFFFFF',
                      borderRadius: 14,
                      paddingHorizontal: 12,
                      height: 42,
                      borderWidth: 1,
                      borderColor: '#E2E8F0',
                    }}
                  >
                    <Search size={15} color="#64748B" />
                    <TextInput
                      value={orderSearch}
                      onChangeText={setOrderSearch}
                      placeholder={
                        lang === 'en'
                          ? 'Search order ID, customer or area...'
                          : 'آرڈر، کسٹمر یا علاقہ تلاش کریں...'
                      }
                      placeholderTextColor="#94A3B8"
                      style={{
                        flex: 1,
                        fontFamily: 'Inter_500Medium',
                        fontSize: 12.5,
                        color: '#0C4A6E',
                        marginLeft: 8,
                        paddingVertical: 0,
                      }}
                    />
                    {orderSearch.length > 0 ? (
                      <TouchableOpacity
                        onPress={() => setOrderSearch('')}
                        style={{ padding: 4 }}
                      >
                        <X size={14} color="#64748B" />
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              </SafeAreaView>
            </LinearGradient>
          </View>
        ) : (
          <SafeAreaView
            edges={['top']}
            style={{
              backgroundColor: '#FFFFFF',
              borderBottomWidth: 1,
              borderBottomColor: OWNER_THEME.borderCard,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 18,
                paddingVertical: 12,
                gap: 8,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 17,
                  color: OWNER_THEME.textBody,
                }}
              >
                {tabTitleMap[screen]}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  flexShrink: 0,
                }}
              >
                <OwnerPresencePill
                  isOnline={isOwnerOnline}
                  mode={presenceMode}
                  onCycleMode={() => {
                    triggerHaptic();
                    cyclePresenceMode();
                  }}
                />

                <TouchableOpacity
                  onPress={() => {
                    triggerHaptic();
                    setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    height: 34,
                    paddingHorizontal: 9,
                    borderRadius: 17,
                    backgroundColor: OWNER_THEME.pillBlueBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderAccent,
                  }}
                >
                  <Globe size={13} color={OWNER_THEME.primaryDark} />
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11,
                      color: OWNER_THEME.primaryDark,
                    }}
                  >
                    {lang === 'en' ? 'اردو' : 'EN'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={openNotifications}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    backgroundColor: OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Bell size={15} color={OWNER_THEME.textBody} />
                  {unreadCount > 0 ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: 5,
                        right: 6,
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor: '#EF4444',
                      }}
                    />
                  ) : null}
                </TouchableOpacity>
              </View>
            </View>
          </SafeAreaView>
        )}

        <View
          style={{
            paddingHorizontal: 18,
            paddingTop: 16,
          }}
        >
          {screen === 'home' ? (
            <View style={{ gap: 16 }}>
              <OwnerAnalyticsCard
                metrics={metrics}
                rate19L={active19LRate}
                onQuickCounterSale={handleQuickCounterSale}
              />
              <OwnerOrdersScreen
                orders={filteredOrders}
                rate19L={active19LRate}
                serviceAreas={profile.serviceAreas ?? []}
                riders={riders}
                deliveryConfig={deliveryConfig}
                onAcceptOrder={handleAcceptOrder}
                onDispatchOrder={handleDispatchOrder}
                onDeliverOrder={handleDeliverOrder}
                onCreateManualOrder={handleCreateManualOrder}
              />
            </View>
          ) : null}

          {screen === 'khata' ? (
            <OwnerKhataScreen
              plantName={profile.plantName}
              rate19L={active19LRate}
              accounts={khata}
              onRecordPayment={handleRecordKhataPayment}
              onApproveKhata={handleApproveKhata}
              onSetThreshold={handleSetKhataThreshold}
            />
          ) : null}

          {screen === 'stock' ? (
            <OwnerCatalogScreen
              plantId={plantId ?? undefined}
              items={catalogItems}
              loading={loadingCatalog}
              onChangeItems={setCatalogItems}
              onPersistCatalog={handlePersistCatalog}
              serviceAreas={profile.serviceAreas ?? []}
              deliveryConfig={deliveryConfig}
              onChangeDeliveryConfig={setDeliveryConfig}
              onPersistDeliveryConfig={handlePersistDeliveryConfig}
              bottleInventory={bottleInventory}
              onChangeBottleInventory={setBottleInventory}
              onPersistInventory={handlePersistInventory}
              customerCustodyBottles={totalCustodyBottles}
            />
          ) : null}

          {screen === 'riders' ? (
            <OwnerRidersScreen
              riders={riders}
              serviceAreas={profile.serviceAreas ?? []}
              onAddRider={handleAddRider}
              onEditRider={handleEditRider}
              onRemoveRider={handleRemoveRider}
            />
          ) : null}

          {screen === 'plant' ? (
            <OwnerPlantSettingsScreen
              profile={profile}
              ownerCode={ownerCode}
              plantCode={plantCode}
              onUpdateProfile={onUpdateProfile}
              onPersistProfile={handlePersistProfile}
              onLogout={onLogout}
            />
          ) : null}
        </View>
      </ScrollView>

      <SafeAreaView
        edges={['bottom']}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: OWNER_THEME.borderCard,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            height: 60,
            alignItems: 'center',
            justifyContent: 'space-around',
          }}
        >
          {(
            [
              { id: 'home', Icon: Truck },
              { id: 'khata', Icon: BookOpen },
              { id: 'stock', Icon: Package },
              { id: 'riders', Icon: Users },
              { id: 'plant', Icon: Store },
            ] as const
          ).map(({ id, Icon }) => {
            const active = screen === id;
            const badgeCount = tabBadgeCounts[id] || 0;
            const badgeLabel = badgeCount > 99 ? '99+' : String(badgeCount);

            return (
              <TouchableOpacity
                key={id}
                onPress={() => {
                  triggerHaptic();
                  if (id === 'khata') {
                    openApprovedKhata();
                  } else {
                    setScreen(id);
                  }
                }}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: 6,
                }}
              >
                <View style={{ position: 'relative' }}>
                  <Icon
                    size={19}
                    color={active ? OWNER_THEME.primary : OWNER_THEME.textMuted}
                    strokeWidth={active ? 2.3 : 1.9}
                  />
                  {badgeCount > 0 ? (
                    <View
                      style={{
                        position: 'absolute',
                        top: -6,
                        right: -12,
                        minWidth: 16,
                        height: 16,
                        paddingHorizontal: 4,
                        borderRadius: 8,
                        backgroundColor: '#EF4444',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1.5,
                        borderColor: '#FFFFFF',
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 9,
                          lineHeight: 11,
                          color: '#FFFFFF',
                        }}
                      >
                        {badgeLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: active
                      ? 'PlusJakartaSans_700Bold'
                      : 'Inter_500Medium',
                    fontSize: 10.5,
                    color: active ? OWNER_THEME.primary : OWNER_THEME.textMuted,
                    marginTop: 3,
                  }}
                >
                  {tabLabelMap[id]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SafeAreaView>
    </View>
  );
}
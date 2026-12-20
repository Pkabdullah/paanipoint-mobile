import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  Platform,
  Alert,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Home,
  Droplets,
  BookOpenCheck,
  Tag,
  User,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';
import {
  CustomerProfile,
  persistCustomerProfileToSupabase,
} from './NewCustomerSetup';
import {
  ROPlant,
  SupplierSortMode,
  filterAndRankSuppliers,
} from '../services/supplierRanking';
import {
  AppNotification,
  ActiveOrder,
  BottomTab,
} from './customer/customerTypes';
import {
  CustomerHomeTab,
  PromoBannerItem,
} from './customer/CustomerHomeTab';
import {
  CustomerKhataTab,
  KhataLedgerEntry,
} from './customer/CustomerKhataTab';
import {
  CustomerOffersTab,
  OfferRecord,
} from './customer/CustomerOffersTab';
import { CustomerProfileTab } from './customer/CustomerProfileTab';
import { CustomerModals } from './customer/CustomerModals';

interface CustomerHomeProps {
  phone: string;
  profile: CustomerProfile;
  onUpdateProfile: (updated: CustomerProfile) => void;
  onLogout: () => void;
  onReplayIntro: () => void;
}

export interface PlantDeliveryConfig {
  mode: 'free' | 'flat' | 'custom';
  flatFee: number;
  zoneFees: Record<string, number>;
}

export interface CatalogArrayItem {
  id: string;
  price: number;
  title: string;
  packType: 'single' | 'pack';
  quantity: number;
  available: boolean;
  sizeLabel: string;
}

export interface CompletedOrderReviewItem {
  orderId: string;
  orderNumber: string;
  plantId: string;
  plantName: string;
  itemsSummary: string;
  totalAmount: number;
  completedAt: string;
  rating: number | null;
  comment: string;
}

export type CustomerROPlant = ROPlant & {
  plantCode?: string;
  ownerOnline?: boolean;
  deliveryConfig?: PlantDeliveryConfig;
};

export function formatWorkingHoursText(raw: unknown): string {
  let slots = raw;
  if (typeof slots === 'string') {
    const trimmed = slots.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('[')) {
      try {
        slots = JSON.parse(trimmed);
      } catch {
        return trimmed;
      }
    } else {
      return trimmed;
    }
  }

  if (!Array.isArray(slots) || slots.length === 0) return '';

  const formatted = slots
    .map((s: any) => {
      if (!s || typeof s !== 'object') return null;
      const day = s.day ? String(s.day).slice(0, 3) : '';
      const isOpen = s.isOpen !== false;
      const range = !isOpen
        ? 'Closed'
        : s.openTime && s.closeTime
        ? `${s.openTime}–${s.closeTime}`
        : s.label
        ? String(s.label)
        : '';
      if (!range) return null;
      return { day, range };
    })
    .filter(Boolean) as { day: string; range: string }[];

  if (formatted.length === 0) return '';

  const groups: { start: string; end: string; range: string }[] = [];
  for (const item of formatted) {
    const last = groups[groups.length - 1];
    if (last && last.range === item.range) {
      last.end = item.day;
    } else {
      groups.push({ start: item.day, end: item.day, range: item.range });
    }
  }

  return groups
    .map((g) => {
      const days =
        g.start && g.end && g.start !== g.end
          ? `${g.start}–${g.end}`
          : g.start;
      return days ? `${days}: ${g.range}` : g.range;
    })
    .join(' | ');
}

const SUPPORT_PHONE = '+923001234567';

export function normalizeCatalogArray(input: unknown): CatalogArrayItem[] {
  let rawList: any[] = [];

  if (Array.isArray(input)) {
    rawList = input;
  } else if (typeof input === 'string') {
    try {
      const parsed = JSON.parse(input);
      if (Array.isArray(parsed)) rawList = parsed;
    } catch {
      rawList = [];
    }
  }

  return rawList
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const sizeLabel = String(item.sizeLabel ?? item.size_label ?? '');
      const packType: 'single' | 'pack' =
        String(item.packType ?? item.pack_type ?? 'single').toLowerCase() ===
        'pack'
          ? 'pack'
          : 'single';
      const quantity =
        packType === 'single' ? 1 : Math.max(1, Number(item.quantity) || 1);

      return {
        id: String(item.id || `CAT-${idx + 1}`),
        price: Math.max(0, Number(item.price) || 0),
        title: String(
          item.title ||
            (packType === 'pack'
              ? `${sizeLabel} Pack of ${quantity}`
              : `${sizeLabel} Bottle`)
        ),
        packType,
        quantity,
        available: typeof item.available === 'boolean' ? item.available : true,
        sizeLabel,
      };
    });
}

function parseDeliveryConfigRow(rawCfg: any): PlantDeliveryConfig {
  let parsed = rawCfg;
  if (typeof parsed === 'string') {
    try {
      parsed = JSON.parse(parsed);
    } catch {
      parsed = null;
    }
  }
  const mode =
    parsed?.mode === 'flat' ||
    parsed?.mode === 'custom' ||
    parsed?.mode === 'free'
      ? parsed.mode
      : 'free';

  const zoneFees: Record<string, number> = {};
  if (parsed?.zoneFees && typeof parsed.zoneFees === 'object') {
    Object.entries(parsed.zoneFees).forEach(([k, v]) => {
      zoneFees[String(k)] = Math.max(0, Number(v) || 0);
    });
  }

  return {
    mode,
    flatFee: Math.max(0, Number(parsed?.flatFee) || 0),
    zoneFees,
  };
}

export function getAppliedDeliveryFee(
  config: PlantDeliveryConfig | undefined,
  customerArea: string | undefined
): { fee: number; label: string } {
  if (!config || config.mode === 'free') {
    return { fee: 0, label: 'Free Delivery' };
  }

  if (config.mode === 'flat') {
    const fee = Math.max(0, Number(config.flatFee) || 0);
    return {
      fee,
      label: fee === 0 ? 'Free Delivery (Flat Rs. 0)' : `Flat Delivery (Rs. ${fee})`,
    };
  }

  const cleanArea = String(customerArea || '').trim().toLowerCase();
  const matchedEntry = Object.entries(config.zoneFees || {}).find(
    ([areaKey]) => areaKey.trim().toLowerCase() === cleanArea
  );
  const fee = matchedEntry
    ? Math.max(0, Number(matchedEntry[1]) || 0)
    : Math.max(0, Number(config.flatFee) || 0);
  const areaName = matchedEntry ? matchedEntry[0] : customerArea || '';

  return {
    fee,
    label:
      fee === 0
        ? `Free Delivery (${areaName})`
        : `Area Delivery (${areaName}: Rs. ${fee})`,
  };
}

function mapStatusToStepIndex(
  status?: string | null,
  stepIndex?: number | null
): number {
  if (typeof stepIndex === 'number' && stepIndex >= 0 && stepIndex <= 3) {
    return stepIndex;
  }
  switch (String(status || '').toLowerCase()) {
    case 'accepted':
      return 1;
    case 'dispatched':
    case 'out_for_delivery':
      return 2;
    case 'delivered':
      return 3;
    default:
      return 0;
  }
}

function mapCatalogFromPlantJson(
  rawCatalog: unknown,
  plantId: string
): ROPlant['catalog'] {
  const normalized = normalizeCatalogArray(rawCatalog).filter(
    (item) => item.available
  );
  if (normalized.length === 0) return [];

  return normalized.map((item, index) => {
    const numericLiters =
      parseFloat(item.sizeLabel.replace(/[^0-9.]/g, '')) || 0;
    const isReturnable =
      item.sizeLabel === '19L' && item.packType !== 'pack';

    return {
      sku: String(item.id || `cat-${plantId}-${index}`),
      sizeLabel: item.title,
      liters: numericLiters,
      price: item.price,
      returnable: isReturnable,
      description:
        item.packType === 'pack'
          ? `${item.sizeLabel} pack (${item.quantity} bottles)`
          : `${item.sizeLabel} purified RO water bottle`,
    };
  });
}

function mapPlantRowToROPlant(row: any): CustomerROPlant {
  const plantId = String(row.id);
  const catalog = mapCatalogFromPlantJson(row.catalog, plantId);
  const single19L = catalog.find(
    (c: any) =>
      String(c.sizeLabel).toLowerCase().includes('19l') &&
      !String(c.sizeLabel).toLowerCase().includes('pack')
  );
  const unitPrice = Number(row.price_per_bottle) || single19L?.price || 0;
  const deliveryConfig = parseDeliveryConfigRow(row.delivery_config);

  const ownerOnline =
    typeof row.owner_online === 'boolean' ? row.owner_online : false;
  const scheduleOpen =
    typeof row.is_open === 'boolean' ? row.is_open : false;

  return {
    id: plantId,
    plantCode: row.plant_code ? String(row.plant_code) : undefined,
    ownerOnline,
    name: row.name ? String(row.name) : '',
    urduName: row.urdu_name
      ? String(row.urdu_name)
      : row.name
      ? String(row.name)
      : '',
    area: row.area ? String(row.area) : '',
    distanceKm: Number(row.distance_km) || 0,
    pricePerBottle: unitPrice,
    tds: Number(row.tds_level ?? row.tds_ppm) || 0,
    rating: Number(row.rating) || 0,
    reviewCount: Number(row.review_count) || 0,
    isOpen: ownerOnline && scheduleOpen,
    workingHours: formatWorkingHoursText(row.working_hours ?? row.open_hours),
    etaMinutes: String(row.eta_minutes || ''),
    riderId: row.rider_id ? String(row.rider_id) : '',
    riderName: row.rider_name ? String(row.rider_name) : '',
    riderPhone: row.rider_phone ? String(row.rider_phone) : '',
    riderVehicle: row.rider_vehicle ? String(row.rider_vehicle) : '',
    catalog,
    deliveryConfig,
  };
}

function mapOrderRowToActiveOrder(row: any): ActiveOrder {
  return {
    id: String(row.order_number || row.id),
    plantId: String(row.plant_id || ''),
    plantName: String(row.plant_name || ''),
    riderId: row.rider_id ? String(row.rider_id) : '',
    riderName: row.rider_name ? String(row.rider_name) : '',
    riderPhone: row.rider_phone ? String(row.rider_phone) : '',
    riderVehicle: row.rider_vehicle ? String(row.rider_vehicle) : '',
    eta: row.eta ? String(row.eta) : '',
    itemsSummary: String(row.items_summary || ''),
    totalBottles: Number(row.total_bottles) || 0,
    emptyReturn: Number(row.empty_return) || 0,
    totalAmount: Number(row.total_amount) || 0,
    paymentMode: row.payment_mode === 'cod' ? 'cod' : 'khata',
    stepIndex: mapStatusToStepIndex(row.status, row.step_index),
  };
}

function renderTabBadge(count: number) {
  if (count <= 0) return null;
  return (
    <View
      style={{
        position: 'absolute',
        top: -5,
        right: -9,
        minWidth: 16,
        height: 16,
        paddingHorizontal: 4,
        borderRadius: 999,
        backgroundColor: '#EF4444',
        borderWidth: 1.5,
        borderColor: '#FFFFFF',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 9,
          lineHeight: 11,
          color: '#FFFFFF',
        }}
      >
        {count > 99 ? '99+' : count}
      </Text>
    </View>
  );
}

export function CustomerHome({
  phone,
  profile,
  onUpdateProfile,
  onLogout,
}: CustomerHomeProps) {
  const [appUserId, setAppUserId] = useState<string | null>(null);
  const [customerCode, setCustomerCode] = useState<string>('');
  const [loadingDb, setLoadingDb] = useState(true);

  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [tabBadges, setTabBadges] = useState<
    Partial<Record<BottomTab, number>>
  >({});

  const activeTabRef = useRef<BottomTab>(activeTab);
  const hasLoadedOnceRef = useRef(false);
  const plantsCountRef = useRef(0);
  const offersCountRef = useRef(0);
  const khataCountRef = useRef(0);

  const [plants, setPlants] = useState<CustomerROPlant[]>([]);
  const [selectedPlant, setSelectedPlant] = useState<CustomerROPlant | null>(
    null
  );
  const [viewingSupplier, setViewingSupplier] =
    useState<CustomerROPlant | null>(null);

  const [offers, setOffers] = useState<OfferRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifModalVisible, setNotifModalVisible] = useState(false);
  const unreadCount = notifications.filter((n) => n.unread).length;

  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SupplierSortMode>('recommended');
  const [showSortBar, setShowSortBar] = useState(false);

  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);

  const [complaintModalVisible, setComplaintModalVisible] = useState(false);
  const [complaintType, setComplaintType] = useState('Late Delivery');
  const [complaintText, setComplaintText] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  const [quickQty, setQuickQty] = useState<number>(1);
  const [orderModalVisible, setOrderModalVisible] = useState(false);
  const [orderEmptyQty, setOrderEmptyQty] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<'cod' | 'khata'>('cod');
  const [placingOrder, setPlacingOrder] = useState(false);

  const [activeOrderRowId, setActiveOrderRowId] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [trackModalVisible, setTrackModalVisible] = useState(false);

  const [completedOrders, setCompletedOrders] = useState<
    CompletedOrderReviewItem[]
  >([]);
  const [submittingReviewOrderId, setSubmittingReviewOrderId] = useState<
    string | null
  >(null);

  const [khataHistory, setKhataHistory] = useState<KhataLedgerEntry[]>([]);
  const [totalFullMonth, setTotalFullMonth] = useState(0);
  const [emptiesHeld, setEmptiesHeld] = useState(0);
  const [pendingDues, setPendingDues] = useState(0);
  const [khataStatus, setKhataStatus] = useState<'none' | 'pending' | 'active'>(
    'none'
  );
  const [khataSupplier, setKhataSupplier] = useState<CustomerROPlant | null>(
    null
  );
  const [billModalVisible, setBillModalVisible] = useState(false);

  const isUrdu = lang === 'ur';

  const [editProfileVisible, setEditProfileVisible] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftArea, setDraftArea] = useState(profile.area);
  const [draftAddress, setDraftAddress] = useState(profile.address);
  const [draftPlaceType, setDraftPlaceType] = useState(profile.placeType);
  const [savingProfile, setSavingProfile] = useState(false);

  const triggerHaptic = useCallback(() => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  const incrementTabBadge = useCallback((tab: BottomTab, delta = 1) => {
    if (delta <= 0 || activeTabRef.current === tab) return;
    setTabBadges((prev) => ({
      ...prev,
      [tab]: (prev[tab] || 0) + delta,
    }));
  }, []);

  const handleSelectTab = useCallback(
    (tab: BottomTab) => {
      triggerHaptic();
      setViewingSupplier(null);
      setActiveTab(tab);
      setTabBadges((prev) => (prev[tab] ? { ...prev, [tab]: 0 } : prev));
    },
    [triggerHaptic]
  );

  useEffect(() => {
    activeTabRef.current = activeTab;
    setTabBadges((prev) =>
      prev[activeTab] ? { ...prev, [activeTab]: 0 } : prev
    );
  }, [activeTab]);

  const resolveOrCreateAppUser = useCallback(async (): Promise<{
    id: string | null;
    code: string;
  }> => {
    if (appUserId && customerCode) {
      return { id: appUserId, code: customerCode };
    }

    const { data: sessionRes } = await supabase.auth.getSession();
    const authUser = sessionRes?.session?.user;
    if (!authUser) return { id: null, code: '' };

    const { data: existingUser } = await supabase
      .from('users')
      .select('id, user_code')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();

    if (existingUser?.id) {
      const id = String(existingUser.id);
      const code = existingUser.user_code ? String(existingUser.user_code) : '';
      setAppUserId(id);
      if (code) setCustomerCode(code);
      return { id, code };
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const { data: createdUser } = await supabase
      .from('users')
      .insert({
        auth_user_id: authUser.id,
        phone: cleanPhone || null,
        full_name: profile.name.trim() || null,
        role: 'customer',
        status: 'active',
      })
      .select('id, user_code')
      .maybeSingle();

    if (createdUser?.id) {
      const id = String(createdUser.id);
      const code = createdUser.user_code ? String(createdUser.user_code) : '';
      setAppUserId(id);
      if (code) setCustomerCode(code);
      return { id, code };
    }

    return { id: null, code: '' };
  }, [appUserId, customerCode, phone, profile.name]);

  const fetchSinglePlantFromDb = useCallback(
    async (targetPlantId: string): Promise<CustomerROPlant | null> => {
      const { data: plantRow } = await supabase
        .from('plants')
        .select('*')
        .eq('id', targetPlantId)
        .maybeSingle();

      if (!plantRow) return null;
      return mapPlantRowToROPlant(plantRow);
    },
    []
  );

  const loadAllCustomerDataFromDb = useCallback(async () => {
    if (!hasLoadedOnceRef.current) {
      setLoadingDb(true);
    }
    try {
      const { id: resolvedUserId, code: resolvedCode } =
        await resolveOrCreateAppUser();
      if (resolvedCode) {
        setCustomerCode(resolvedCode);
      }

      const [plantsRes, offersRes] = await Promise.all([
        supabase
          .from('plants')
          .select('*')
          .order('created_at', { ascending: true }),
        supabase
          .from('offers')
          .select('*')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
      ]);

      const mappedPlants: CustomerROPlant[] = (plantsRes.data || []).map((row) =>
        mapPlantRowToROPlant(row)
      );
      if (
        hasLoadedOnceRef.current &&
        mappedPlants.length > plantsCountRef.current
      ) {
        incrementTabBadge('home', mappedPlants.length - plantsCountRef.current);
      }
      plantsCountRef.current = mappedPlants.length;
      setPlants(mappedPlants);
      setSelectedPlant((prev) =>
        prev
          ? mappedPlants.find((p) => p.id === prev.id) ?? mappedPlants[0] ?? null
          : mappedPlants[0] ?? null
      );

      const mappedOffers: OfferRecord[] = (offersRes.data || []).map((row) => ({
        id: String(row.id),
        title: String(row.title || ''),
        urduTitle: row.urdu_title ? String(row.urdu_title) : undefined,
        subtitle: row.subtitle ? String(row.subtitle) : undefined,
        urduSubtitle: row.urdu_subtitle ? String(row.urdu_subtitle) : undefined,
        badgeText: row.badge_text ? String(row.badge_text) : undefined,
        promoDiscountPerBottle: Number(row.promo_discount_per_bottle) || 0,
        presetBottles: Number(row.min_bottles) || undefined,
      }));
      if (
        hasLoadedOnceRef.current &&
        mappedOffers.length > offersCountRef.current
      ) {
        incrementTabBadge('offers', mappedOffers.length - offersCountRef.current);
      }
      offersCountRef.current = mappedOffers.length;
      setOffers(mappedOffers);

      if (!resolvedUserId) {
        setCompletedOrders([]);
        hasLoadedOnceRef.current = true;
        setLoadingDb(false);
        return;
      }

      const [
        ordersRes,
        deliveredRes,
        reviewsRes,
        khataAccRes,
        khataEntriesRes,
        notifsRes,
      ] = await Promise.all([
        supabase
          .from('orders')
          .select('*')
          .eq('customer_user_id', resolvedUserId)
          .neq('status', 'delivered')
          .neq('status', 'cancelled')
          .order('created_at', { ascending: false })
          .limit(1),
        supabase
          .from('orders')
          .select(
            'id, order_number, plant_id, plant_name, items_summary, total_amount, created_at'
          )
          .eq('customer_user_id', resolvedUserId)
          .eq('status', 'delivered')
          .order('created_at', { ascending: false }),
        supabase
          .from('plant_reviews')
          .select('order_id, rating, comment')
          .eq('customer_user_id', resolvedUserId),
        supabase
          .from('khata_accounts')
          .select('*')
          .eq('customer_user_id', resolvedUserId)
          .order('updated_at', { ascending: false })
          .limit(1),
        supabase
          .from('khata_entries')
          .select('*')
          .eq('customer_user_id', resolvedUserId)
          .eq('payment_mode', 'khata')
          .order('created_at', { ascending: false }),
        supabase
          .from('notifications')
          .select('*')
          .eq('user_id', resolvedUserId)
          .order('created_at', { ascending: false }),
      ]);

      const reviewByOrderId = new Map<
        string,
        { rating: number; comment: string }
      >();
      (reviewsRes.data || []).forEach((r: any) => {
        reviewByOrderId.set(String(r.order_id), {
          rating: Number(r.rating) || 0,
          comment: String(r.comment || ''),
        });
      });

      setCompletedOrders(
        (deliveredRes.data || []).map((row: any) => {
          const id = String(row.id);
          const existing = reviewByOrderId.get(id);
          return {
            orderId: id,
            orderNumber: String(row.order_number || id),
            plantId: String(row.plant_id || ''),
            plantName: String(row.plant_name || ''),
            itemsSummary: String(row.items_summary || ''),
            totalAmount: Number(row.total_amount) || 0,
            completedAt: row.created_at
              ? new Date(row.created_at).toLocaleDateString()
              : '',
            rating: existing ? existing.rating : null,
            comment: existing ? existing.comment : '',
          };
        })
      );

      const currentOrder = ordersRes.data?.[0] ?? null;
      if (currentOrder) {
        setActiveOrderRowId(String(currentOrder.id));
        setActiveOrder(mapOrderRowToActiveOrder(currentOrder));
      } else {
        setActiveOrderRowId(null);
        setActiveOrder(null);
      }

      const latestKhataAcc = khataAccRes.data?.[0] ?? null;
      if (latestKhataAcc) {
        const acc = latestKhataAcc;
        const nextStatus: 'none' | 'pending' | 'active' =
          acc.status === 'active' || acc.status === 'pending'
            ? acc.status
            : 'none';
        setKhataStatus(nextStatus);
        setPaymentMode(nextStatus === 'active' ? 'khata' : 'cod');
        setPendingDues(Number(acc.pending_dues) || 0);
        setTotalFullMonth(Number(acc.total_full_month) || 0);
        setEmptiesHeld(Number(acc.empties_held) || 0);
        if (acc.plant_id) {
          const matchedPlant =
            mappedPlants.find((p) => p.id === String(acc.plant_id)) ?? null;
          setKhataSupplier(matchedPlant);
        } else {
          setKhataSupplier(null);
        }
      } else {
        setKhataStatus('none');
        setPaymentMode('cod');
        setPendingDues(0);
        setTotalFullMonth(0);
        setEmptiesHeld(0);
        setKhataSupplier(null);
      }

      const mappedEntries: KhataLedgerEntry[] = (
        khataEntriesRes.data || []
      ).map((row) => ({
        id: String(row.id),
        orderNumber: String(row.order_number || ''),
        date: row.created_at
          ? new Date(row.created_at).toLocaleDateString()
          : '',
        itemsSummary: String(row.items_summary || ''),
        emptyReturned: Number(row.empty_returned) || 0,
        amount: Number(row.amount) || 0,
        paymentMode: row.payment_mode === 'cod' ? 'cod' : 'khata',
        note: String(row.note || ''),
      }));
      if (
        hasLoadedOnceRef.current &&
        mappedEntries.length > khataCountRef.current
      ) {
        incrementTabBadge('khata', mappedEntries.length - khataCountRef.current);
      }
      khataCountRef.current = mappedEntries.length;
      setKhataHistory(mappedEntries);

      const mappedNotifs: AppNotification[] = (notifsRes.data || []).map(
        (row) => ({
          id: String(row.id),
          title: String(row.title || ''),
          urduTitle: String(row.title || ''),
          body: String(row.body || ''),
          urduBody: String(row.body || ''),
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
      hasLoadedOnceRef.current = true;
    } catch (err) {
      console.error('Failed to load customer data from Supabase:', err);
    } finally {
      setLoadingDb(false);
    }
  }, [incrementTabBadge, resolveOrCreateAppUser]);

  const handleSubmitOrderReview = useCallback(
    async (
      orderId: string,
      plantId: string,
      rating: number,
      comment: string
    ) => {
      const { id: resolvedUserId } = await resolveOrCreateAppUser();
      if (!resolvedUserId || !plantId || rating < 1 || rating > 5) return;

      setSubmittingReviewOrderId(orderId);
      try {
        const cleanComment = comment.trim();
        const { error } = await supabase.from('plant_reviews').upsert(
          {
            order_id: orderId,
            plant_id: plantId,
            customer_user_id: resolvedUserId,
            rating,
            comment: cleanComment,
          },
          { onConflict: 'order_id,customer_user_id' }
        );
        if (error) throw error;

        setCompletedOrders((prev) =>
          prev.map((o) =>
            o.orderId === orderId ? { ...o, rating, comment: cleanComment } : o
          )
        );
        Alert.alert(
          isUrdu ? 'ریویو محفوظ ہو گیا' : 'Review Saved',
          isUrdu
            ? 'آپ کا ریویو مالک کو بھیج دیا گیا ہے۔'
            : 'Your rating was saved for this owner.'
        );
      } catch (err: any) {
        Alert.alert('Review Error', err?.message || 'Could not save review.');
      } finally {
        setSubmittingReviewOrderId(null);
      }
    },
    [isUrdu, resolveOrCreateAppUser]
  );

  useEffect(() => {
    loadAllCustomerDataFromDb();
  }, [loadAllCustomerDataFromDb]);

  // Realtime subscription for plant online/offline status, hours, catalog, and config
  useEffect(() => {
    const plantsChannel = supabase
      .channel('customer-plants-live')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'plants',
        },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const deletedId = String((payload.old as any)?.id || '');
            if (!deletedId) return;
            setPlants((prev) => prev.filter((p) => p.id !== deletedId));
            setSelectedPlant((prev) => (prev?.id === deletedId ? null : prev));
            setViewingSupplier((prev) =>
              prev?.id === deletedId ? null : prev
            );
            setKhataSupplier((prev) => (prev?.id === deletedId ? null : prev));
            return;
          }

          const row = payload.new as any;
          if (!row?.id) return;
          const mapped = mapPlantRowToROPlant(row);

          setPlants((prev) => {
            const exists = prev.some((p) => p.id === mapped.id);
            const next = exists
              ? prev.map((p) => (p.id === mapped.id ? mapped : p))
              : [...prev, mapped];
            plantsCountRef.current = next.length;
            return next;
          });
          setSelectedPlant((prev) =>
            prev && prev.id === mapped.id ? mapped : prev
          );
          setViewingSupplier((prev) =>
            prev && prev.id === mapped.id ? mapped : prev
          );
          setKhataSupplier((prev) =>
            prev && prev.id === mapped.id ? mapped : prev
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(plantsChannel);
    };
  }, []);

  useEffect(() => {
    if (!appUserId) return;

    const channel = supabase
      .channel(`customer-live-${appUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'orders',
          filter: `customer_user_id=eq.${appUserId}`,
        },
        (payload) => {
          const updatedRow = payload.new as any;
          if (!updatedRow) return;
          if (
            updatedRow.status === 'delivered' ||
            updatedRow.status === 'cancelled'
          ) {
            setActiveOrder(null);
            setActiveOrderRowId(null);
            setTrackModalVisible(false);
            incrementTabBadge('home', 1);
            loadAllCustomerDataFromDb();
          } else {
            setActiveOrderRowId(String(updatedRow.id));
            setActiveOrder(mapOrderRowToActiveOrder(updatedRow));
            incrementTabBadge('home', 1);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'khata_entries',
          filter: `customer_user_id=eq.${appUserId}`,
        },
        () => {
          incrementTabBadge('khata', 1);
          loadAllCustomerDataFromDb();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'khata_accounts',
          filter: `customer_user_id=eq.${appUserId}`,
        },
        () => {
          incrementTabBadge('khata', 1);
          loadAllCustomerDataFromDb();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'offers',
        },
        () => {
          incrementTabBadge('offers', 1);
          loadAllCustomerDataFromDb();
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${appUserId}`,
        },
        () => {
          incrementTabBadge('profile', 1);
          loadAllCustomerDataFromDb();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [appUserId, incrementTabBadge, loadAllCustomerDataFromDb]);

  const openEditProfileModal = () => {
    triggerHaptic();
    setDraftName(profile.name);
    setDraftArea(profile.area);
    setDraftAddress(profile.address);
    setDraftPlaceType(profile.placeType);
    setEditProfileVisible(true);
  };

  const handleSaveProfile = async () => {
    if (savingProfile) return;

    const cleanName = draftName.trim();
    const cleanArea = draftArea.trim();
    const cleanAddress = draftAddress.trim();

    if (!cleanName || !cleanArea || !cleanAddress) {
      Alert.alert(
        isUrdu ? 'معلومات مکمل کریں' : 'Missing Details',
        isUrdu
          ? 'براہ کرم نام، علاقہ اور پتہ درج کریں۔'
          : 'Please enter your name, area, and delivery address.'
      );
      return;
    }

    const updatedProfile: CustomerProfile = {
      ...profile,
      name: cleanName,
      area: cleanArea,
      address: cleanAddress,
      placeType: draftPlaceType,
    };

    try {
      setSavingProfile(true);
      const res = await persistCustomerProfileToSupabase(updatedProfile, phone);
      if (!res.ok) {
        Alert.alert(
          isUrdu ? 'محفوظ نہیں ہو سکا' : 'Save Failed',
          res.error || 'Could not update profile in Supabase.'
        );
        return;
      }

      triggerHaptic();
      onUpdateProfile(updatedProfile);
      setEditProfileVisible(false);
    } catch (err: any) {
      Alert.alert(
        isUrdu ? 'محفوظ نہیں ہو سکا' : 'Save Failed',
        err?.message || 'Unexpected error saving profile.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCallSupport = () => {
    triggerHaptic();
    const url = `tel:${SUPPORT_PHONE}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) Linking.openURL(url);
        else Alert.alert('Customer Support', `Call support at ${SUPPORT_PHONE}`);
      })
      .catch(() =>
        Alert.alert('Customer Support', `Call support at ${SUPPORT_PHONE}`)
      );
  };

  const rankedSuppliers = useMemo(
    () =>
      filterAndRankSuppliers(plants, searchQuery, sortMode, profile.area),
    [plants, searchQuery, sortMode, profile.area]
  );

  const effectiveUnitPrice = Math.max(
    0,
    (selectedPlant?.pricePerBottle ?? 0) - appliedDiscount
  );

  const appliedDelivery = useMemo(
    () => getAppliedDeliveryFee(selectedPlant?.deliveryConfig, profile.area),
    [selectedPlant, profile.area]
  );

  const openQuickRefillModal = (presetQty?: number) => {
    if (!selectedPlant) {
      Alert.alert(
        isUrdu ? 'سپلائر دستیاب نہیں ہے' : 'No Supplier Available',
        isUrdu
          ? 'اس وقت کوئی آر او پلانٹ دستیاب نہیں ہے۔'
          : 'No RO supplier is available right now.'
      );
      return;
    }
    if (!selectedPlant.isOpen) {
      Alert.alert(
        isUrdu ? 'سپلائر آف لائن ہے' : 'Supplier Offline',
        isUrdu
          ? `${selectedPlant.urduName || selectedPlant.name} اس وقت آف لائن ہے${
              selectedPlant.workingHours ? ` (${selectedPlant.workingHours})` : ''
            }۔`
          : `${selectedPlant.name} is currently offline${
              selectedPlant.workingHours ? ` (${selectedPlant.workingHours})` : ''
            }.`
      );
      return;
    }
    triggerHaptic();
    const qty = presetQty ?? quickQty;
    setQuickQty(qty);
    setOrderEmptyQty(qty);
    if (khataStatus !== 'active' || khataSupplier?.id !== selectedPlant.id) {
      setPaymentMode('cod');
    }
    setOrderModalVisible(true);
  };

  const createNewOrder = async (params: {
    plant: CustomerROPlant;
    itemsSummary: string;
    totalBottles: number;
    returnableBottles: number;
    emptyReturn: number;
    totalAmount: number;
    paymentMode: 'cod' | 'khata';
  }): Promise<boolean> => {
    if (placingOrder) return false;

    if (!params.plant.isOpen) {
      Alert.alert(
        isUrdu ? 'سپلائر آف لائن ہے' : 'Supplier Offline',
        isUrdu
          ? 'آف لائن پلانٹ پر آرڈر نہیں دیا جا سکتا۔'
          : 'Cannot place an order while the plant is offline.'
      );
      return false;
    }

    if (
      params.paymentMode === 'khata' &&
      (khataStatus !== 'active' || khataSupplier?.id !== params.plant.id)
    ) {
      Alert.alert(
        isUrdu ? 'کھاتہ فعال نہیں ہے' : 'Khata Not Verified',
        isUrdu
          ? 'کھاتہ آرڈر کے لیے پہلے اس پلانٹ کے مالک سے کھاتہ منظور کروائیں۔'
          : 'Your Khata account must be verified/active with this plant owner before placing a Khata order.'
      );
      return false;
    }

    const { id: resolvedUserId } = await resolveOrCreateAppUser();
    if (!resolvedUserId) {
      Alert.alert(
        isUrdu ? 'اکاؤنٹ لوڈ نہیں ہوا' : 'Account Not Ready',
        isUrdu
          ? 'براہ کرم دوبارہ لاگ ان کریں۔'
          : 'Please log in again so your customer account is linked.'
      );
      return false;
    }

    try {
      setPlacingOrder(true);
      const isKhataOrder = params.paymentMode === 'khata';

      const { data: insertedOrder, error: orderErr } = await supabase
        .from('orders')
        .insert({
          customer_user_id: resolvedUserId,
          customer_name: profile.name,
          customer_phone: phone,
          plant_id: params.plant.id,
          plant_name: params.plant.name,
          rider_id: params.plant.riderId || null,
          rider_name: params.plant.riderName || null,
          rider_phone: params.plant.riderPhone || null,
          rider_vehicle: params.plant.riderVehicle || null,
          eta: params.plant.etaMinutes || null,
          items_summary: params.itemsSummary,
          total_bottles: params.totalBottles,
          returnable_bottles: params.returnableBottles,
          empty_return: params.emptyReturn,
          total_amount: params.totalAmount,
          payment_mode: params.paymentMode,
          status: 'pending',
          step_index: 0,
          delivery_area: profile.area,
          delivery_address: profile.address,
        })
        .select('*')
        .single();

      if (orderErr) throw orderErr;

      const assignedOrderNumber = String(
        insertedOrder?.order_number || insertedOrder?.id || ''
      );

      if (isKhataOrder) {
        const nextTotalFull = totalFullMonth + params.totalBottles;
        const nextEmptiesHeld = Math.max(
          0,
          emptiesHeld + params.returnableBottles - params.emptyReturn
        );
        const nextPendingDues = pendingDues + params.totalAmount;

        await supabase.from('khata_entries').insert({
          customer_user_id: resolvedUserId,
          order_number: assignedOrderNumber,
          items_summary: params.itemsSummary,
          empty_returned: params.emptyReturn,
          amount: params.totalAmount,
          payment_mode: 'khata',
          note: params.plant.name,
        });

        await supabase.from('khata_accounts').upsert(
          {
            customer_user_id: resolvedUserId,
            plant_id: params.plant.id,
            plant_name: params.plant.name,
            status: 'active',
            pending_dues: nextPendingDues,
            total_full_month: nextTotalFull,
            empties_held: nextEmptiesHeld,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'customer_user_id,plant_id' }
        );

        setTotalFullMonth(nextTotalFull);
        setEmptiesHeld(nextEmptiesHeld);
        setPendingDues(nextPendingDues);
        setKhataSupplier(params.plant);
        setKhataHistory((prev) => [
          {
            id: String(insertedOrder.id),
            orderNumber: assignedOrderNumber,
            date: isUrdu ? 'ابھی' : 'Just now',
            itemsSummary: params.itemsSummary,
            emptyReturned: params.emptyReturn,
            amount: params.totalAmount,
            paymentMode: 'khata',
            note: params.plant.name,
          },
          ...prev,
        ]);
        incrementTabBadge('khata', 1);
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        ).catch(() => {});
      }

      setActiveOrderRowId(String(insertedOrder.id));
      setActiveOrder(mapOrderRowToActiveOrder(insertedOrder));

      return true;
    } catch (err: any) {
      Alert.alert(
        isUrdu ? 'آرڈر ناکام رہا' : 'Order Failed',
        err?.message || 'Could not place order.'
      );
      return false;
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleConfirmQuickOrder = async () => {
    if (!selectedPlant) return;
    const subtotal = quickQty * effectiveUnitPrice;
    const totalAmount = subtotal + appliedDelivery.fee;
    const ok = await createNewOrder({
      plant: selectedPlant,
      itemsSummary: `${quickQty} × 19L ${quickQty > 1 ? 'Bottles' : 'Bottle'}`,
      totalBottles: quickQty,
      returnableBottles: quickQty,
      emptyReturn: orderEmptyQty,
      totalAmount,
      paymentMode,
    });
    if (ok) {
      setOrderModalVisible(false);
      setTrackModalVisible(true);
    }
  };

  const handleCallRider = (riderPhone: string) => {
    if (!riderPhone) return;
    const url = `tel:${riderPhone}`;
    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) Linking.openURL(url);
        else Alert.alert('Rider Contact', `Call Rider at ${riderPhone}`);
      })
      .catch(() => Alert.alert('Rider Contact', `Call Rider at ${riderPhone}`));
  };

  const handleClaimBanner = (banner: PromoBannerItem) => {
    triggerHaptic();
    if (banner.promoDiscountPerBottle) {
      setAppliedDiscount(banner.promoDiscountPerBottle);
    }
    openQuickRefillModal(banner.presetBottles ?? banner.presetJars ?? quickQty);
  };

  const handleKhataStatusChange = async (
    nextStatus: 'none' | 'pending' | 'active',
    explicitPlant?: CustomerROPlant | null
  ) => {
    const targetPlant =
      explicitPlant ??
      viewingSupplier ??
      khataSupplier ??
      selectedPlant ??
      plants[0] ??
      null;

    if (targetPlant) {
      setKhataSupplier(targetPlant);
      setSelectedPlant(targetPlant);
    }
    setKhataStatus(nextStatus);
    if (nextStatus !== 'active') {
      setPaymentMode('cod');
    }

    const { id: resolvedUserId } = await resolveOrCreateAppUser();
    if (!resolvedUserId || !targetPlant?.id) {
      Alert.alert(
        isUrdu ? 'محفوظ نہیں ہو سکا' : 'Could Not Send Khata Request',
        isUrdu
          ? 'براہ کرم لاگ ان یا پلانٹ کی تفصیل چیک کریں۔'
          : 'Please check your account sign-in or plant details and try again.'
      );
      return;
    }

    const { error } = await supabase.from('khata_accounts').upsert(
      {
        customer_user_id: resolvedUserId,
        plant_id: targetPlant.id,
        plant_name: targetPlant.name,
        status: nextStatus,
        pending_dues: nextStatus === 'none' ? 0 : pendingDues,
        total_full_month: nextStatus === 'none' ? 0 : totalFullMonth,
        empties_held: nextStatus === 'none' ? 0 : emptiesHeld,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'customer_user_id,plant_id' }
    );

    if (error) {
      Alert.alert('Khata Request Error', error.message);
      return;
    }

    incrementTabBadge('khata', 1);

    if (nextStatus === 'pending') {
      Alert.alert(
        isUrdu ? 'کھاتہ درخواست بھیج دی گئی' : 'Khata Request Sent',
        isUrdu
          ? `${targetPlant.name} کے مالک کو درخواست بھیج دی گئی ہے۔`
          : `Request sent to ${targetPlant.name}. You can still order via Cash on Delivery while awaiting approval.`
      );
    }
  };

  const handleCompleteOrSettleKhata = async () => {
    const { id: resolvedUserId } = await resolveOrCreateAppUser();
    const targetPlant = khataSupplier ?? selectedPlant ?? plants[0] ?? null;
    if (!resolvedUserId) return;

    setPendingDues(0);
    setKhataStatus('none');
    setPaymentMode('cod');
    setBillModalVisible(false);

    const { error } = await supabase.from('khata_accounts').upsert(
      {
        customer_user_id: resolvedUserId,
        plant_id: targetPlant?.id ?? null,
        plant_name: targetPlant?.name ?? null,
        status: 'none',
        pending_dues: 0,
        total_full_month: totalFullMonth,
        empties_held: emptiesHeld,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'customer_user_id,plant_id' }
    );

    if (error) {
      Alert.alert('Khata Update Error', error.message);
    }
  };

  if (loadingDb) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: '#F8FAFC',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator size="large" color="#0284C7" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }} edges={['top']}>
      {activeTab === 'home' ? (
        <CustomerHomeTab
          profile={profile}
          customerId={customerCode}
          isUrdu={isUrdu}
          unreadCount={unreadCount}
          searchQuery={searchQuery}
          sortMode={sortMode}
          showSortBar={showSortBar}
          selectedPlant={selectedPlant}
          viewingSupplier={viewingSupplier}
          rankedSuppliers={rankedSuppliers}
          activeOrder={activeOrder}
          emptiesHeld={emptiesHeld}
          totalFullMonth={totalFullMonth}
          pendingDues={pendingDues}
          quickQty={quickQty}
          appliedDiscount={appliedDiscount}
          khataStatus={khataStatus}
          khataSupplier={khataSupplier}
          onRequestKhataForPlant={(plant) => {
            triggerHaptic();
            void handleKhataStatusChange('pending', plant);
          }}
          onToggleLang={() => {
            triggerHaptic();
            setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
          }}
          onOpenNotifications={() => {
            triggerHaptic();
            setNotifModalVisible(true);
          }}
          onSelectTab={handleSelectTab}
          onChangeSearch={setSearchQuery}
          onToggleSortBar={() => {
            triggerHaptic();
            setShowSortBar((prev) => !prev);
          }}
          onChangeSortMode={(mode) => {
            triggerHaptic();
            setSortMode(mode);
          }}
          onClaimBanner={handleClaimBanner}
          onCallRider={handleCallRider}
          onOpenTrackModal={() => setTrackModalVisible(true)}
          onSelectSupplierForCatalog={async (plant) => {
            triggerHaptic();
            const typedPlant = plant as CustomerROPlant;
            setSelectedPlant(typedPlant);
            setViewingSupplier(typedPlant);
            const freshPlant = await fetchSinglePlantFromDb(plant.id);
            if (freshPlant) {
              setSelectedPlant(freshPlant);
              setViewingSupplier(freshPlant);
              setPlants((prev) =>
                prev.map((p) => (p.id === freshPlant.id ? freshPlant : p))
              );
            }
          }}
          onCloseSupplierCatalog={() => setViewingSupplier(null)}
          onPlaceCatalogOrder={async (payload: any) => {
            const plantForOrder = (viewingSupplier ??
              selectedPlant) as CustomerROPlant | null;
            if (!plantForOrder) return;
            const plantDel = getAppliedDeliveryFee(
              plantForOrder.deliveryConfig,
              profile.area
            );
            const baseAmount = Number(payload.totalAmount) || 0;
            const ok = await createNewOrder({
              ...payload,
              plant: plantForOrder,
              totalAmount: baseAmount + plantDel.fee,
            });
            if (ok) {
              setViewingSupplier(null);
              setTrackModalVisible(true);
            }
          }}
        />
      ) : null}

      {activeTab === 'khata' ? (
        <CustomerKhataTab
          customerId={customerCode}
          isUrdu={isUrdu}
          khataStatus={khataStatus}
          availablePlants={plants}
          khataSupplier={khataSupplier}
          pendingDues={pendingDues}
          totalFullMonth={totalFullMonth}
          emptiesHeld={emptiesHeld}
          khataHistory={khataHistory}
          onTriggerHaptic={triggerHaptic}
          onSelectKhataSupplier={(plant) => {
            const typedPlant = plant as CustomerROPlant;
            setKhataSupplier(typedPlant);
            setSelectedPlant(typedPlant);
          }}
          onChangeKhataStatus={(next) => handleKhataStatusChange(next)}
          onOpenBillModal={() => setBillModalVisible(true)}
          onCompleteKhata={handleCompleteOrSettleKhata}
        />
      ) : null}

      {activeTab === 'offers' ? (
        <CustomerOffersTab
          isUrdu={isUrdu}
          appliedDiscount={appliedDiscount}
          offers={offers}
          onClaimBanner={handleClaimBanner}
        />
      ) : null}

      {activeTab === 'profile' ? (
        <CustomerProfileTab
          phone={phone}
          profile={profile}
          customerId={customerCode}
          isUrdu={isUrdu}
          completedOrders={completedOrders}
          submittingReviewOrderId={submittingReviewOrderId}
          onSubmitOrderReview={handleSubmitOrderReview}
          onTriggerHaptic={triggerHaptic}
          onOpenEditProfile={openEditProfileModal}
          onCallSupport={handleCallSupport}
          onOpenComplaintModal={() => setComplaintModalVisible(true)}
          onLogout={onLogout}
        />
      ) : null}

      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: '#FFFFFF',
          borderTopWidth: 1,
          borderTopColor: '#E2E8F0',
          paddingHorizontal: 12,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-around',
        }}
      >
        <TouchableOpacity
          onPress={() => handleSelectTab('home')}
          style={{ alignItems: 'center', flex: 1 }}
        >
          <View style={{ position: 'relative' }}>
            <Home
              size={20}
              color={activeTab === 'home' ? '#0284C7' : '#94A3B8'}
            />
            {renderTabBadge(tabBadges.home || 0)}
          </View>
          <Text
            style={{
              fontFamily:
                activeTab === 'home'
                  ? 'PlusJakartaSans_700Bold'
                  : 'Inter_500Medium',
              fontSize: 11,
              color: activeTab === 'home' ? '#0284C7' : '#94A3B8',
              marginTop: 3,
            }}
          >
            {isUrdu ? 'ہوم' : 'Home'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSelectTab('khata')}
          style={{ alignItems: 'center', flex: 1 }}
        >
          <View style={{ position: 'relative' }}>
            <BookOpenCheck
              size={20}
              color={activeTab === 'khata' ? '#0284C7' : '#94A3B8'}
            />
            {renderTabBadge(tabBadges.khata || 0)}
          </View>
          <Text
            style={{
              fontFamily:
                activeTab === 'khata'
                  ? 'PlusJakartaSans_700Bold'
                  : 'Inter_500Medium',
              fontSize: 11,
              color: activeTab === 'khata' ? '#0284C7' : '#94A3B8',
              marginTop: 3,
            }}
          >
            {isUrdu ? 'کھاتہ' : 'Khata'}
          </Text>
        </TouchableOpacity>

        <View style={{ alignItems: 'center', marginTop: -26 }}>
          <TouchableOpacity
            onPress={() => openQuickRefillModal()}
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: '#0284C7',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 4,
              borderColor: '#F8FAFC',
            }}
          >
            <Droplets size={25} color="#FFFFFF" />
          </TouchableOpacity>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10.5,
              color: '#0284C7',
              marginTop: 2,
            }}
          >
            {isUrdu ? '19L ریفل' : 'Refill 19L'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => handleSelectTab('offers')}
          style={{ alignItems: 'center', flex: 1 }}
        >
          <View style={{ position: 'relative' }}>
            <Tag
              size={20}
              color={activeTab === 'offers' ? '#0284C7' : '#94A3B8'}
            />
            {renderTabBadge(tabBadges.offers || 0)}
          </View>
          <Text
            style={{
              fontFamily:
                activeTab === 'offers'
                  ? 'PlusJakartaSans_700Bold'
                  : 'Inter_500Medium',
              fontSize: 11,
              color: activeTab === 'offers' ? '#0284C7' : '#94A3B8',
              marginTop: 3,
            }}
          >
            {isUrdu ? 'آفرز' : 'Offers'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleSelectTab('profile')}
          style={{ alignItems: 'center', flex: 1 }}
        >
          <View style={{ position: 'relative' }}>
            <User
              size={20}
              color={activeTab === 'profile' ? '#0284C7' : '#94A3B8'}
            />
            {renderTabBadge(tabBadges.profile || 0)}
          </View>
          <Text
            style={{
              fontFamily:
                activeTab === 'profile'
                  ? 'PlusJakartaSans_700Bold'
                  : 'Inter_500Medium',
              fontSize: 11,
              color: activeTab === 'profile' ? '#0284C7' : '#94A3B8',
              marginTop: 3,
            }}
          >
            {isUrdu ? 'پروفائل' : 'Profile'}
          </Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={editProfileVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditProfileVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(12, 74, 110, 0.45)',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              padding: 22,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 14,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 18,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'پروفائل میں ترمیم' : 'Edit Profile & Address'}
              </Text>
              <TouchableOpacity
                onPress={() => setEditProfileVisible(false)}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: '#F0F9FF',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={18} color="#0284C7" />
              </TouchableOpacity>
            </View>

            <View style={{ gap: 10, marginBottom: 16 }}>
              <TextInput
                value={draftName}
                onChangeText={setDraftName}
                placeholder="Full Name"
                style={{
                  height: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  paddingHorizontal: 12,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              />
              <TextInput
                value={draftArea}
                onChangeText={setDraftArea}
                placeholder="Area (e.g. Gulshan-e-Iqbal)"
                style={{
                  height: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  paddingHorizontal: 12,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              />
              <TextInput
                value={draftAddress}
                onChangeText={setDraftAddress}
                placeholder="House / Flat / Street Address"
                style={{
                  height: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  paddingHorizontal: 12,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              />
            </View>

            <TouchableOpacity
              onPress={handleSaveProfile}
              disabled={savingProfile}
              style={{
                height: 48,
                borderRadius: 14,
                backgroundColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: savingProfile ? 0.75 : 1,
              }}
            >
              {savingProfile ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14.5,
                    color: '#FFFFFF',
                  }}
                >
                  {isUrdu ? 'تبدیلیاں محفوظ کریں' : 'Save Changes'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CustomerModals
        isUrdu={isUrdu}
        customerId={customerCode}
        customerArea={profile.area}
        selectedPlant={selectedPlant}
        khataSupplier={khataSupplier}
        effectiveUnitPrice={effectiveUnitPrice}
        quickQty={quickQty}
        orderEmptyQty={orderEmptyQty}
        paymentMode={paymentMode}
        activeOrder={activeOrder}
        totalFullMonth={totalFullMonth}
        emptiesHeld={emptiesHeld}
        pendingDues={pendingDues}
        notifModalVisible={notifModalVisible}
        notifications={notifications}
        unreadCount={unreadCount}
        orderModalVisible={orderModalVisible}
        trackModalVisible={trackModalVisible}
        billModalVisible={billModalVisible}
        complaintModalVisible={complaintModalVisible}
        complaintType={complaintType}
        complaintText={complaintText}
        khataVerified={
          khataStatus === 'active' &&
          Boolean(
            selectedPlant && khataSupplier && khataSupplier.id === selectedPlant.id
          )
        }
        onCloseNotifModal={() => setNotifModalVisible(false)}
        onMarkAllNotificationsRead={async () => {
          setNotifications((prev) =>
            prev.map((item) => ({ ...item, unread: false }))
          );
          const { id: resolvedUserId } = await resolveOrCreateAppUser();
          if (resolvedUserId) {
            await supabase
              .from('notifications')
              .update({ unread: false })
              .eq('user_id', resolvedUserId);
          }
        }}
        onMarkNotificationRead={async (id) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
          );
          await supabase
            .from('notifications')
            .update({ unread: false })
            .eq('id', id);
        }}
        onCloseOrderModal={() => setOrderModalVisible(false)}
        onChangeQuickQty={setQuickQty}
        onChangeOrderEmptyQty={setOrderEmptyQty}
        onChangePaymentMode={setPaymentMode}
        onConfirmQuickOrder={handleConfirmQuickOrder}
        onCloseTrackModal={() => setTrackModalVisible(false)}
        onCallRider={handleCallRider}
        onAdvanceOrCloseOrder={() => {
          setTrackModalVisible(false);
        }}
        onCloseBillModal={() => setBillModalVisible(false)}
        onSettleBillAndCompleteKhata={handleCompleteOrSettleKhata}
        onCloseComplaintModal={() => setComplaintModalVisible(false)}
        onChangeComplaintType={setComplaintType}
        onChangeComplaintText={setComplaintText}
        onSubmitComplaint={async () => {
          const { id: resolvedUserId } = await resolveOrCreateAppUser();
          if (!resolvedUserId || !complaintText.trim() || submittingComplaint) {
            return;
          }
          try {
            setSubmittingComplaint(true);
            const { error } = await supabase.from('complaints').insert({
              customer_user_id: resolvedUserId,
              plant_id: selectedPlant?.id ?? null,
              complaint_type: complaintType,
              description: complaintText.trim(),
              status: 'open',
            });
            if (error) throw error;
            setComplaintModalVisible(false);
            setComplaintText('');
            Alert.alert(
              isUrdu ? 'شکایت درج ہو گئی' : 'Complaint Submitted',
              isUrdu
                ? 'ہماری سپورٹ ٹیم جلد آپ سے رابطہ کرے گی۔'
                : 'Our support team will review your complaint shortly.'
            );
          } catch (err: any) {
            Alert.alert(
              isUrdu ? 'شکایت جمع نہیں ہو سکی' : 'Submission Failed',
              err?.message || 'Could not submit complaint.'
            );
          } finally {
            setSubmittingComplaint(false);
          }
        }}
      />
    </SafeAreaView>
  );
}
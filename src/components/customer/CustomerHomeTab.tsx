import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  Animated,
  Easing,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  PhoneCall,
  X,
  MapPin,
  Globe,
  Shield,
  Search,
  Star,
  SlidersHorizontal,
  ChevronDown,
  Droplets,
  Truck,
} from 'lucide-react-native';
import { CustomerProfile } from '../NewCustomerSetup';
import { ROPlant, SupplierSortMode } from '../../services/supplierRanking';
import { SupplierCatalogView } from './SupplierCatalogView';
import { ActiveOrder, BottomTab, SORT_OPTIONS } from './customerTypes';
import {
  getAppliedDeliveryFee,
  PlantDeliveryConfig,
} from '../CustomerHome';

export interface PromoBannerItem {
  id: string;
  promoDiscountPerBottle?: number;
  presetJars?: number;
  presetBottles?: number;
}

const DEFAULT_BANNER_ACTIONS: PromoBannerItem[] = [
  { id: 'banner-0' },
  { id: 'banner-1' },
  { id: 'banner-2' },
  { id: 'banner-3' },
];

const HEADER_SPLASH_BG = require('../../../assets/images/blue-splash-background.png');

export const PROMO_BANNER_IMAGES = [
  require('../../../assets/images/promo-banner-1.jpg'),
  require('../../../assets/images/promo-banner-2.jpg'),
  require('../../../assets/images/promo-banner-3.jpg'),
  require('../../../assets/images/promo-banner-4.jpg'),
];

interface CustomerHomeTabProps {
  profile: CustomerProfile;
  customerId: string;
  isUrdu: boolean;
  unreadCount: number;
  searchQuery: string;
  sortMode: SupplierSortMode;
  showSortBar: boolean;
  selectedPlant: ROPlant | null;
  viewingSupplier: ROPlant | null;
  rankedSuppliers: ROPlant[];
  activeOrder: ActiveOrder | null;
  emptiesHeld: number;
  totalFullMonth: number;
  pendingDues: number;
  quickQty: number;
  appliedDiscount: number;
  khataStatus?: 'none' | 'pending' | 'active';
  khataSupplier?: ROPlant | null;
  onRequestKhataForPlant?: (plant: ROPlant) => void;
  onToggleLang: () => void;
  onOpenNotifications: () => void;
  onSelectTab: (tab: BottomTab) => void;
  onChangeSearch: (text: string) => void;
  onToggleSortBar: () => void;
  onChangeSortMode: (mode: SupplierSortMode) => void;
  onClaimBanner: (banner: PromoBannerItem) => void;
  onCallRider: (phone: string) => void;
  onOpenTrackModal: () => void;
  onSelectSupplierForCatalog: (plant: ROPlant) => void;
  onCloseSupplierCatalog: () => void;
  onPlaceCatalogOrder: (payload: {
    plant: ROPlant;
    itemsSummary: string;
    totalBottles: number;
    returnableBottles: number;
    emptyReturn: number;
    totalAmount: number;
    deliveryFee?: number;
    paymentMode: 'cod' | 'khata';
  }) => void;
}

function formatDeliveryDisplay(
  plant: ROPlant,
  customerArea: string | undefined,
  isUrdu: boolean
): { text: string; isFree: boolean } {
  const cfg = (plant as ROPlant & { deliveryConfig?: PlantDeliveryConfig })
    .deliveryConfig;
  const { fee, label } = getAppliedDeliveryFee(cfg, customerArea);

  if (fee <= 0) {
    return {
      text: isUrdu ? 'مفت ڈلیوری' : 'Free Delivery',
      isFree: true,
    };
  }

  if (isUrdu) {
    if (cfg?.mode === 'flat') {
      return { text: `فلیٹ ڈلیوری: Rs. ${fee}`, isFree: false };
    }
    return {
      text: customerArea
        ? `علاقائی ڈلیوری (${customerArea}): Rs. ${fee}`
        : `علاقائی ڈلیوری: Rs. ${fee}`,
      isFree: false,
    };
  }

  return { text: label, isFree: false };
}

export function CustomerHomeTab({
  profile,
  isUrdu,
  unreadCount,
  searchQuery,
  sortMode,
  showSortBar,
  selectedPlant,
  viewingSupplier,
  rankedSuppliers,
  activeOrder,
  emptiesHeld,
  totalFullMonth,
  pendingDues,
  quickQty,
  appliedDiscount,
  khataStatus = 'none',
  khataSupplier = null,
  onRequestKhataForPlant,
  onToggleLang,
  onOpenNotifications,
  onSelectTab,
  onChangeSearch,
  onToggleSortBar,
  onChangeSortMode,
  onClaimBanner,
  onCallRider,
  onOpenTrackModal,
  onSelectSupplierForCatalog,
  onCloseSupplierCatalog,
  onPlaceCatalogOrder,
}: CustomerHomeTabProps) {
  const { width } = useWindowDimensions();
  const [bannerIndex, setBannerIndex] = useState(0);
  const bannerCardWidth = Math.max(260, width - 40);
  const bannerGap = 12;
  const bannerStep = bannerCardWidth + bannerGap;

  const translateX = useRef(new Animated.Value(0)).current;
  const bannerIndexRef = useRef(0);
  const bannerStepRef = useRef(bannerStep);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    bannerStepRef.current = bannerStep;
    translateX.setValue(-bannerIndexRef.current * bannerStep);
  }, [bannerStep, translateX]);

  const slideToIndex = (targetIdx: number) => {
    const count = PROMO_BANNER_IMAGES.length;
    const normalized = ((targetIdx % count) + count) % count;
    bannerIndexRef.current = normalized;
    setBannerIndex(normalized);

    Animated.timing(translateX, {
      toValue: -normalized * bannerStepRef.current,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  };

  useEffect(() => {
    if (PROMO_BANNER_IMAGES.length <= 1 || viewingSupplier) return;

    const timer = setInterval(() => {
      if (isDraggingRef.current) return;
      slideToIndex(bannerIndexRef.current + 1);
    }, 3500);

    return () => clearInterval(timer);
  }, [viewingSupplier]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dy) < 12,
      onPanResponderGrant: () => {
        isDraggingRef.current = true;
        translateX.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        const baseOffset = -bannerIndexRef.current * bannerStepRef.current;
        translateX.setValue(baseOffset + gesture.dx);
      },
      onPanResponderRelease: (_, gesture) => {
        isDraggingRef.current = false;
        const threshold = bannerStepRef.current * 0.2;
        if (gesture.dx < -threshold) {
          slideToIndex(bannerIndexRef.current + 1);
        } else if (gesture.dx > threshold) {
          slideToIndex(bannerIndexRef.current - 1);
        } else {
          slideToIndex(bannerIndexRef.current);
        }
      },
      onPanResponderTerminate: () => {
        isDraggingRef.current = false;
        slideToIndex(bannerIndexRef.current);
      },
    })
  ).current;

  if (viewingSupplier) {
    const activeDelivery = getAppliedDeliveryFee(
      (viewingSupplier as ROPlant & { deliveryConfig?: PlantDeliveryConfig })
        .deliveryConfig,
      profile.area
    );

    return (
      <View style={{ flex: 1 }}>
        <View
          style={{
            backgroundColor: activeDelivery.fee > 0 ? '#FFFBEB' : '#F0F9FF',
            borderBottomWidth: 1,
            borderBottomColor:
              activeDelivery.fee > 0 ? '#FDE68A' : '#BAE6FD',
            paddingHorizontal: 16,
            paddingVertical: 8,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Truck
              size={14}
              color={activeDelivery.fee > 0 ? '#B45309' : '#0284C7'}
            />
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 12,
                color: activeDelivery.fee > 0 ? '#92400E' : '#0369A1',
              }}
            >
              {isUrdu
                ? `لاگو ڈلیوری: ${formatDeliveryDisplay(viewingSupplier, profile.area, true).text}`
                : `Applied Delivery: ${activeDelivery.label}`}
            </Text>
          </View>
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 12,
              color: activeDelivery.fee > 0 ? '#B45309' : '#15803D',
            }}
          >
            {activeDelivery.fee > 0 ? `Rs. ${activeDelivery.fee}` : 'FREE'}
          </Text>
        </View>

        <SupplierCatalogView
          plant={viewingSupplier}
          isUrdu={isUrdu}
          default19LQty={quickQty}
          appliedDiscount={appliedDiscount}
          khataStatus={khataStatus}
          khataSupplier={khataSupplier}
          onRequestKhata={() => onRequestKhataForPlant?.(viewingSupplier)}
          onBack={onCloseSupplierCatalog}
          onPlaceOrder={(payload) =>
            onPlaceCatalogOrder({
              ...payload,
              deliveryFee: activeDelivery.fee,
            })
          }
        />
      </View>
    );
  }

  const cleanArea = profile.area?.trim() || '';
  const locationLabel = cleanArea
    ? cleanArea
    : isUrdu
    ? 'علاقہ منتخب کریں'
    : 'Select Your Area';

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 112 }}
    >
      {/* TOP HEADER WITH WATER SPLASH BACKGROUND */}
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
            'rgba(3, 105, 161, 0.45)',
            'rgba(2, 132, 199, 0.30)',
            'rgba(14, 165, 233, 0.18)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            paddingHorizontal: 20,
            paddingTop: 12,
            paddingBottom: 20,
          }}
        >
          {/* Row 1: Location Pill + Language & Notification Icons */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 14,
              gap: 8,
            }}
          >
            <TouchableOpacity
              onPress={() => onSelectTab('profile')}
              activeOpacity={0.85}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: 'rgba(12, 74, 110, 0.42)',
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: 'rgba(255,255,255,0.22)',
                maxWidth: '64%',
              }}
            >
              <MapPin size={13} color="#FFFFFF" />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12,
                  color: '#FFFFFF',
                  marginLeft: 5,
                  marginRight: 3,
                }}
              >
                {locationLabel}
              </Text>
              <ChevronDown size={13} color="#E0F2FE" />
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TouchableOpacity
                onPress={onToggleLang}
                activeOpacity={0.85}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  paddingHorizontal: 10,
                  paddingVertical: 6.5,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.32)',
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
                  {isUrdu ? 'English' : 'اردو'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={onOpenNotifications}
                activeOpacity={0.85}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: 'rgba(255,255,255,0.2)',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.32)',
                }}
              >
                <Bell size={16} color="#FFFFFF" />
                {unreadCount > 0 ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: 6,
                      right: 7,
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: '#EF4444',
                      borderWidth: 1.5,
                      borderColor: '#0284C7',
                    }}
                  />
                ) : null}
              </TouchableOpacity>
            </View>
          </View>

          {/* Row 2: Headline Copy */}
          <View style={{ marginBottom: 14, maxWidth: '78%' }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 22,
                lineHeight: 27,
                color: '#FFFFFF',
                marginBottom: 4,
              }}
            >
              {isUrdu
                ? 'صاف پانی\nآپ کی دہلیز پر'
                : 'Pure Water\nDelivered to Your Door'}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12.5,
                color: '#E0F2FE',
              }}
            >
              {isUrdu
                ? 'تازہ • محفوظ • آسان ڈلیوری'
                : 'Fresh. Safe. Convenient.'}
            </Text>
          </View>

          {/* Row 3: Search Box */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              paddingHorizontal: 12,
              height: 44,
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <Search size={16} color="#64748B" />
            <TextInput
              value={searchQuery}
              onChangeText={onChangeSearch}
              placeholder={
                isUrdu
                  ? 'آر او پلانٹ، آفر یا ٹی ڈی ایس تلاش کریں...'
                  : 'Search for water products...'
              }
              placeholderTextColor="#94A3B8"
              style={{
                flex: 1,
                fontFamily: 'Inter_500Medium',
                fontSize: 13,
                color: '#0C4A6E',
                marginLeft: 8,
                paddingVertical: 0,
              }}
            />
            {searchQuery.length > 0 ? (
              <TouchableOpacity
                onPress={() => onChangeSearch('')}
                style={{ padding: 4 }}
              >
                <X size={15} color="#64748B" />
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={onToggleSortBar}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                backgroundColor: showSortBar ? '#0284C7' : '#F1F5F9',
                alignItems: 'center',
                justifyContent: 'center',
                marginLeft: 6,
              }}
            >
              <SlidersHorizontal
                size={14}
                color={showSortBar ? '#FFFFFF' : '#0284C7'}
              />
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

      {/* MAIN CONTENT */}
      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>
        {/* 1. Smooth Horizontal Auto-Sliding Promo Banners */}
        <View style={{ marginBottom: 16 }}>
          <View
            {...panResponder.panHandlers}
            style={{
              width: bannerCardWidth,
              overflow: 'hidden',
              borderRadius: 20,
            }}
          >
            <Animated.View
              style={{
                flexDirection: 'row',
                gap: bannerGap,
                transform: [{ translateX }],
              }}
            >
              {PROMO_BANNER_IMAGES.map((bannerSource, idx) => {
                const linkedBanner =
                  DEFAULT_BANNER_ACTIONS[idx % DEFAULT_BANNER_ACTIONS.length];

                return (
                  <TouchableOpacity
                    key={`promo-banner-${idx}`}
                    onPress={() => {
                      if (linkedBanner) onClaimBanner(linkedBanner);
                    }}
                    activeOpacity={0.92}
                    style={{
                      width: bannerCardWidth,
                      height: Math.round(bannerCardWidth * 0.52),
                      borderRadius: 20,
                      overflow: 'hidden',
                      borderWidth: 1,
                      borderColor: '#E2E8F0',
                      backgroundColor: '#E0F2FE',
                    }}
                  >
                    <Image
                      source={bannerSource}
                      resizeMode="cover"
                      style={{ width: '100%', height: '100%' }}
                    />
                  </TouchableOpacity>
                );
              })}
            </Animated.View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'center',
              alignItems: 'center',
              gap: 6,
              marginTop: 8,
            }}
          >
            {PROMO_BANNER_IMAGES.map((_, i) => (
              <TouchableOpacity
                key={`banner-dot-${i}`}
                onPress={() => slideToIndex(i)}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                style={{
                  width: i === bannerIndex ? 16 : 6,
                  height: 6,
                  borderRadius: 999,
                  backgroundColor: i === bannerIndex ? '#0284C7' : '#CBD5E1',
                }}
              />
            ))}
          </View>
        </View>

        {/* 2. Live Order Tracking Strip */}
        {activeOrder ? (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 18,
              padding: 15,
              borderWidth: 1.5,
              borderColor: '#BAE6FD',
              marginBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 9,
                gap: 8,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#0C4A6E',
                }}
              >
                {activeOrder.eta
                  ? isUrdu
                    ? `ڈلیوری جاری ہے • ${activeOrder.eta}`
                    : `Out for Delivery • ${activeOrder.eta}`
                  : isUrdu
                  ? 'ڈلیوری جاری ہے'
                  : 'Out for Delivery'}
              </Text>
              <View
                style={{
                  backgroundColor: '#E0F2FE',
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 10.5,
                    color: '#0284C7',
                  }}
                >
                  {isUrdu ? 'لائیو' : '● Live'}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 5, marginBottom: 11 }}>
              {[0, 1, 2, 3].map((step) => (
                <View
                  key={step}
                  style={{
                    flex: 1,
                    height: 4.5,
                    borderRadius: 999,
                    backgroundColor:
                      step <= activeOrder.stepIndex ? '#0284C7' : '#E2E8F0',
                  }}
                />
              ))}
            </View>

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12.5,
                    color: '#0C4A6E',
                  }}
                >
                  {activeOrder.id} • {activeOrder.itemsSummary}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 11.5,
                    color: '#64748B',
                    marginTop: 2,
                  }}
                >
                  {activeOrder.riderName ||
                    (isUrdu ? 'رائیڈر تفویض ہو رہا ہے' : 'Rider being assigned')}{' '}
                  • {activeOrder.plantName}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', gap: 6, flexShrink: 0 }}>
                {activeOrder.riderPhone ? (
                  <TouchableOpacity
                    onPress={() => onCallRider(activeOrder.riderPhone!)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#F0F9FF',
                      borderWidth: 1,
                      borderColor: '#BAE6FD',
                      paddingHorizontal: 10,
                      height: 34,
                      borderRadius: 999,
                    }}
                  >
                    <PhoneCall size={13} color="#0284C7" />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: '#0284C7',
                        marginLeft: 4,
                      }}
                    >
                      {isUrdu ? 'کال' : 'Call'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={onOpenTrackModal}
                  style={{
                    backgroundColor: '#0284C7',
                    paddingHorizontal: 13,
                    height: 34,
                    borderRadius: 999,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11.5,
                      color: '#FFFFFF',
                    }}
                  >
                    {isUrdu ? 'ٹریک' : 'Track'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ) : null}

        {/* 3. Empty Bottles & Live Khata Summary Row */}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
          <TouchableOpacity
            onPress={() => onSelectTab('khata')}
            activeOpacity={0.88}
            style={{
              flex: 1,
              backgroundColor: '#F0F9FF',
              borderRadius: 16,
              padding: 14,
              borderWidth: 1.5,
              borderColor: '#BAE6FD',
            }}
          >
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: '#E0F2FE',
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 6,
                marginBottom: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 9.5,
                  color: '#0284C7',
                }}
              >
                {isUrdu ? 'بوتل حساب' : 'CUSTODY'}
              </Text>
            </View>

            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13.5,
                color: '#0C4A6E',
              }}
            >
              {isUrdu ? 'خالی بوتلیں' : 'Empty Bottles'}
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 15,
                color: '#0284C7',
                marginTop: 4,
              }}
            >
              {emptiesHeld} {isUrdu ? 'گھر پر' : 'at Home'}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 11,
                color: '#475569',
                marginTop: 3,
              }}
            >
              {isUrdu
                ? `ماہانہ: ${totalFullMonth} بوتلیں`
                : `Monthly: ${totalFullMonth} Bottles`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => onSelectTab('khata')}
            activeOpacity={0.88}
            style={{
              flex: 1,
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              padding: 14,
              borderWidth: 1.5,
              borderColor: '#0284C7',
            }}
          >
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: '#0284C7',
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 6,
                marginBottom: 6,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 9.5,
                  color: '#FFFFFF',
                }}
              >
                {isUrdu ? 'کھاتہ' : 'KHATA DUES'}
              </Text>
            </View>

            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13.5,
                color: '#0C4A6E',
              }}
            >
              {isUrdu ? 'کھاتہ لیجر' : 'Live Khata Ledger'}
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 15,
                color: '#0C4A6E',
                marginTop: 4,
              }}
            >
              Rs. {Number(pendingDues || 0).toLocaleString()}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 11,
                color: '#0284C7',
                marginTop: 3,
              }}
            >
              {isUrdu ? 'تفصیل دیکھیں →' : 'Open Ledger →'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4. Nearby RO Suppliers */}
        <View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <View
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'قریبی آر او سپلائرز' : 'Nearby RO Suppliers'}
              </Text>
              <View
                style={{
                  backgroundColor: '#E0F2FE',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 10.5,
                    color: '#0284C7',
                  }}
                >
                  {rankedSuppliers.filter((p) => p.isOpen).length}{' '}
                  {isUrdu ? 'کھلے ہیں' : 'Open Now'}
                </Text>
              </View>
            </View>
          </View>

          {showSortBar ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 7, marginBottom: 12 }}
            >
              {SORT_OPTIONS.map((opt) => {
                const active = sortMode === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    onPress={() => onChangeSortMode(opt.id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      backgroundColor: active ? '#0284C7' : '#FFFFFF',
                      borderWidth: 1,
                      borderColor: active ? '#0284C7' : '#E2E8F0',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: active ? '#FFFFFF' : '#475569',
                      }}
                    >
                      {isUrdu ? opt.ur : opt.en}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          ) : null}

          {rankedSuppliers.length === 0 ? (
            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 18,
                padding: 24,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                alignItems: 'center',
              }}
            >
              <Droplets size={28} color="#94A3B8" />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: '#0C4A6E',
                  marginTop: 10,
                }}
              >
                {isUrdu
                  ? 'ابھی کوئی آر او سپلائر دستیاب نہیں ہے'
                  : 'No RO Suppliers Nearby Right Now'}
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 12,
                  color: '#64748B',
                  textAlign: 'center',
                  marginTop: 4,
                }}
              >
                {isUrdu
                  ? 'قریبی پلانٹس جلد دستیاب ہوں گے۔ براہ کرم تھوڑی دیر بعد چیک کریں۔'
                  : 'New water plants are joining soon. Please check back shortly.'}
              </Text>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              {rankedSuppliers.map((plant) => {
                const isSelected = plant.id === selectedPlant?.id;
                const hasCatalog =
                  Array.isArray(plant.catalog) && plant.catalog.length > 0;
                const sizesText = hasCatalog
                  ? plant.catalog!.map((c) => `${c.liters}L`).join(' • ')
                  : isUrdu
                  ? 'سائز جلد دستیاب ہوں گے'
                  : 'Sizes coming soon';

                const hasPrice =
                  typeof plant.pricePerBottle === 'number' &&
                  plant.pricePerBottle > 0;
                const hasRating =
                  typeof plant.rating === 'number' && plant.rating > 0;
                const hasTds =
                  plant.tds !== null &&
                  plant.tds !== undefined &&
                  String(plant.tds).trim() !== '';
                const hasEta =
                  typeof plant.etaMinutes === 'string' &&
                  plant.etaMinutes.trim().length > 0;

                const deliveryInfo = formatDeliveryDisplay(
                  plant,
                  profile.area,
                  isUrdu
                );

                const qualityParts: string[] = [];
                if (hasTds) {
                  qualityParts.push(`TDS ${plant.tds} ppm`);
                } else {
                  qualityParts.push(
                    isUrdu ? 'ٹی ڈی ایس درج نہیں' : 'TDS not listed'
                  );
                }
                if (hasEta) {
                  qualityParts.push(plant.etaMinutes);
                } else {
                  qualityParts.push(
                    isUrdu ? 'ڈلیوری وقت درج نہیں' : 'Delivery time not set'
                  );
                }

                return (
                  <TouchableOpacity
                    key={plant.id}
                    onPress={() => onSelectSupplierForCatalog(plant)}
                    activeOpacity={0.9}
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 18,
                      padding: 15,
                      borderWidth: isSelected ? 1.8 : 1,
                      borderColor: isSelected ? '#0284C7' : '#E2E8F0',
                      opacity: plant.isOpen ? 1 : 0.72,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 10,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 15,
                            color: '#0C4A6E',
                          }}
                        >
                          {isUrdu ? plant.urduName || plant.name : plant.name}
                        </Text>

                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            marginTop: 5,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 11,
                              color: plant.isOpen ? '#15803D' : '#DC2626',
                            }}
                          >
                            {plant.isOpen
                              ? isUrdu
                                ? 'کھلا ہے'
                                : 'OPEN'
                              : isUrdu
                              ? 'بند ہے'
                              : 'CLOSED'}
                          </Text>
                          <Text style={{ color: '#CBD5E1' }}>•</Text>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                            }}
                          >
                            {hasRating ? (
                              <>
                                <Star
                                  size={12}
                                  color="#F59E0B"
                                  fill="#F59E0B"
                                />
                                <Text
                                  style={{
                                    fontFamily: 'PlusJakartaSans_700Bold',
                                    fontSize: 11.5,
                                    color: '#0C4A6E',
                                    marginLeft: 3,
                                  }}
                                >
                                  {plant.rating!.toFixed(1)}
                                </Text>
                                {typeof plant.reviewCount === 'number' &&
                                plant.reviewCount > 0 ? (
                                  <Text
                                    style={{
                                      fontFamily: 'Inter_400Regular',
                                      fontSize: 11,
                                      color: '#64748B',
                                      marginLeft: 3,
                                    }}
                                  >
                                    ({plant.reviewCount})
                                  </Text>
                                ) : null}
                              </>
                            ) : (
                              <Text
                                style={{
                                  fontFamily: 'Inter_500Medium',
                                  fontSize: 11,
                                  color: '#64748B',
                                }}
                              >
                                {isUrdu
                                  ? 'ابھی کوئی ریٹنگ نہیں'
                                  : 'No ratings yet'}
                              </Text>
                            )}
                          </View>
                        </View>

                        <Text
                          numberOfLines={1}
                          style={{
                            fontFamily: 'Inter_400Regular',
                            fontSize: 11.5,
                            color: '#64748B',
                            marginTop: 4,
                          }}
                        >
                          {plant.area
                            ? `${plant.area}${
                                typeof plant.distanceKm === 'number'
                                  ? ` (${plant.distanceKm} km)`
                                  : ''
                              } • ${sizesText}`
                            : sizesText}
                        </Text>
                      </View>

                      <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                        {hasPrice ? (
                          <>
                            <Text
                              style={{
                                fontFamily: 'PlusJakartaSans_700Bold',
                                fontSize: 15.5,
                                color: '#0284C7',
                              }}
                            >
                              Rs. {plant.pricePerBottle}
                            </Text>
                            <Text
                              style={{
                                fontFamily: 'Inter_400Regular',
                                fontSize: 10.5,
                                color: '#64748B',
                              }}
                            >
                              {isUrdu ? '19L بوتل' : '19L bottle'}
                            </Text>
                          </>
                        ) : (
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 11.5,
                              color: '#64748B',
                            }}
                          >
                            {isUrdu ? 'قیمت ابھی مقرر نہیں' : 'Price not set yet'}
                          </Text>
                        )}
                      </View>
                    </View>

                    {/* Applied Delivery Fee Row */}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 9,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 10,
                        backgroundColor: deliveryInfo.isFree
                          ? '#F0FDF4'
                          : '#FFFBEB',
                        borderWidth: 1,
                        borderColor: deliveryInfo.isFree
                          ? '#BBF7D0'
                          : '#FDE68A',
                      }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Truck
                          size={12}
                          color={deliveryInfo.isFree ? '#15803D' : '#B45309'}
                        />
                        <Text
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 11,
                            color: deliveryInfo.isFree ? '#15803D' : '#92400E',
                          }}
                        >
                          {deliveryInfo.text}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginTop: 10,
                        paddingTop: 10,
                        borderTopWidth: 1,
                        borderTopColor: '#F1F5F9',
                      }}
                    >
                      <View
                        style={{ flexDirection: 'row', alignItems: 'center' }}
                      >
                        <Shield size={12} color="#0284C7" />
                        <Text
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 11,
                            color: '#0369A1',
                            marginLeft: 4,
                          }}
                        >
                          {qualityParts.join(' • ')}
                        </Text>
                      </View>

                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 11,
                          color: '#0284C7',
                        }}
                      >
                        {isUrdu ? 'کیٹلاگ دیکھیں →' : 'Open Catalog →'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>
    </ScrollView>
  );
}
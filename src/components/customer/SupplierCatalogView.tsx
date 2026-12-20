import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  Platform,
  Image,
  ImageSourcePropType,
} from 'react-native';
import {
  ArrowLeft,
  Shield,
  Star,
  Plus,
  Minus,
  ShoppingBag,
  Clock,
  PackageOpen,
  Droplets,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import {
  CatalogArrayItem,
  CustomerROPlant,
  normalizeCatalogArray,
} from '../CustomerHome';

interface SupplierCatalogViewProps {
  plant: CustomerROPlant;
  isUrdu: boolean;
  default19LQty: number;
  appliedDiscount: number;
  khataStatus?: 'none' | 'pending' | 'active';
  khataSupplier?: CustomerROPlant | null;
  onRequestKhata?: () => void;
  onBack: () => void;
  onPlaceOrder: (payload: {
    plant: CustomerROPlant;
    itemsSummary: string;
    totalBottles: number;
    returnableBottles: number;
    emptyReturn: number;
    totalAmount: number;
    paymentMode: 'cod' | 'khata';
  }) => void;
}

const LOCAL_IMAGES: Record<string, ImageSourcePropType> = {
  '500ML': require('../../../assets/images/water-500-ml-bottle.jpg'),
  '1.5L': require('../../../assets/images/water-1-5-litre-bottle.jpg'),
  '6L': require('../../../assets/images/water-6-litre-bottle.jpg'),
  '10L': require('../../../assets/images/water-10-litre-can.jpg'),
  '15L': require('../../../assets/images/water-15-litre-can.jpg'),
  '19L': require('../../../assets/images/water-19-litre-bottle.jpg'),
};

function getItemImage(item: any): ImageSourcePropType | null {
  const uri =
    item?.imageUrl ??
    item?.image_url ??
    item?.photoUrl ??
    item?.photo_url ??
    item?.image ??
    item?.photo;

  if (typeof uri === 'string' && uri.trim().length > 0) {
    return { uri: uri.trim() };
  }

  const size = String(item?.sizeLabel || '')
    .toUpperCase()
    .replace(/\s+/g, '');
  const title = String(item?.title || '').toLowerCase();

  if (LOCAL_IMAGES[size]) return LOCAL_IMAGES[size];
  if (title.includes('19l') || title.includes('19 l')) return LOCAL_IMAGES['19L'];
  if (title.includes('15l') || title.includes('15 l')) return LOCAL_IMAGES['15L'];
  if (title.includes('10l') || title.includes('10 l')) return LOCAL_IMAGES['10L'];
  if (title.includes('6l') || title.includes('6 l')) return LOCAL_IMAGES['6L'];
  if (title.includes('1.5l') || title.includes('1.5 l')) return LOCAL_IMAGES['1.5L'];
  if (title.includes('500ml') || title.includes('500 ml')) return LOCAL_IMAGES['500ML'];

  return null;
}

function getCatalogItemKey(
  item: CatalogArrayItem | any,
  plantId: string,
  index: number
): string {
  const rawId = String(item?.id || item?.sku || '').trim();
  return rawId || `${plantId}-item-${index}`;
}

function is19LSingleCatalogItem(
  item: CatalogArrayItem | any,
  itemKey: string
): boolean {
  const sizeLabel = String(item?.sizeLabel || '').trim().toUpperCase();
  const title = String(item?.title || '').toLowerCase();
  const isPack = item?.packType === 'pack';

  if (isPack) return false;
  if (sizeLabel === '19L' || title.includes('19l')) return true;
  return itemKey === 'BTL-19L';
}

function formatCatalogItemTitle(rawTitle: string): string {
  const cleaned = String(rawTitle || '').trim();
  if (!cleaned) return 'Bottle';
  return cleaned.replace(/\b(bottle|bottles)\s+\1\b/gi, '$1');
}

export function SupplierCatalogView({
  plant,
  isUrdu,
  default19LQty,
  appliedDiscount,
  khataStatus = 'none',
  khataSupplier = null,
  onRequestKhata,
  onBack,
  onPlaceOrder,
}: SupplierCatalogViewProps) {
  const catalogArray = useMemo<CatalogArrayItem[]>(
    () => normalizeCatalogArray(plant.catalog).filter((item) => item.available),
    [plant.catalog]
  );

  const catalogItems = useMemo(
    () =>
      catalogArray.map((item) => {
        const cleanSize = String(item.sizeLabel || '').trim();
        const numericLiters =
          parseFloat(cleanSize.replace(/[^0-9.]/g, '')) || 0;
        const returnable =
          cleanSize.toUpperCase() === '19L' && item.packType !== 'pack';
        const rawDesc = String((item as any).description || '').trim();
        const description =
          rawDesc ||
          (item.packType === 'pack'
            ? isUrdu
              ? `${cleanSize || 'پیک'} (${item.quantity} بوتلیں)`
              : `${cleanSize || 'Pack'} • ${item.quantity} bottles`
            : isUrdu
            ? `${cleanSize || 'بوتل'} • سنگل`
            : `${cleanSize || 'Bottle'} • Single unit`);

        return {
          ...item,
          title: formatCatalogItemTitle(item.title),
          sizeLabel: cleanSize,
          sku: item.id,
          liters: numericLiters,
          returnable,
          description,
          imageSource: getItemImage(item),
        };
      }),
    [catalogArray, isUrdu]
  );

  const hasCatalogItems = catalogItems.length > 0;

  const initialQty =
    typeof default19LQty === 'number' && default19LQty > 0 ? default19LQty : 0;

  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [emptyReturn, setEmptyReturn] = useState<number>(initialQty);

  useEffect(() => {
    if (initialQty <= 0 || catalogItems.length === 0) {
      setQuantities({});
      setEmptyReturn(0);
      return;
    }

    const matchIndex = catalogItems.findIndex((item, idx) => {
      const key = getCatalogItemKey(item, plant.id, idx);
      return is19LSingleCatalogItem(item, key);
    });

    if (matchIndex >= 0) {
      const matchKey = getCatalogItemKey(
        catalogItems[matchIndex],
        plant.id,
        matchIndex
      );
      setQuantities({ [matchKey]: initialQty });
      setEmptyReturn(initialQty);
    } else {
      setQuantities({});
      setEmptyReturn(0);
    }
  }, [plant.id, catalogItems, initialQty]);

  const isKhataActiveForPlant =
    khataStatus === 'active' && khataSupplier?.id === plant.id;
  const isKhataPendingForPlant =
    khataStatus === 'pending' && khataSupplier?.id === plant.id;

  const [paymentMode, setPaymentMode] = useState<'cod' | 'khata'>(
    isKhataActiveForPlant ? 'khata' : 'cod'
  );

  useEffect(() => {
    if (!isKhataActiveForPlant && paymentMode === 'khata') {
      setPaymentMode('cod');
    }
  }, [isKhataActiveForPlant, paymentMode]);

  const triggerHaptic = () => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
  };

  const updateQty = (itemKey: string, nextVal: number) => {
    triggerHaptic();
    const clamped = Math.max(0, Math.min(200, nextVal));
    setQuantities((prev) => ({ ...prev, [itemKey]: clamped }));
  };

  const safeDiscount = Math.max(0, Number(appliedDiscount || 0));

  const subtotal = catalogItems.reduce((sum, item, idx) => {
    const itemKey = getCatalogItemKey(item, plant.id, idx);
    const qty = quantities[itemKey] || 0;
    const basePrice = Math.max(0, Number(item.price || 0));
    const unit = is19LSingleCatalogItem(item, itemKey)
      ? Math.max(0, basePrice - safeDiscount)
      : basePrice;
    return sum + unit * qty;
  }, 0);

  const totalItems = catalogItems.reduce((sum, item, idx) => {
    const itemKey = getCatalogItemKey(item, plant.id, idx);
    return sum + (quantities[itemKey] || 0);
  }, 0);

  const handleSelectKhataOption = () => {
    triggerHaptic();
    if (isKhataActiveForPlant) {
      setPaymentMode('khata');
      return;
    }

    setPaymentMode('cod');
    if (isKhataPendingForPlant) {
      Alert.alert(
        isUrdu ? 'کھاتہ زیرِ التواء ہے' : 'Khata Pending Approval',
        isUrdu
          ? `${plant.name} کے مالک کی منظوری کا انتظار ہے۔ فی الحال نقد ادائیگی (COD) منتخب ہے۔`
          : `Your Khata request with ${plant.name} is awaiting owner approval. Cash on Delivery is selected for now.`
      );
      return;
    }

    onRequestKhata?.();
  };

  const handleCheckout = () => {
    if (!hasCatalogItems) {
      Alert.alert(
        isUrdu ? 'کیٹلاگ دستیاب نہیں' : 'Catalog Not Configured',
        isUrdu
          ? 'اس پلانٹ نے ابھی تک کوئی بوتل یا آئٹم شامل نہیں کیا ہے۔'
          : 'This RO plant has not added any items to its catalog yet.'
      );
      return;
    }

    if (!plant.isOpen) {
      Alert.alert(
        isUrdu ? 'سپلائر بند ہے' : 'Supplier Closed',
        isUrdu
          ? `${plant.urduName || plant.name} اس وقت بند ہے${
              plant.workingHours ? ` (${plant.workingHours})` : ''
            }۔`
          : `${plant.name} is currently closed${
              plant.workingHours ? ` (${plant.workingHours})` : ''
            }.`
      );
      return;
    }

    const chosen = catalogItems
      .map((item, idx) => {
        const itemKey = getCatalogItemKey(item, plant.id, idx);
        return { item, qty: quantities[itemKey] || 0 };
      })
      .filter((x) => x.qty > 0);

    if (chosen.length === 0) {
      Alert.alert(
        isUrdu ? 'بوتل منتخب کریں' : 'Select Bottles',
        isUrdu
          ? 'آرڈر کے لیے کم از کم ایک بوتل شامل کریں۔'
          : 'Add at least 1 bottle from the catalog.'
      );
      return;
    }

    const effectivePaymentMode: 'cod' | 'khata' =
      paymentMode === 'khata' && isKhataActiveForPlant ? 'khata' : 'cod';

    const returnableCount = chosen.reduce(
      (sum, line) => (line.item.returnable ? sum + line.qty : sum),
      0
    );

    const itemsSummary = chosen
      .map((line) => `${line.qty} × ${line.item.title}`)
      .join(', ');

    onPlaceOrder({
      plant,
      itemsSummary,
      totalBottles: totalItems,
      returnableBottles: returnableCount,
      emptyReturn,
      totalAmount: subtotal,
      paymentMode: effectivePaymentMode,
    });
  };

  const khataButtonLabel = isKhataActiveForPlant
    ? isUrdu
      ? 'ماہانہ کھاتہ'
      : 'Monthly Khata'
    : isKhataPendingForPlant
    ? isUrdu
      ? 'کھاتہ زیرِ التواء'
      : 'Khata Pending'
    : isUrdu
    ? 'کھاتہ درخواست'
    : 'Request Khata';

  const hasReviews = Number(plant.reviewCount || 0) > 0;
  const displayPlantCode = plant.plantCode ? String(plant.plantCode).trim() : '';
  const cleanArea = String(plant.area || '').trim();
  const hasDistance =
    typeof plant.distanceKm === 'number' && plant.distanceKm > 0;
  const cleanEta = String(plant.etaMinutes || '').trim();
  const cleanHours = String(plant.workingHours || '').trim();
  const hasTds =
    plant.tds !== null && plant.tds !== undefined && Number(plant.tds) > 0;

  const locationLine = cleanArea
    ? hasDistance
      ? `${cleanArea} (${plant.distanceKm} km)`
      : cleanArea
    : hasDistance
    ? `${plant.distanceKm} km`
    : isUrdu
    ? 'علاقہ درج نہیں'
    : 'Location not listed';

  const timingLine = [
    cleanEta
      ? isUrdu
        ? `پہنچنے کا وقت ${cleanEta}`
        : `ETA ${cleanEta}`
      : '',
    cleanHours,
  ]
    .filter(Boolean)
    .join(' • ');

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <View
        style={{
          backgroundColor: '#FFFFFF',
          paddingHorizontal: 18,
          paddingVertical: 12,
          borderBottomWidth: 1,
          borderBottomColor: '#E2E8F0',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <TouchableOpacity
          onPress={() => {
            triggerHaptic();
            onBack();
          }}
          activeOpacity={0.8}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: '#F1F5F9',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ArrowLeft size={19} color="#0C4A6E" />
        </TouchableOpacity>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 17,
              color: '#0C4A6E',
            }}
          >
            {isUrdu && plant.urduName ? plant.urduName : plant.name}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 6,
              marginTop: 3,
            }}
          >
            {displayPlantCode ? (
              <>
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 11,
                    color: '#0284C7',
                  }}
                >
                  {displayPlantCode}
                </Text>
                <Text style={{ color: '#CBD5E1', fontSize: 11 }}>•</Text>
              </>
            ) : null}

            <View
              style={{
                backgroundColor: plant.isOpen ? '#DCFCE7' : '#FEE2E2',
                paddingHorizontal: 7,
                paddingVertical: 1.5,
                borderRadius: 999,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 10,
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
            </View>

            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Star
                size={11.5}
                color={hasReviews ? '#F59E0B' : '#94A3B8'}
                fill={hasReviews ? '#F59E0B' : 'transparent'}
              />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 11,
                  color: hasReviews ? '#0C4A6E' : '#64748B',
                  marginLeft: 3,
                }}
              >
                {hasReviews
                  ? `${Number(plant.rating || 0).toFixed(1)} (${plant.reviewCount})`
                  : isUrdu
                  ? 'ابھی کوئی ریٹنگ نہیں'
                  : 'No ratings yet'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 18, paddingBottom: 120 }}
      >
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: 14,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            marginBottom: 16,
            gap: 8,
            overflow: 'hidden',
          }}
        >
          <Text
            numberOfLines={2}
            style={{
              fontFamily: 'Inter_500Medium',
              fontSize: 12.5,
              color: '#334155',
            }}
          >
            {locationLine}
          </Text>

          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Shield size={14} color={hasTds ? '#0284C7' : '#94A3B8'} />
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 12,
                color: hasTds ? '#0284C7' : '#64748B',
                marginLeft: 5,
              }}
            >
              {hasTds
                ? `TDS ${plant.tds} ppm`
                : isUrdu
                ? 'ٹی ڈی ایس درج نہیں'
                : 'TDS not listed'}
            </Text>
          </View>

          {timingLine ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                flex: 1,
              }}
            >
              <Clock
                size={13}
                color="#64748B"
                style={{ marginTop: 2, flexShrink: 0 }}
              />
              <Text
                numberOfLines={2}
                style={{
                  flex: 1,
                  flexShrink: 1,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12,
                  lineHeight: 17,
                  color: '#64748B',
                  marginLeft: 5,
                }}
              >
                {timingLine}
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 15.5,
            color: '#0C4A6E',
            marginBottom: 10,
          }}
        >
          {isUrdu ? 'دستیاب پانی کی بوتلیں' : 'Available Water Bottle Sizes'}
        </Text>

        {!hasCatalogItems ? (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 16,
              padding: 20,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              alignItems: 'center',
              marginBottom: 16,
              gap: 6,
            }}
          >
            <PackageOpen size={24} color="#64748B" />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: '#0C4A6E',
              }}
            >
              {isUrdu ? 'کوئی آئٹم شامل نہیں' : 'No Catalog Items Yet'}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 12,
                color: '#64748B',
                textAlign: 'center',
              }}
            >
              {isUrdu
                ? 'اس آر او پلانٹ نے ابھی تک بوتلوں کی قیمت یا کیٹلاگ ترتیب نہیں دیا ہے۔'
                : 'This RO plant owner has not added bottle sizes or pricing yet.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10, marginBottom: 16 }}>
            {catalogItems.map((item, idx) => {
              const itemKey = getCatalogItemKey(item, plant.id, idx);
              const qty = quantities[itemKey] || 0;
              const basePrice = Math.max(0, Number(item.price || 0));
              const unitPrice = is19LSingleCatalogItem(item, itemKey)
                ? Math.max(0, basePrice - safeDiscount)
                : basePrice;

              return (
                <View
                  key={itemKey}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    padding: 12,
                    borderWidth: qty > 0 ? 1.6 : 1,
                    borderColor: qty > 0 ? '#0284C7' : '#E2E8F0',
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  {item.imageSource ? (
                    <Image
                      source={item.imageSource}
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                        backgroundColor: '#F0F9FF',
                        borderWidth: 1,
                        borderColor: '#E2E8F0',
                      }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                        backgroundColor: '#F0F9FF',
                        borderWidth: 1,
                        borderColor: '#E0F2FE',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Droplets size={22} color="#0284C7" />
                    </View>
                  )}

                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 6,
                        marginBottom: 3,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 14,
                          color: '#0C4A6E',
                        }}
                      >
                        {item.title}
                      </Text>
                      {item.returnable ? (
                        <View
                          style={{
                            backgroundColor: '#E0F2FE',
                            paddingHorizontal: 6.5,
                            paddingVertical: 1.5,
                            borderRadius: 6,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 9.5,
                              color: '#0284C7',
                            }}
                          >
                            {isUrdu ? 'واپسی قابل' : 'Returnable'}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: 'Inter_400Regular',
                        fontSize: 11.5,
                        color: '#64748B',
                        marginBottom: 4,
                      }}
                    >
                      {item.description}
                    </Text>

                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        color: '#0284C7',
                      }}
                    >
                      Rs. {unitPrice}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() => updateQty(itemKey, qty - 1)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: '#F1F5F9',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Minus size={14} color="#0C4A6E" />
                    </TouchableOpacity>

                    <TextInput
                      value={String(qty)}
                      onChangeText={(t) =>
                        updateQty(
                          itemKey,
                          parseInt(t.replace(/[^0-9]/g, '') || '0', 10)
                        )
                      }
                      keyboardType="number-pad"
                      maxLength={3}
                      style={{
                        width: 38,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: '#F8FAFC',
                        borderWidth: 1,
                        borderColor: qty > 0 ? '#0284C7' : '#CBD5E1',
                        textAlign: 'center',
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        color: '#0C4A6E',
                        paddingVertical: 0,
                      }}
                    />

                    <TouchableOpacity
                      onPress={() => updateQty(itemKey, qty + 1)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: '#0284C7',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Plus size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: '#FFFFFF',
            padding: 14,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            marginBottom: 14,
            gap: 10,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 14,
                color: '#0C4A6E',
              }}
            >
              {isUrdu ? 'خالی بوتلیں واپس' : 'Empty Bottles Returned'}
            </Text>
            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 11.5,
                color: '#64748B',
              }}
            >
              {isUrdu
                ? 'صرف بوتلوں کے حساب کے لیے'
                : 'Tracked separately for custody only'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setEmptyReturn((q) => Math.max(0, q - 1));
              }}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#F1F5F9',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Minus size={15} color="#0C4A6E" />
            </TouchableOpacity>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 16,
                color: '#0284C7',
                minWidth: 26,
                textAlign: 'center',
              }}
            >
              {emptyReturn}
            </Text>
            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setEmptyReturn((q) => Math.min(200, q + 1));
              }}
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                backgroundColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Plus size={15} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={{ marginBottom: 16, gap: 6 }}>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              onPress={handleSelectKhataOption}
              activeOpacity={0.85}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor:
                  paymentMode === 'khata' && isKhataActiveForPlant
                    ? '#0284C7'
                    : isKhataPendingForPlant
                    ? '#F59E0B'
                    : '#BAE6FD',
                backgroundColor:
                  paymentMode === 'khata' && isKhataActiveForPlant
                    ? '#E0F2FE'
                    : isKhataPendingForPlant
                    ? '#FFFBEB'
                    : '#F8FAFC',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: isKhataPendingForPlant ? '#B45309' : '#0C4A6E',
                }}
              >
                {khataButtonLabel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                triggerHaptic();
                setPaymentMode('cod');
              }}
              activeOpacity={0.85}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: paymentMode === 'cod' ? '#0284C7' : '#E2E8F0',
                backgroundColor: paymentMode === 'cod' ? '#E0F2FE' : '#FFFFFF',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'نقد ادائیگی' : 'Cash on Delivery'}
              </Text>
            </TouchableOpacity>
          </View>

          {!isKhataActiveForPlant ? (
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 11,
                color: isKhataPendingForPlant ? '#B45309' : '#64748B',
                paddingHorizontal: 2,
              }}
            >
              {isKhataPendingForPlant
                ? isUrdu
                  ? 'کھاتہ درخواست بھیجی جا چکی ہے؛ منظور ہونے تک نقد ادائیگی استعمال کریں۔'
                  : 'Khata request sent. Use Cash on Delivery until the plant owner approves.'
                : isUrdu
                ? 'اس پلانٹ کے ساتھ ماہانہ کھاتہ کھولنے کے لیے "کھاتہ درخواست" دبائیں۔'
                : 'Tap "Request Khata" to apply for monthly credit with this plant.'}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          onPress={handleCheckout}
          activeOpacity={0.9}
          style={{
            height: 52,
            borderRadius: 16,
            backgroundColor:
              hasCatalogItems && plant.isOpen ? '#0284C7' : '#94A3B8',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ShoppingBag size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15,
              color: '#FFFFFF',
            }}
          >
            {!hasCatalogItems
              ? isUrdu
                ? 'کیٹلاگ خالی ہے'
                : 'Catalog Empty'
              : plant.isOpen
              ? isUrdu
                ? `آرڈر دیں (${totalItems}) • Rs. ${subtotal}`
                : `Place Order (${totalItems}) • Rs. ${subtotal}`
              : isUrdu
              ? 'سپلائر بند ہے'
              : 'Supplier Currently Closed'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}
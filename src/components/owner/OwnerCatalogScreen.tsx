import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Switch,
  Image,
  Modal,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import {
  Plus,
  Trash2,
  RefreshCw,
  X,
  Check,
} from 'lucide-react-native';
import { OWNER_THEME } from './ownerTheme';
import { DeliveryPricingConfig, DeliveryPricingMode } from './ownerTypes';

export type { DeliveryPricingConfig, DeliveryPricingMode };

export type BottleSizeOption =
  | '19L'
  | '15L'
  | '10L'
  | '6L'
  | '1.5L'
  | '500ml';

export type PackModeOption = 'single' | 'pack';

export interface CatalogItem {
  id: string;
  plantId?: string;
  sizeLabel: BottleSizeOption;
  packType: PackModeOption;
  quantity: number;
  title: string;
  price: number;
  available: boolean;
}

export interface BottleInventoryState {
  filledAtShop: number;
  emptyAtShop: number;
}

export const INITIAL_BOTTLE_INVENTORY: BottleInventoryState = {
  filledAtShop: 0,
  emptyAtShop: 0,
};

export const BOTTLE_SIZE_IMAGES: Record<BottleSizeOption, any> = {
  '19L': require('../../../assets/images/water-19-litre-bottle.jpg'),
  '15L': require('../../../assets/images/water-15-litre-can.jpg'),
  '10L': require('../../../assets/images/water-10-litre-can.jpg'),
  '6L': require('../../../assets/images/water-6-litre-bottle.jpg'),
  '1.5L': require('../../../assets/images/water-1-5-litre-bottle.jpg'),
  '500ml': require('../../../assets/images/water-500-ml-bottle.jpg'),
};

export const INITIAL_CATALOG_ITEMS: CatalogItem[] = [];

const BOTTLE_SIZES: BottleSizeOption[] = [
  '19L',
  '15L',
  '10L',
  '6L',
  '1.5L',
  '500ml',
];

const VALID_SIZES = new Set<BottleSizeOption>(BOTTLE_SIZES);

export function normalizeOwnerCatalogArray(input: unknown): CatalogItem[] {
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
    .filter((row) => row && typeof row === 'object')
    .map((row, idx) => {
      const rawSize = String(row.sizeLabel ?? row.size_label ?? '19L');
      const sizeLabel: BottleSizeOption = VALID_SIZES.has(
        rawSize as BottleSizeOption
      )
        ? (rawSize as BottleSizeOption)
        : '19L';

      const packType: PackModeOption =
        String(row.packType ?? row.pack_type ?? 'single').toLowerCase() ===
        'pack'
          ? 'pack'
          : 'single';

      const quantity =
        packType === 'single' ? 1 : Math.max(2, Number(row.quantity) || 2);

      return {
        id: String(row.id || `CAT-${idx + 1}`),
        plantId: row.plantId ?? row.plant_id ?? undefined,
        sizeLabel,
        packType,
        quantity,
        title: String(
          row.title ||
            (packType === 'single'
              ? `${sizeLabel} Bottle`
              : `${sizeLabel} Pack of ${quantity}`)
        ),
        price: Math.max(0, Number(row.price) || 0),
        available: typeof row.available === 'boolean' ? row.available : true,
      };
    });
}

type CatalogSubTab = 'items' | 'stock' | 'delivery';

interface OwnerCatalogScreenProps {
  plantId?: string;
  items: CatalogItem[];
  loading?: boolean;
  onChangeItems: (next: CatalogItem[]) => void;
  onPersistCatalog?: (next: CatalogItem[]) => void | Promise<void>;
  serviceAreas?: string[];
  deliveryConfig?: DeliveryPricingConfig;
  onChangeDeliveryConfig?: (next: DeliveryPricingConfig) => void;
  onPersistDeliveryConfig?: (next: DeliveryPricingConfig) => void | Promise<void>;
  bottleInventory?: BottleInventoryState;
  onChangeBottleInventory?: (next: BottleInventoryState) => void;
  onPersistInventory?: (next: BottleInventoryState) => void | Promise<void>;
  customerCustodyBottles?: number;
}

const numericInputProps =
  Platform.OS === 'web'
    ? ({ inputMode: 'numeric' } as const)
    : ({ keyboardType: 'number-pad' } as const);

export function OwnerCatalogScreen({
  plantId,
  items,
  loading = false,
  onChangeItems,
  onPersistCatalog,
  serviceAreas = [],
  deliveryConfig,
  onChangeDeliveryConfig,
  onPersistDeliveryConfig,
  bottleInventory,
  onChangeBottleInventory,
  onPersistInventory,
  customerCustodyBottles = 0,
}: OwnerCatalogScreenProps) {
  const normalizedItems = useMemo(
    () => normalizeOwnerCatalogArray(items),
    [items]
  );

  const [subTab, setSubTab] = useState<CatalogSubTab>('items');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [savingSection, setSavingSection] = useState<CatalogSubTab | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [selectedSize, setSelectedSize] = useState<BottleSizeOption>('19L');
  const [packType, setPackType] = useState<PackModeOption>('single');
  const [quantityText, setQuantityText] = useState<string>('1');
  const [customTitle, setCustomTitle] = useState<string>('19L Bottle');
  const [priceText, setPriceText] = useState<string>('');

  const [localInventory, setLocalInventory] = useState<BottleInventoryState>(
    bottleInventory ?? INITIAL_BOTTLE_INVENTORY
  );

  useEffect(() => {
    if (bottleInventory) {
      setLocalInventory({
        filledAtShop: Math.max(0, Number(bottleInventory.filledAtShop) || 0),
        emptyAtShop: Math.max(0, Number(bottleInventory.emptyAtShop) || 0),
      });
    }
  }, [bottleInventory?.filledAtShop, bottleInventory?.emptyAtShop]);

  const activeInventory: BottleInventoryState = {
    filledAtShop: bottleInventory?.filledAtShop ?? localInventory.filledAtShop,
    emptyAtShop: bottleInventory?.emptyAtShop ?? localInventory.emptyAtShop,
  };

  const showSavedBanner = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => {
      setSavedNotice((prev) => (prev === msg ? null : prev));
    }, 2200);
  };

  const runPersist = async (
    section: CatalogSubTab,
    fn?: () => void | Promise<void>,
    successMsg = 'Saved'
  ) => {
    if (!fn) {
      showSavedBanner(successMsg);
      return;
    }
    try {
      setSavingSection(section);
      await fn();
      showSavedBanner(successMsg);
    } catch (err: any) {
      Alert.alert(
        'Save Failed',
        err?.message || 'Could not save changes to database.'
      );
    } finally {
      setSavingSection(null);
    }
  };

  const commitItems = async (nextRaw: CatalogItem[], showBanner = false) => {
    const nextArray = normalizeOwnerCatalogArray(nextRaw);
    onChangeItems(nextArray);

    if (onPersistCatalog) {
      await runPersist(
        'items',
        () => onPersistCatalog(nextArray),
        showBanner ? 'Catalog saved' : 'Updated'
      );
    } else if (showBanner) {
      showSavedBanner('Catalog updated');
    }
  };

  const commitInventory = async (
    next: BottleInventoryState,
    showBanner = false
  ) => {
    const clean: BottleInventoryState = {
      filledAtShop: Math.max(0, Number(next.filledAtShop) || 0),
      emptyAtShop: Math.max(0, Number(next.emptyAtShop) || 0),
    };
    setLocalInventory(clean);
    onChangeBottleInventory?.(clean);
    if (onPersistInventory) {
      await runPersist(
        'stock',
        () => onPersistInventory(clean),
        showBanner ? 'Bottle stock saved' : 'Updated'
      );
    } else if (showBanner) {
      showSavedBanner('Bottle stock updated');
    }
  };

  const totalPlantBottles =
    activeInventory.filledAtShop +
    activeInventory.emptyAtShop +
    Math.max(0, customerCustodyBottles);

  const [localDelivery, setLocalDelivery] = useState<DeliveryPricingConfig>({
    mode: deliveryConfig?.mode ?? 'free',
    flatFee: deliveryConfig?.flatFee ?? 0,
    zoneFees: deliveryConfig?.zoneFees ?? {},
  });

  useEffect(() => {
    if (deliveryConfig) {
      setLocalDelivery({
        mode: deliveryConfig.mode,
        flatFee: deliveryConfig.flatFee ?? 0,
        zoneFees: deliveryConfig.zoneFees ?? {},
      });
    }
  }, [deliveryConfig?.mode, deliveryConfig?.flatFee, deliveryConfig?.zoneFees]);

  const activeDelivery: DeliveryPricingConfig = {
    mode: deliveryConfig?.mode ?? localDelivery.mode,
    flatFee: deliveryConfig?.flatFee ?? localDelivery.flatFee ?? 0,
    zoneFees: deliveryConfig?.zoneFees ?? localDelivery.zoneFees ?? {},
  };

  const commitDelivery = async (
    next: DeliveryPricingConfig,
    showBanner = false
  ) => {
    setLocalDelivery(next);
    onChangeDeliveryConfig?.(next);
    if (onPersistDeliveryConfig) {
      await runPersist(
        'delivery',
        () => onPersistDeliveryConfig(next),
        showBanner ? 'Delivery fee saved' : 'Updated'
      );
    } else if (showBanner) {
      showSavedBanner('Delivery fee updated');
    }
  };

  const handleZoneFeeChange = (area: string, rawText: string) => {
    const numeric = Number(rawText.replace(/[^0-9]/g, '')) || 0;
    void commitDelivery({
      ...activeDelivery,
      zoneFees: {
        ...activeDelivery.zoneFees,
        [area]: numeric,
      },
    });
  };

  const handleSelectSize = (size: BottleSizeOption) => {
    setSelectedSize(size);
    const qty = packType === 'single' ? 1 : Math.max(2, Number(quantityText) || 2);
    setQuantityText(String(qty));
    setCustomTitle(
      packType === 'single' ? `${size} Bottle` : `${size} Pack of ${qty}`
    );
  };

  const handleSelectPackType = (mode: PackModeOption) => {
    setPackType(mode);
    if (mode === 'single') {
      setQuantityText('1');
      setCustomTitle(`${selectedSize} Bottle`);
    } else {
      const nextQty = Math.max(2, Number(quantityText) || 2);
      setQuantityText(String(nextQty));
      setCustomTitle(`${selectedSize} Pack of ${nextQty}`);
    }
  };

  const openAddModal = () => {
    setSelectedSize('19L');
    setPackType('single');
    setQuantityText('1');
    setCustomTitle('19L Bottle');
    setPriceText('');
    setAddModalOpen(true);
  };

  const handleAddItem = async () => {
    const parsedPrice = Number(priceText.replace(/[^0-9]/g, '')) || 0;
    if (parsedPrice <= 0) {
      Alert.alert(
        'Price Required',
        'Enter a price greater than Rs. 0 before saving.'
      );
      return;
    }

    const parsedQty =
      packType === 'single'
        ? 1
        : Math.max(2, Number(quantityText.replace(/[^0-9]/g, '')) || 2);
    const cleanTitle =
      customTitle.trim() ||
      (packType === 'single'
        ? `${selectedSize} Bottle`
        : `${selectedSize} Pack of ${parsedQty}`);

    const newItem: CatalogItem = {
      id: `pending-${Date.now()}`,
      plantId,
      sizeLabel: selectedSize,
      packType,
      quantity: parsedQty,
      title: cleanTitle,
      price: parsedPrice,
      available: true,
    };

    await commitItems([...normalizedItems, newItem], true);
    setAddModalOpen(false);
  };

  const handleUpdatePrice = (id: string, nextVal: string) => {
    const numeric = Number(nextVal.replace(/[^0-9]/g, '')) || 0;
    void commitItems(
      normalizedItems.map((it) =>
        it.id === id ? { ...it, price: numeric } : it
      )
    );
  };

  const handleToggleAvailable = (id: string, available: boolean) => {
    void commitItems(
      normalizedItems.map((it) =>
        it.id === id ? { ...it, available } : it
      )
    );
  };

  const handleRemoveItem = (id: string) => {
    void commitItems(
      normalizedItems.filter((it) => it.id !== id),
      true
    );
  };

  return (
    <View style={{ gap: 14, paddingBottom: 24 }}>
      {/* Clean 3-Option Segmented Bar */}
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: '#E2E8F0',
          borderRadius: 14,
          padding: 4,
          gap: 4,
        }}
      >
        {(
          [
            { id: 'items', label: `Catalog (${normalizedItems.length})` },
            { id: 'stock', label: 'Bottle Stock' },
            { id: 'delivery', label: 'Delivery Fee' },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              onPress={() => setSubTab(tab.id)}
              activeOpacity={0.85}
              style={{
                flex: 1,
                paddingVertical: 9,
                borderRadius: 11,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: active ? '#FFFFFF' : 'transparent',
              }}
            >
              <Text
                style={{
                  fontFamily: active
                    ? 'PlusJakartaSans_700Bold'
                    : 'Inter_600SemiBold',
                  fontSize: 12,
                  color: active
                    ? OWNER_THEME.primaryDark
                    : OWNER_THEME.textMuted,
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {savedNotice ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: '#DCFCE7',
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 8,
          }}
        >
          <Check size={15} color="#15803D" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 12,
              color: '#15803D',
            }}
          >
            {savedNotice}
          </Text>
        </View>
      ) : null}

      {/* TAB 1: MY CATALOG */}
      {subTab === 'items' ? (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={openAddModal}
              activeOpacity={0.88}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: OWNER_THEME.primary,
                paddingVertical: 12,
                borderRadius: 14,
              }}
            >
              <Plus size={17} color="#FFFFFF" />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Add Bottle / Pack
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => void commitItems(normalizedItems, true)}
              disabled={savingSection === 'items'}
              activeOpacity={0.88}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                backgroundColor: '#059669',
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderRadius: 14,
              }}
            >
              {savingSection === 'items' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Check size={16} color="#FFFFFF" />
              )}
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Save
              </Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <ActivityIndicator size="small" color={OWNER_THEME.primary} />
            </View>
          ) : normalizedItems.length === 0 ? (
            <View
              style={{
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 18,
                padding: 20,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                No catalog items in database yet. Tap &ldquo;Add Bottle / Pack&rdquo; above.
              </Text>
            </View>
          ) : (
            normalizedItems.map((item) => {
              const itemImage =
                BOTTLE_SIZE_IMAGES[item.sizeLabel] ?? BOTTLE_SIZE_IMAGES['19L'];

              return (
                <View
                  key={item.id}
                  style={{
                    backgroundColor: OWNER_THEME.cardBg,
                    borderRadius: 18,
                    padding: 14,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <Image
                      source={itemImage}
                      resizeMode="cover"
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 12,
                        backgroundColor: '#F8FAFC',
                      }}
                    />

                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 14.5,
                          color: OWNER_THEME.textBody,
                        }}
                      >
                        {item.title}
                      </Text>
                      <Text
                        style={{
                          fontFamily: 'Inter_500Medium',
                          fontSize: 12,
                          color: OWNER_THEME.textMuted,
                          marginTop: 2,
                        }}
                      >
                        {item.sizeLabel} •{' '}
                        {item.packType === 'single'
                          ? 'Single Bottle'
                          : `Pack of ${item.quantity}`}
                      </Text>
                    </View>

                    <Switch
                      value={item.available}
                      onValueChange={(val) => handleToggleAvailable(item.id, val)}
                      trackColor={{ false: '#CBD5E1', true: OWNER_THEME.primary }}
                    />
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: OWNER_THEME.borderCard,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Inter_600SemiBold',
                          fontSize: 12.5,
                          color: OWNER_THEME.textMuted,
                        }}
                      >
                        Price (Rs.)
                      </Text>
                      <TextInput
                        value={String(item.price)}
                        onChangeText={(val) => handleUpdatePrice(item.id, val)}
                        {...numericInputProps}
                        style={{
                          width: 84,
                          height: 36,
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1,
                          borderColor: OWNER_THEME.borderInput,
                          borderRadius: 10,
                          paddingHorizontal: 10,
                          textAlign: 'center',
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 13.5,
                          color: OWNER_THEME.textBody,
                        }}
                      />
                    </View>

                    <TouchableOpacity
                      onPress={() => handleRemoveItem(item.id)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: '#FEF2F2',
                      }}
                    >
                      <Trash2 size={14} color="#DC2626" />
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: '#DC2626',
                        }}
                      >
                        Delete
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : null}

      {/* TAB 2: BOTTLE STOCK */}
      {subTab === 'stock' ? (
        <View style={{ gap: 12 }}>
          <View
            style={{
              backgroundColor: OWNER_THEME.pillBlueBg,
              borderRadius: 18,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderAccent,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12.5,
                  color: OWNER_THEME.primaryDark,
                }}
              >
                Total Plant Bottles
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: OWNER_THEME.textMuted,
                  marginTop: 2,
                }}
              >
                Shop + Customers combined
              </Text>
            </View>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 22,
                color: OWNER_THEME.primaryDark,
              }}
            >
              {totalPlantBottles}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: OWNER_THEME.cardBg,
              borderRadius: 18,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                Filled Bottles at Shop
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 12,
                  color: OWNER_THEME.textMuted,
                  marginTop: 2,
                }}
              >
                Tap box to type count
              </Text>
            </View>

            <TextInput
              value={String(activeInventory.filledAtShop)}
              onChangeText={(txt) =>
                void commitInventory({
                  ...activeInventory,
                  filledAtShop: Number(txt.replace(/[^0-9]/g, '')) || 0,
                })
              }
              {...numericInputProps}
              selectTextOnFocus
              style={{
                width: 88,
                height: 42,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                borderRadius: 12,
                paddingHorizontal: 10,
                textAlign: 'center',
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 16,
                color: OWNER_THEME.primaryDark,
              }}
            />
          </View>

          <View
            style={{
              backgroundColor: OWNER_THEME.cardBg,
              borderRadius: 18,
              padding: 16,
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
                gap: 12,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Empty Bottles at Shop
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 12,
                    color: OWNER_THEME.textMuted,
                    marginTop: 2,
                  }}
                >
                  Tap box to type count
                </Text>
              </View>

              <TextInput
                value={String(activeInventory.emptyAtShop)}
                onChangeText={(txt) =>
                  void commitInventory({
                    ...activeInventory,
                    emptyAtShop: Number(txt.replace(/[^0-9]/g, '')) || 0,
                  })
                }
                {...numericInputProps}
                selectTextOnFocus
                style={{
                  width: 88,
                  height: 42,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  borderRadius: 12,
                  paddingHorizontal: 10,
                  textAlign: 'center',
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              />
            </View>

            {activeInventory.emptyAtShop > 0 ? (
              <TouchableOpacity
                onPress={() =>
                  void commitInventory(
                    {
                      filledAtShop:
                        activeInventory.filledAtShop +
                        activeInventory.emptyAtShop,
                      emptyAtShop: 0,
                    },
                    true
                  )
                }
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 10,
                  borderRadius: 12,
                  backgroundColor: OWNER_THEME.pillBlueBg,
                }}
              >
                <RefreshCw size={14} color={OWNER_THEME.primaryDark} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12.5,
                    color: OWNER_THEME.primaryDark,
                  }}
                >
                  Move All {activeInventory.emptyAtShop} Empties to Filled
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={() => void commitInventory(activeInventory, true)}
            disabled={savingSection === 'stock'}
            activeOpacity={0.88}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              backgroundColor: OWNER_THEME.primary,
              paddingVertical: 12,
              borderRadius: 14,
            }}
          >
            {savingSection === 'stock' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Check size={16} color="#FFFFFF" />
            )}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13.5,
                color: '#FFFFFF',
              }}
            >
              Save Bottle Stock
            </Text>
          </TouchableOpacity>

          <View
            style={{
              backgroundColor: OWNER_THEME.cardBg,
              borderRadius: 18,
              padding: 16,
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: OWNER_THEME.textBody,
                }}
              >
                At Customers’ Homes
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 12,
                  color: OWNER_THEME.textMuted,
                  marginTop: 2,
                }}
              >
                Tracked automatically from Khata
              </Text>
            </View>

            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 18,
                color: '#059669',
              }}
            >
              {customerCustodyBottles}
            </Text>
          </View>
        </View>
      ) : null}

      {/* TAB 3: DELIVERY FEE */}
      {subTab === 'delivery' ? (
        <View
          style={{
            backgroundColor: OWNER_THEME.cardBg,
            borderRadius: 20,
            padding: 16,
            borderWidth: 1,
            borderColor: OWNER_THEME.borderCard,
            gap: 14,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 15,
              color: OWNER_THEME.textBody,
            }}
          >
            Delivery Charge Type
          </Text>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(
              [
                { id: 'free', label: 'Free' },
                { id: 'flat', label: 'Flat Fee' },
                { id: 'custom', label: 'By Area' },
              ] as const
            ).map((modeOpt) => {
              const active = activeDelivery.mode === modeOpt.id;
              return (
                <TouchableOpacity
                  key={modeOpt.id}
                  onPress={() =>
                    void commitDelivery({ ...activeDelivery, mode: modeOpt.id })
                  }
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 12,
                    alignItems: 'center',
                    backgroundColor: active ? OWNER_THEME.primary : '#FFFFFF',
                    borderWidth: 1,
                    borderColor: active
                      ? OWNER_THEME.primary
                      : OWNER_THEME.borderInput,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 12.5,
                      color: active ? '#FFFFFF' : OWNER_THEME.textBody,
                    }}
                  >
                    {modeOpt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {activeDelivery.mode === 'flat' ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: OWNER_THEME.rowBg,
                padding: 12,
                borderRadius: 12,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 13,
                  color: OWNER_THEME.textBody,
                }}
              >
                Fee per Order (Rs.)
              </Text>
              <TextInput
                value={String(activeDelivery.flatFee)}
                onChangeText={(txt) =>
                  void commitDelivery({
                    ...activeDelivery,
                    flatFee: Number(txt.replace(/[^0-9]/g, '')) || 0,
                  })
                }
                {...numericInputProps}
                selectTextOnFocus
                style={{
                  width: 84,
                  height: 38,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  borderRadius: 10,
                  paddingHorizontal: 10,
                  textAlign: 'center',
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: OWNER_THEME.textBody,
                }}
              />
            </View>
          ) : null}

          {activeDelivery.mode === 'custom' ? (
            <View style={{ gap: 8 }}>
              {serviceAreas.length === 0 ? (
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 12.5,
                    color: OWNER_THEME.textMuted,
                  }}
                >
                  Add delivery areas in Plant Settings first.
                </Text>
              ) : (
                serviceAreas.map((area) => {
                  const feeVal =
                    activeDelivery.zoneFees[area] ?? activeDelivery.flatFee ?? 0;
                  return (
                    <View
                      key={area}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        backgroundColor: OWNER_THEME.rowBg,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                        borderRadius: 12,
                        gap: 10,
                      }}
                    >
                      <Text
                        style={{
                          flex: 1,
                          fontFamily: 'Inter_600SemiBold',
                          fontSize: 13,
                          color: OWNER_THEME.textBody,
                        }}
                      >
                        {area}
                      </Text>

                      <TextInput
                        value={String(feeVal)}
                        onChangeText={(txt) => handleZoneFeeChange(area, txt)}
                        {...numericInputProps}
                        selectTextOnFocus
                        style={{
                          width: 80,
                          height: 36,
                          backgroundColor: '#FFFFFF',
                          borderWidth: 1,
                          borderColor: OWNER_THEME.borderInput,
                          borderRadius: 9,
                          paddingHorizontal: 10,
                          textAlign: 'center',
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 13,
                          color: OWNER_THEME.textBody,
                        }}
                      />
                    </View>
                  );
                })
              )}
            </View>
          ) : null}

          {activeDelivery.mode === 'free' ? (
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12.5,
                color: OWNER_THEME.primaryDark,
              }}
            >
              All orders have Rs. 0 delivery charge.
            </Text>
          ) : null}

          <TouchableOpacity
            onPress={() => void commitDelivery(activeDelivery, true)}
            disabled={savingSection === 'delivery'}
            activeOpacity={0.88}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              backgroundColor: OWNER_THEME.primary,
              paddingVertical: 11,
              borderRadius: 12,
            }}
          >
            {savingSection === 'delivery' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Check size={15} color="#FFFFFF" />
            )}
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 13,
                color: '#FFFFFF',
              }}
            >
              Save Delivery Fee
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Add Catalog Item Modal */}
      <Modal
        visible={addModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.52)',
            justifyContent: 'center',
            padding: 18,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 22,
              padding: 16,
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
                Add Catalog Item
              </Text>
              <TouchableOpacity
                onPress={() => setAddModalOpen(false)}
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

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {BOTTLE_SIZES.map((sz) => {
                const active = selectedSize === sz;
                return (
                  <TouchableOpacity
                    key={sz}
                    onPress={() => handleSelectSize(sz)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 10,
                      backgroundColor: active
                        ? OWNER_THEME.primary
                        : OWNER_THEME.rowBg,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12,
                        color: active ? '#FFFFFF' : OWNER_THEME.textBody,
                      }}
                    >
                      {sz}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => handleSelectPackType('single')}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: 'center',
                  backgroundColor:
                    packType === 'single'
                      ? OWNER_THEME.primary
                      : OWNER_THEME.rowBg,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12.5,
                    color:
                      packType === 'single' ? '#FFFFFF' : OWNER_THEME.textBody,
                  }}
                >
                  Single Bottle
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleSelectPackType('pack')}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 11,
                  alignItems: 'center',
                  backgroundColor:
                    packType === 'pack'
                      ? OWNER_THEME.primary
                      : OWNER_THEME.rowBg,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12.5,
                    color:
                      packType === 'pack' ? '#FFFFFF' : OWNER_THEME.textBody,
                  }}
                >
                  Pack / Set
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              value={customTitle}
              onChangeText={setCustomTitle}
              placeholder="Item Title"
              placeholderTextColor="#94A3B8"
              style={{
                height: 42,
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: OWNER_THEME.borderInput,
                borderRadius: 12,
                paddingHorizontal: 12,
                fontFamily: 'Inter_500Medium',
                fontSize: 13.5,
                color: OWNER_THEME.textBody,
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              {packType === 'pack' ? (
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: OWNER_THEME.textMuted,
                      marginBottom: 4,
                    }}
                  >
                    Bottles in Pack
                  </Text>
                  <TextInput
                    value={quantityText}
                    onChangeText={setQuantityText}
                    {...numericInputProps}
                    selectTextOnFocus
                    style={{
                      height: 42,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderInput,
                      borderRadius: 12,
                      paddingHorizontal: 12,
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 14,
                      color: OWNER_THEME.textBody,
                    }}
                  />
                </View>
              ) : null}

              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 11.5,
                    color: OWNER_THEME.textMuted,
                    marginBottom: 4,
                  }}
                >
                  Price (Rs.)
                </Text>
                <TextInput
                  value={priceText}
                  onChangeText={setPriceText}
                  placeholder="Enter price"
                  placeholderTextColor="#94A3B8"
                  {...numericInputProps}
                  selectTextOnFocus
                  style={{
                    height: 42,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    borderRadius: 12,
                    paddingHorizontal: 12,
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: OWNER_THEME.textBody,
                  }}
                />
              </View>
            </View>

            <TouchableOpacity
              onPress={() => void handleAddItem()}
              disabled={savingSection === 'items'}
              style={{
                paddingVertical: 12,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: OWNER_THEME.primary,
                marginTop: 4,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: '#FFFFFF',
                }}
              >
                Save Item
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
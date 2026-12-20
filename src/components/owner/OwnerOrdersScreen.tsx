import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
  Switch,
} from 'react-native';
import {
  MapPin,
  Phone,
  Plus,
  X,
  Store,
  Home,
  UserCheck,
  RotateCcw,
} from 'lucide-react-native';

import { DeliveryPricingConfig } from '../owner/ownerTypes';
import { OWNER_THEME } from '../owner/ownerTheme';
import { PlantRiderItem } from '../owner/OwnerRidersScreen';

export type OrderStage =
  | 'incoming'
  | 'accepted'
  | 'dispatched'
  | 'delivered';

export type OrderFulfillmentType = 'delivery' | 'shop_pickup';

export interface OwnerOrder {
  id: string;
  orderNumber?: string;
  customerName: string;
  phone: string;
  fulfillmentType?: OrderFulfillmentType;
  zone: string;
  addressDetail: string;
  itemsSummary?: string;
  totalAmount?: number;
  bottles: number;
  emptyReturned?: number;
  floorLabel: string;
  hasLift: boolean;
  paymentType: 'COD' | 'Khata';
  stage: 'incoming' | 'accepted' | 'dispatched' | 'delivered';
  riderName?: string;
  placedAt: string;
}

export interface NewManualOrderInput {
  customerName: string;
  phone: string;
  fulfillmentType: OrderFulfillmentType;
  zone: string;
  addressDetail: string;
  bottles: number;
  floorLabel: string;
  hasLift: boolean;
  paymentType: 'COD' | 'Khata';
  instantCompleteShopPickup?: boolean;
  emptyReturned?: number;
}

export function calculateDeliveryFee(
  config: DeliveryPricingConfig | undefined,
  bottles: number,
  subtotal: number,
  zone?: string,
  fulfillmentType: OrderFulfillmentType = 'delivery'
): number {
  if (
    fulfillmentType === 'shop_pickup' ||
    !config ||
    config.mode === 'free' ||
    subtotal <= 0 ||
    bottles <= 0
  ) {
    return 0;
  }

  if (config.mode === 'flat') {
    return Math.max(0, config.flatFee || 0);
  }

  if (zone && config.zoneFees && typeof config.zoneFees[zone] === 'number') {
    return Math.max(0, config.zoneFees[zone]);
  }
  return Math.max(0, config.flatFee || 0);
}

interface OwnerOrdersScreenProps {
  orders: OwnerOrder[];
  rate19L: number;
  serviceAreas?: string[];
  riders?: PlantRiderItem[];
  deliveryConfig?: DeliveryPricingConfig;
  onAcceptOrder: (id: string) => void;
  onDispatchOrder: (id: string, riderName?: string) => void;
  onDeliverOrder: (id: string, emptyReturned?: number) => void;
  onCreateManualOrder?: (input: NewManualOrderInput) => void;
  onPersistManualOrder?: (input: NewManualOrderInput) => void | Promise<void>;
  onPersistDispatchOrder?: (id: string, riderName?: string) => void | Promise<void>;
  onPersistDeliverOrder?: (id: string, emptyReturned?: number) => void | Promise<void>;
}

const FILTER_OPTIONS: { id: OrderStage; label: string }[] = [
  { id: 'incoming', label: 'Incoming' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'dispatched', label: 'Dispatched' },
  { id: 'delivered', label: 'Delivered' },
];

const FLOOR_OPTIONS = ['Ground', '1st Floor', '2nd Floor', '3rd Floor', '4th+'];

export function OwnerOrdersScreen({
  orders,
  rate19L,
  serviceAreas = [],
  riders = [],
  deliveryConfig,
  onAcceptOrder,
  onDispatchOrder,
  onDeliverOrder,
  onCreateManualOrder,
  onPersistManualOrder,
  onPersistDispatchOrder,
  onPersistDeliverOrder,
}: OwnerOrdersScreenProps) {
  const [selectedStage, setSelectedStage] = useState<OrderStage>('incoming');

  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [fulfillmentType, setFulfillmentType] =
    useState<OrderFulfillmentType>('shop_pickup');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedZone, setSelectedZone] = useState(
    serviceAreas[0] || 'Shop Counter'
  );
  const [addressDetail, setAddressDetail] = useState('');
  const [bottlesCount, setBottlesCount] = useState(1);
  const [floorLabel, setFloorLabel] = useState('Ground');
  const [hasLift, setHasLift] = useState(true);
  const [paymentType, setPaymentType] = useState<'COD' | 'Khata'>('COD');
  const [shopEmptyReturned, setShopEmptyReturned] = useState(1);

  const [dispatchOrderTarget, setDispatchOrderTarget] =
    useState<OwnerOrder | null>(null);
  const activeRiders = riders.filter((r) => r.active);
  const [chosenRiderName, setChosenRiderName] = useState<string>(
    activeRiders[0]?.name || ''
  );

  const [deliverOrderTarget, setDeliverOrderTarget] =
    useState<OwnerOrder | null>(null);
  const [emptyReturnedCount, setEmptyReturnedCount] = useState<number>(0);

  const filteredOrders = orders.filter((o) => o.stage === selectedStage);

  const openNewOrderModal = () => {
    setFulfillmentType('shop_pickup');
    setCustomerName('');
    setPhone('');
    setSelectedZone(serviceAreas[0] || 'Main Area');
    setAddressDetail('');
    setBottlesCount(1);
    setShopEmptyReturned(1);
    setFloorLabel('Ground');
    setHasLift(true);
    setPaymentType('COD');
    setNewOrderOpen(true);
  };

  const handleSaveManualOrder = (instantComplete: boolean) => {
    const cleanName =
      customerName.trim() ||
      (fulfillmentType === 'shop_pickup'
        ? 'Walk-in Customer'
        : 'Phone Customer');

    const payload: NewManualOrderInput = {
      customerName: cleanName,
      phone: phone.trim() || 'Walk-in',
      fulfillmentType,
      zone:
        fulfillmentType === 'shop_pickup'
          ? 'Shop Counter'
          : selectedZone || serviceAreas[0] || 'Local Area',
      addressDetail:
        fulfillmentType === 'shop_pickup'
          ? 'Picked up at RO Plant'
          : addressDetail.trim() || 'Phone Order Address',
      bottles: Math.max(1, bottlesCount),
      floorLabel: fulfillmentType === 'shop_pickup' ? 'Ground' : floorLabel,
      hasLift: fulfillmentType === 'shop_pickup' ? true : hasLift,
      paymentType,
      instantCompleteShopPickup: instantComplete,
      emptyReturned: instantComplete ? Math.max(0, shopEmptyReturned) : undefined,
    };

    onCreateManualOrder?.(payload);
    void onPersistManualOrder?.(payload);

    setNewOrderOpen(false);
    setSelectedStage(instantComplete ? 'delivered' : 'accepted');
  };

  const triggerDispatch = (orderId: string, riderName?: string) => {
    const resolvedRider = riderName || activeRiders[0]?.name || 'Rider';
    onDispatchOrder(orderId, resolvedRider);
    void onPersistDispatchOrder?.(orderId, resolvedRider);
  };

  const triggerDeliver = (orderId: string, empties?: number) => {
    onDeliverOrder(orderId, empties);
    void onPersistDeliverOrder?.(orderId, empties);
  };

  const openDispatchModal = (order: OwnerOrder) => {
    if (activeRiders.length <= 1) {
      triggerDispatch(order.id, activeRiders[0]?.name || 'Rider');
      return;
    }
    setChosenRiderName(activeRiders[0]?.name || '');
    setDispatchOrderTarget(order);
  };

  const openDeliverModal = (order: OwnerOrder) => {
    setDeliverOrderTarget(order);
    setEmptyReturnedCount(order.bottles);
  };

  const modalSubtotal = bottlesCount * (rate19L || 120);
  const modalDeliveryFee = calculateDeliveryFee(
    deliveryConfig,
    bottlesCount,
    modalSubtotal,
    selectedZone,
    fulfillmentType
  );
  const modalGrandTotal = modalSubtotal + modalDeliveryFee;

  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 16,
            color: OWNER_THEME.textBody,
          }}
        >
          Orders Queue
        </Text>

        {onCreateManualOrder ? (
          <TouchableOpacity
            onPress={openNewOrderModal}
            activeOpacity={0.88}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: OWNER_THEME.primary,
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 999,
              gap: 5,
            }}
          >
            <Plus size={14} color="#FFFFFF" />
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11.5,
                color: '#FFFFFF',
              }}
            >
              Shop / Phone Order
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7 }}>
        {FILTER_OPTIONS.map((opt) => {
          const active = selectedStage === opt.id;
          const count = orders.filter((o) => o.stage === opt.id).length;
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => setSelectedStage(opt.id)}
              style={{
                paddingHorizontal: 11,
                paddingVertical: 7,
                borderRadius: 10,
                borderWidth: 1,
                borderColor: active
                  ? OWNER_THEME.primary
                  : OWNER_THEME.borderInput,
                backgroundColor: active ? OWNER_THEME.primary : '#FFFFFF',
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 11.5,
                  color: active ? '#FFFFFF' : OWNER_THEME.textBody,
                }}
              >
                {opt.label} ({count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {filteredOrders.length === 0 ? (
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
              fontSize: 13,
              color: OWNER_THEME.textMuted,
            }}
          >
            No orders in {selectedStage}.
          </Text>
        </View>
      ) : (
        filteredOrders.map((order) => {
          const isShopPickup = order.fulfillmentType === 'shop_pickup';
          const normalizedFulfillment: OrderFulfillmentType = isShopPickup
            ? 'shop_pickup'
            : 'delivery';
          const unitRate = rate19L || 120;
          const subtotal = order.bottles * unitRate;
          const deliveryFee = calculateDeliveryFee(
            deliveryConfig,
            order.bottles,
            subtotal,
            order.zone,
            normalizedFulfillment
          );
          const totalAmount =
            typeof order.totalAmount === 'number' && order.totalAmount > 0
              ? order.totalAmount
              : subtotal + deliveryFee;

          return (
            <View
              key={order.id}
              style={{
                backgroundColor: OWNER_THEME.cardBg,
                borderRadius: 20,
                padding: 15,
                borderWidth: 1,
                borderColor:
                  order.stage === 'incoming'
                    ? OWNER_THEME.borderAccent
                    : OWNER_THEME.borderCard,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginBottom: 6,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 11.5,
                    color: OWNER_THEME.primary,
                  }}
                >
                  {order.orderNumber || order.id}
                  {order.placedAt ? ` • ${order.placedAt}` : ''}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: isShopPickup ? '#ECFDF5' : '#F0F9FF',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 10,
                        color: isShopPickup ? '#047857' : OWNER_THEME.primary,
                      }}
                    >
                      {isShopPickup ? 'Shop Pickup' : 'Home Delivery'}
                    </Text>
                  </View>

                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 3,
                      borderRadius: 999,
                      backgroundColor: OWNER_THEME.pillBlueBg,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 10.5,
                        color: OWNER_THEME.primaryDark,
                        textTransform: 'capitalize',
                      }}
                    >
                      {order.stage}
                    </Text>
                  </View>
                </View>
              </View>

              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 15,
                  color: OWNER_THEME.textBody,
                }}
              >
                {order.customerName}
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginTop: 4,
                }}
              >
                {isShopPickup ? (
                  <Store size={13} color="#059669" />
                ) : (
                  <MapPin size={13} color={OWNER_THEME.primary} />
                )}
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12.5,
                    color: OWNER_THEME.textMuted,
                    marginLeft: 5,
                    flex: 1,
                  }}
                >
                  {order.zone}
                  {order.addressDetail ? ` • ${order.addressDetail}` : ''}
                </Text>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  gap: 6,
                  marginTop: 10,
                }}
              >
                <View
                  style={{
                    backgroundColor: OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: OWNER_THEME.textBody,
                    }}
                  >
                    {order.itemsSummary || `${order.bottles} × 19L`}
                  </Text>
                </View>

                {!isShopPickup ? (
                  <View
                    style={{
                      backgroundColor: OWNER_THEME.rowBg,
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderCard,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11.5,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      {order.floorLabel} • {order.hasLift ? 'Lift' : 'No Lift'}
                    </Text>
                  </View>
                ) : null}

                <View
                  style={{
                    backgroundColor: OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 11.5,
                      color: OWNER_THEME.primaryDark,
                    }}
                  >
                    Rs. {totalAmount} ({order.paymentType})
                  </Text>
                </View>

                <View
                  style={{
                    backgroundColor: OWNER_THEME.rowBg,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: 8,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 11,
                      color: OWNER_THEME.textMuted,
                    }}
                  >
                    {isShopPickup
                      ? 'Shop Counter'
                      : deliveryFee === 0
                      ? 'Free Delivery'
                      : `Del: Rs. ${deliveryFee}`}
                  </Text>
                </View>

                {order.riderName && !isShopPickup ? (
                  <View
                    style={{
                      backgroundColor: OWNER_THEME.pillBlueBg,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11,
                        color: OWNER_THEME.primaryDark,
                      }}
                    >
                      Rider: {order.riderName}
                    </Text>
                  </View>
                ) : null}

                {order.stage === 'delivered' &&
                typeof order.emptyReturned === 'number' ? (
                  <View
                    style={{
                      backgroundColor: '#ECFDF5',
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11,
                        color: '#047857',
                      }}
                    >
                      Empties Back: {order.emptyReturned}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: 8,
                  marginTop: 12,
                  paddingTop: 10,
                  borderTopWidth: 1,
                  borderTopColor: OWNER_THEME.borderCard,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <Phone size={13} color={OWNER_THEME.primary} />
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      color: OWNER_THEME.textBody,
                      marginLeft: 5,
                    }}
                  >
                    {order.phone || 'N/A'}
                  </Text>
                </View>

                {order.stage === 'incoming' ? (
                  <TouchableOpacity
                    onPress={() => onAcceptOrder(order.id)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: OWNER_THEME.primary,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12,
                        color: '#FFFFFF',
                      }}
                    >
                      Accept Order
                    </Text>
                  </TouchableOpacity>
                ) : null}

                {order.stage === 'accepted' ? (
                  isShopPickup ? (
                    <TouchableOpacity
                      onPress={() => openDeliverModal(order)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: '#059669',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: '#FFFFFF',
                        }}
                      >
                        Complete Shop Pickup
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      onPress={() => openDispatchModal(order)}
                      style={{
                        paddingHorizontal: 14,
                        paddingVertical: 8,
                        borderRadius: 10,
                        backgroundColor: OWNER_THEME.primary,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: '#FFFFFF',
                        }}
                      >
                        Dispatch Rider
                      </Text>
                    </TouchableOpacity>
                  )
                ) : null}

                {order.stage === 'dispatched' ? (
                  <TouchableOpacity
                    onPress={() => openDeliverModal(order)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                      borderRadius: 10,
                      backgroundColor: OWNER_THEME.primary,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12,
                        color: '#FFFFFF',
                      }}
                    >
                      Mark Delivered
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>
          );
        })
      )}

      {/* New Shop / Phone Order Modal */}
      <Modal
        visible={newOrderOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNewOrderOpen(false)}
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
              maxHeight: '88%',
              borderWidth: 1,
              borderColor: OWNER_THEME.borderCard,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 12,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16,
                  color: OWNER_THEME.textBody,
                }}
              >
                New Shop / Phone Order
              </Text>
              <TouchableOpacity
                onPress={() => setNewOrderOpen(false)}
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

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 11 }}
            >
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={() => setFulfillmentType('shop_pickup')}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderRadius: 12,
                    backgroundColor:
                      fulfillmentType === 'shop_pickup'
                        ? OWNER_THEME.primary
                        : '#FFFFFF',
                    borderWidth: 1,
                    borderColor:
                      fulfillmentType === 'shop_pickup'
                        ? OWNER_THEME.primary
                        : OWNER_THEME.borderInput,
                  }}
                >
                  <Store
                    size={14}
                    color={
                      fulfillmentType === 'shop_pickup'
                        ? '#FFFFFF'
                        : OWNER_THEME.textBody
                    }
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 12,
                      color:
                        fulfillmentType === 'shop_pickup'
                          ? '#FFFFFF'
                          : OWNER_THEME.textBody,
                    }}
                  >
                    Shop Walk-in
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setFulfillmentType('delivery')}
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    paddingVertical: 10,
                    paddingHorizontal: 8,
                    borderRadius: 12,
                    backgroundColor:
                      fulfillmentType === 'delivery'
                        ? OWNER_THEME.primary
                        : '#FFFFFF',
                    borderWidth: 1,
                    borderColor:
                      fulfillmentType === 'delivery'
                        ? OWNER_THEME.primary
                        : OWNER_THEME.borderInput,
                  }}
                >
                  <Home
                    size={14}
                    color={
                      fulfillmentType === 'delivery'
                        ? '#FFFFFF'
                        : OWNER_THEME.textBody
                    }
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 12,
                      color:
                        fulfillmentType === 'delivery'
                          ? '#FFFFFF'
                          : OWNER_THEME.textBody,
                    }}
                  >
                    Home Delivery
                  </Text>
                </TouchableOpacity>
              </View>

              <TextInput
                value={customerName}
                onChangeText={setCustomerName}
                placeholder={
                  fulfillmentType === 'shop_pickup'
                    ? 'Customer name (optional for walk-in)'
                    : 'Customer name'
                }
                placeholderTextColor="#94A3B8"
                textAlignVertical="center"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  borderRadius: 11,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13,
                  lineHeight: 18,
                  color: OWNER_THEME.textBody,
                }}
              />

              <TextInput
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="Phone number (e.g. 0300-1234567)"
                placeholderTextColor="#94A3B8"
                textAlignVertical="center"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderInput,
                  borderRadius: 11,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  fontFamily: 'Inter_500Medium',
                  fontSize: 13,
                  lineHeight: 18,
                  color: OWNER_THEME.textBody,
                }}
              />

              {fulfillmentType === 'delivery' ? (
                <>
                  {serviceAreas.length > 0 ? (
                    <View style={{ gap: 6 }}>
                      <Text
                        style={{
                          fontFamily: 'Inter_600SemiBold',
                          fontSize: 12,
                          color: OWNER_THEME.textBody,
                        }}
                      >
                        Select Area
                      </Text>
                      <View
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          gap: 6,
                        }}
                      >
                        {serviceAreas.map((area) => {
                          const active = selectedZone === area;
                          return (
                            <TouchableOpacity
                              key={area}
                              onPress={() => setSelectedZone(area)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: 9,
                                backgroundColor: active
                                  ? OWNER_THEME.primary
                                  : OWNER_THEME.rowBg,
                                borderWidth: 1,
                                borderColor: active
                                  ? OWNER_THEME.primary
                                  : OWNER_THEME.borderCard,
                              }}
                            >
                              <Text
                                style={{
                                  fontFamily: 'Inter_600SemiBold',
                                  fontSize: 11.5,
                                  color: active
                                    ? '#FFFFFF'
                                    : OWNER_THEME.textBody,
                                }}
                              >
                                {area}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  <TextInput
                    value={addressDetail}
                    onChangeText={setAddressDetail}
                    placeholder="Flat / House / Street details"
                    placeholderTextColor="#94A3B8"
                    textAlignVertical="center"
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderInput,
                      borderRadius: 11,
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      fontFamily: 'Inter_500Medium',
                      fontSize: 13,
                      lineHeight: 18,
                      color: OWNER_THEME.textBody,
                    }}
                  />

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {FLOOR_OPTIONS.map((fl) => {
                      const active = floorLabel === fl;
                      return (
                        <TouchableOpacity
                          key={fl}
                          onPress={() => setFloorLabel(fl)}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 5,
                            borderRadius: 8,
                            backgroundColor: active
                              ? OWNER_THEME.pillBlueBg
                              : '#FFFFFF',
                            borderWidth: 1,
                            borderColor: active
                              ? OWNER_THEME.primary
                              : OWNER_THEME.borderInput,
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 11,
                              color: active
                                ? OWNER_THEME.primaryDark
                                : OWNER_THEME.textBody,
                            }}
                          >
                            {fl}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      backgroundColor: OWNER_THEME.rowBg,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      borderRadius: 11,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 12.5,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      Building Has Lift
                    </Text>
                    <Switch
                      value={hasLift}
                      onValueChange={setHasLift}
                      trackColor={{
                        false: '#CBD5E1',
                        true: OWNER_THEME.primary,
                      }}
                    />
                  </View>
                </>
              ) : null}

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: OWNER_THEME.rowBg,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: OWNER_THEME.borderCard,
                  gap: 8,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  19L Bottles
                </Text>

                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    flexShrink: 0,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => {
                      const next = Math.max(1, bottlesCount - 1);
                      setBottlesCount(next);
                      setShopEmptyReturned(next);
                    }}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: OWNER_THEME.borderInput,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      -
                    </Text>
                  </TouchableOpacity>

                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15,
                      color: OWNER_THEME.textBody,
                      minWidth: 20,
                      textAlign: 'center',
                    }}
                  >
                    {bottlesCount}
                  </Text>

                  <TouchableOpacity
                    onPress={() => {
                      const next = bottlesCount + 1;
                      setBottlesCount(next);
                      setShopEmptyReturned(next);
                    }}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      backgroundColor: OWNER_THEME.primary,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15,
                        color: '#FFFFFF',
                      }}
                    >
                      +
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {fulfillmentType === 'shop_pickup' ? (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: OWNER_THEME.rowBg,
                    paddingHorizontal: 12,
                    paddingVertical: 9,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderCard,
                    gap: 8,
                  }}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12.5,
                      color: OWNER_THEME.textBody,
                    }}
                  >
                    Empties Returned
                  </Text>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      flexShrink: 0,
                    }}
                  >
                    <TouchableOpacity
                      onPress={() =>
                        setShopEmptyReturned((e) => Math.max(0, e - 1))
                      }
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        backgroundColor: '#FFFFFF',
                        borderWidth: 1,
                        borderColor: OWNER_THEME.borderInput,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 15,
                          color: OWNER_THEME.textBody,
                        }}
                      >
                        -
                      </Text>
                    </TouchableOpacity>

                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15,
                        color: OWNER_THEME.textBody,
                        minWidth: 20,
                        textAlign: 'center',
                      }}
                    >
                      {shopEmptyReturned}
                    </Text>

                    <TouchableOpacity
                      onPress={() => setShopEmptyReturned((e) => e + 1)}
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 8,
                        backgroundColor: OWNER_THEME.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 15,
                          color: '#FFFFFF',
                        }}
                      >
                        +
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['COD', 'Khata'] as const).map((pt) => {
                  const active = paymentType === pt;
                  return (
                    <TouchableOpacity
                      key={pt}
                      onPress={() => setPaymentType(pt)}
                      style={{
                        flex: 1,
                        paddingVertical: 8,
                        paddingHorizontal: 8,
                        borderRadius: 10,
                        alignItems: 'center',
                        backgroundColor: active
                          ? OWNER_THEME.primaryDark
                          : '#FFFFFF',
                        borderWidth: 1,
                        borderColor: active
                          ? OWNER_THEME.primaryDark
                          : OWNER_THEME.borderInput,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 12,
                          color: active ? '#FFFFFF' : OWNER_THEME.textBody,
                        }}
                      >
                        {pt === 'COD'
                          ? fulfillmentType === 'shop_pickup'
                            ? 'Cash Paid'
                            : 'Cash on Delivery'
                          : 'Add to Khata'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View
                style={{
                  backgroundColor: OWNER_THEME.pillBlueBg,
                  padding: 11,
                  borderRadius: 12,
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{
                    flex: 1,
                    fontFamily: 'Inter_600SemiBold',
                    fontSize: 12,
                    color: OWNER_THEME.primaryDark,
                  }}
                >
                  {fulfillmentType === 'shop_pickup'
                    ? 'Shop Pickup (Rs. 0 Del)'
                    : `Delivery: Rs. ${modalDeliveryFee}`}
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: OWNER_THEME.primaryDark,
                    flexShrink: 0,
                  }}
                >
                  Total: Rs. {modalGrandTotal}
                </Text>
              </View>

              {fulfillmentType === 'shop_pickup' ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                  <TouchableOpacity
                    onPress={() => handleSaveManualOrder(false)}
                    style={{
                      flex: 1,
                      paddingVertical: 11,
                      paddingHorizontal: 8,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#FFFFFF',
                      borderWidth: 1,
                      borderColor: OWNER_THEME.primary,
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12,
                        color: OWNER_THEME.primary,
                      }}
                    >
                      Queue Pickup
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => handleSaveManualOrder(true)}
                    style={{
                      flex: 1.2,
                      paddingVertical: 11,
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: '#059669',
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 12,
                        color: '#FFFFFF',
                      }}
                    >
                      Complete Order
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => handleSaveManualOrder(false)}
                  style={{
                    marginTop: 4,
                    paddingVertical: 12,
                    borderRadius: 12,
                    alignItems: 'center',
                    backgroundColor: OWNER_THEME.primary,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13,
                      color: '#FFFFFF',
                    }}
                  >
                    Add to Accepted Orders
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Dispatch Rider Modal */}
      <Modal
        visible={Boolean(dispatchOrderTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDispatchOrderTarget(null)}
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
              borderRadius: 20,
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
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <UserCheck size={17} color={OWNER_THEME.primary} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Assign Rider for Dispatch
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDispatchOrderTarget(null)}>
                <X size={16} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            {dispatchOrderTarget ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12,
                  color: OWNER_THEME.textMuted,
                }}
              >
                {dispatchOrderTarget.customerName} • {dispatchOrderTarget.zone} (
                {dispatchOrderTarget.itemsSummary ||
                  `${dispatchOrderTarget.bottles} × 19L`}
                )
              </Text>
            ) : null}

            <View style={{ gap: 8 }}>
              {activeRiders.map((rider) => {
                const selected = chosenRiderName === rider.name;
                return (
                  <TouchableOpacity
                    key={rider.id}
                    onPress={() => setChosenRiderName(rider.name)}
                    style={{
                      padding: 12,
                      borderRadius: 12,
                      backgroundColor: selected
                        ? OWNER_THEME.pillBlueBg
                        : OWNER_THEME.rowBg,
                      borderWidth: 1,
                      borderColor: selected
                        ? OWNER_THEME.primary
                        : OWNER_THEME.borderCard,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        color: OWNER_THEME.textBody,
                      }}
                    >
                      {rider.name} ({rider.vehicle})
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Inter_400Regular',
                        fontSize: 11.5,
                        color: OWNER_THEME.textMuted,
                        marginTop: 2,
                      }}
                    >
                      Zones: {rider.assignedZones.join(', ') || 'All Areas'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => {
                if (dispatchOrderTarget) {
                  triggerDispatch(
                    dispatchOrderTarget.id,
                    chosenRiderName || activeRiders[0]?.name || 'Rider'
                  );
                }
                setDispatchOrderTarget(null);
              }}
              style={{
                paddingVertical: 11,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: OWNER_THEME.primary,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Confirm & Dispatch
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Confirm Delivery & Empties Modal */}
      <Modal
        visible={Boolean(deliverOrderTarget)}
        transparent
        animationType="fade"
        onRequestClose={() => setDeliverOrderTarget(null)}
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
              borderRadius: 20,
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
              }}
            >
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <RotateCcw size={16} color={OWNER_THEME.primary} />
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15.5,
                    color: OWNER_THEME.textBody,
                  }}
                >
                  Confirm Delivery & Empties
                </Text>
              </View>
              <TouchableOpacity onPress={() => setDeliverOrderTarget(null)}>
                <X size={16} color={OWNER_THEME.textBody} />
              </TouchableOpacity>
            </View>

            {deliverOrderTarget ? (
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12.5,
                  color: OWNER_THEME.textMuted,
                }}
              >
                Delivered{' '}
                {deliverOrderTarget.itemsSummary ||
                  `${deliverOrderTarget.bottles} filled bottles`}{' '}
                to {deliverOrderTarget.customerName}. How many empty bottles were
                collected back?
              </Text>
            ) : null}

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: OWNER_THEME.rowBg,
                paddingHorizontal: 14,
                paddingVertical: 10,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: OWNER_THEME.borderCard,
                gap: 8,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 13,
                  color: OWNER_THEME.textBody,
                }}
              >
                Empties Collected
              </Text>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  flexShrink: 0,
                }}
              >
                <TouchableOpacity
                  onPress={() =>
                    setEmptyReturnedCount((c) => Math.max(0, c - 1))
                  }
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: OWNER_THEME.borderInput,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 16,
                      color: OWNER_THEME.textBody,
                    }}
                  >
                    -
                  </Text>
                </TouchableOpacity>

                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 16,
                    color: OWNER_THEME.textBody,
                    minWidth: 24,
                    textAlign: 'center',
                  }}
                >
                  {emptyReturnedCount}
                </Text>

                <TouchableOpacity
                  onPress={() => setEmptyReturnedCount((c) => c + 1)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    backgroundColor: OWNER_THEME.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 16,
                      color: '#FFFFFF',
                    }}
                  >
                    +
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                if (deliverOrderTarget) {
                  triggerDeliver(deliverOrderTarget.id, emptyReturnedCount);
                }
                setDeliverOrderTarget(null);
              }}
              style={{
                paddingVertical: 12,
                borderRadius: 12,
                alignItems: 'center',
                backgroundColor: '#059669',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                }}
              >
                Confirm Delivered
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}
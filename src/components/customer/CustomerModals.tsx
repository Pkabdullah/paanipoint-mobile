import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import {
  PhoneCall,
  CheckCircle2,
  Clock,
  Plus,
  Minus,
  X,
  Truck,
} from 'lucide-react-native';
import { ROPlant } from '../../services/supplierRanking';
import { ActiveOrder, AppNotification } from './customerTypes';
import {
  getAppliedDeliveryFee,
  PlantDeliveryConfig,
} from '../CustomerHome';

interface CustomerModalsProps {
  isUrdu: boolean;
  customerId: string;
  customerArea?: string;
  selectedPlant: ROPlant | null;
  khataSupplier: ROPlant | null;
  khataVerified?: boolean;
  effectiveUnitPrice: number;
  quickQty: number;
  orderEmptyQty: number;
  paymentMode: 'cod' | 'khata';
  activeOrder: ActiveOrder | null;
  totalFullMonth: number;
  emptiesHeld: number;
  pendingDues: number;
  notifModalVisible: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  orderModalVisible: boolean;
  trackModalVisible: boolean;
  billModalVisible: boolean;
  complaintModalVisible: boolean;
  complaintType: string;
  complaintText: string;
  onCloseNotifModal: () => void;
  onMarkAllNotificationsRead: () => void;
  onMarkNotificationRead: (id: string) => void;
  onCloseOrderModal: () => void;
  onChangeQuickQty: (updater: (q: number) => number) => void;
  onChangeOrderEmptyQty: (updater: (q: number) => number) => void;
  onChangePaymentMode: (mode: 'cod' | 'khata') => void;
  onConfirmQuickOrder: () => void;
  onCloseTrackModal: () => void;
  onCallRider: (phone: string) => void;
  onAdvanceOrCloseOrder: () => void;
  onCloseBillModal: () => void;
  onSettleBillAndCompleteKhata: () => void;
  onCloseComplaintModal: () => void;
  onChangeComplaintType: (t: string) => void;
  onChangeComplaintText: (txt: string) => void;
  onSubmitComplaint: () => void;
}

const DELIVERY_STEPS = [
  { en: 'Order Confirmed', ur: 'آرڈر کنفرم ہو گیا' },
  { en: 'Loading Sealed Bottles', ur: 'سیل شدہ بوتلیں لوڈ ہو رہی ہیں' },
  { en: 'Out for Delivery', ur: 'ڈیلیوری کے لیے روانہ' },
  { en: 'Delivered', ur: 'ڈیلیور ہو گیا' },
];

const COMPLAINT_CATEGORIES = [
  { key: 'Late Delivery', en: 'Late Delivery', ur: 'تاخیر سے ڈلیوری' },
  { key: 'Water Quality', en: 'Water Quality', ur: 'پانی کا معیار' },
  { key: 'Khata Balance', en: 'Khata Balance', ur: 'کھاتہ بیلنس' },
];

export function CustomerModals({
  isUrdu,
  customerId,
  customerArea,
  selectedPlant,
  khataSupplier,
  khataVerified,
  effectiveUnitPrice,
  quickQty,
  orderEmptyQty,
  paymentMode,
  activeOrder,
  totalFullMonth,
  emptiesHeld,
  pendingDues,
  notifModalVisible,
  notifications,
  unreadCount,
  orderModalVisible,
  trackModalVisible,
  billModalVisible,
  complaintModalVisible,
  complaintType,
  complaintText,
  onCloseNotifModal,
  onMarkAllNotificationsRead,
  onMarkNotificationRead,
  onCloseOrderModal,
  onChangeQuickQty,
  onChangeOrderEmptyQty,
  onChangePaymentMode,
  onConfirmQuickOrder,
  onCloseTrackModal,
  onCallRider,
  onAdvanceOrCloseOrder,
  onCloseBillModal,
  onSettleBillAndCompleteKhata,
  onCloseComplaintModal,
  onChangeComplaintType,
  onChangeComplaintText,
  onSubmitComplaint,
}: CustomerModalsProps) {
  const clampedStep = activeOrder
    ? Math.max(0, Math.min(DELIVERY_STEPS.length - 1, Number(activeOrder.stepIndex || 0)))
    : 0;
  const currentStepObj = DELIVERY_STEPS[clampedStep];

  const isSameKhataPlant = Boolean(
    selectedPlant && khataSupplier && khataSupplier.id === selectedPlant.id
  );
  const canUseKhata =
    typeof khataVerified === 'boolean'
      ? khataVerified && isSameKhataPlant
      : isSameKhataPlant;

  const safeQty = Math.max(0, Number(quickQty || 0));
  const safeOrderEmptyQty = Math.max(0, Number(orderEmptyQty || 0));
  const safeUnitPrice = Math.max(0, Number(effectiveUnitPrice || 0));
  const bottlesSubtotal = safeQty * safeUnitPrice;

  const cleanCustomerArea = String(customerArea || '').trim() || undefined;
  const deliveryCfg = (
    selectedPlant as (ROPlant & { deliveryConfig?: PlantDeliveryConfig }) | null
  )?.deliveryConfig;
  const appliedDelivery = getAppliedDeliveryFee(deliveryCfg, cleanCustomerArea);
  const deliveryFee = safeQty > 0 ? Math.max(0, Number(appliedDelivery.fee || 0)) : 0;
  const orderTotal = bottlesSubtotal + deliveryFee;

  const deliverySummaryText = isUrdu
    ? deliveryFee === 0
      ? 'مفت ڈلیوری (Rs. 0)'
      : deliveryCfg?.mode === 'flat'
      ? `فلیٹ ڈلیوری فیس: Rs. ${deliveryFee}`
      : cleanCustomerArea
      ? `علاقائی ڈلیوری (${cleanCustomerArea}): Rs. ${deliveryFee}`
      : `علاقائی ڈلیوری: Rs. ${deliveryFee}`
    : appliedDelivery.label;

  const safeTotalFullMonth = Number(totalFullMonth || 0);
  const safeEmptiesHeld = Number(emptiesHeld || 0);
  const safePendingDues = Number(pendingDues || 0);
  const safeUnreadCount = Number(unreadCount || 0);

  const selectedPlantName = selectedPlant
    ? isUrdu
      ? selectedPlant.urduName || selectedPlant.name
      : selectedPlant.name
    : '';

  const khataSupplierName = khataSupplier
    ? isUrdu
      ? khataSupplier.urduName || khataSupplier.name
      : khataSupplier.name
    : '';

  return (
    <>
      {/* Notifications Modal */}
      <Modal
        visible={notifModalVisible}
        transparent
        animationType="fade"
        onRequestClose={onCloseNotifModal}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(12, 74, 110, 0.45)',
            justifyContent: 'flex-start',
            paddingTop: 64,
            paddingHorizontal: 18,
          }}
        >
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 22,
              padding: 16,
              borderWidth: 1,
              borderColor: '#E2E8F0',
              maxHeight: '70%',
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
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'اطلاعات' : 'Notifications'}
              </Text>

              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                {safeUnreadCount > 0 ? (
                  <TouchableOpacity onPress={onMarkAllNotificationsRead}>
                    <Text
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 11.5,
                        color: '#0284C7',
                      }}
                    >
                      {isUrdu ? 'سب پڑھی گئیں' : 'Mark all read'}
                    </Text>
                  </TouchableOpacity>
                ) : null}

                <TouchableOpacity
                  onPress={onCloseNotifModal}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: '#F0F9FF',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X size={16} color="#0284C7" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {notifications.length === 0 ? (
                <View style={{ paddingVertical: 28, alignItems: 'center' }}>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13.5,
                      color: '#0C4A6E',
                    }}
                  >
                    {isUrdu ? 'کوئی نئی اطلاع نہیں ہے' : 'No Notifications Yet'}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_400Regular',
                      fontSize: 12,
                      color: '#64748B',
                      marginTop: 4,
                      textAlign: 'center',
                    }}
                  >
                    {isUrdu
                      ? 'آرڈر اور کھاتہ اپڈیٹس یہاں نظر آئیں گی۔'
                      : 'Order, khata, and plant alerts will appear here.'}
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10 }}>
                  {notifications.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      onPress={() => onMarkNotificationRead(item.id)}
                      activeOpacity={0.85}
                      style={{
                        backgroundColor: item.unread ? '#F0F9FF' : '#F8FAFC',
                        borderRadius: 14,
                        padding: 12,
                        borderWidth: 1,
                        borderColor: item.unread ? '#BAE6FD' : '#E2E8F0',
                      }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 3,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 13,
                            color: '#0C4A6E',
                          }}
                        >
                          {isUrdu ? item.urduTitle || item.title : item.title}
                        </Text>
                        <Text
                          style={{
                            fontFamily: 'Inter_400Regular',
                            fontSize: 10.5,
                            color: '#64748B',
                          }}
                        >
                          {item.time}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontFamily: 'Inter_400Regular',
                          fontSize: 12,
                          color: '#475569',
                          lineHeight: 17,
                        }}
                      >
                        {isUrdu ? item.urduBody || item.body : item.body}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Quick 19L Refill Modal */}
      <Modal
        visible={orderModalVisible}
        transparent
        animationType="slide"
        onRequestClose={onCloseOrderModal}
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
                marginBottom: 14,
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 19,
                    color: '#0C4A6E',
                  }}
                >
                  {isUrdu ? '19L بوتل ریفل' : '19L Bottle Refill'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12,
                    color: '#64748B',
                  }}
                >
                  {selectedPlantName ? `${selectedPlantName} • ` : ''}Rs.{' '}
                  {safeUnitPrice.toLocaleString()}/{isUrdu ? 'بوتل' : 'bottle'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onCloseOrderModal}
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

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#F8FAFC',
                padding: 13,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                marginBottom: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'بھری 19L بوتلیں' : 'Full 19L Bottles'}
              </Text>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <TouchableOpacity
                  onPress={() => onChangeQuickQty((q) => Math.max(0, q - 1))}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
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
                    color: '#0C4A6E',
                    minWidth: 26,
                    textAlign: 'center',
                  }}
                >
                  {safeQty}
                </Text>
                <TouchableOpacity
                  onPress={() => onChangeQuickQty((q) => Math.min(200, q + 1))}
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

            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                backgroundColor: '#F8FAFC',
                padding: 13,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                marginBottom: 10,
              }}
            >
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#0C4A6E',
                  }}
                >
                  {isUrdu ? 'خالی بوتلیں واپس' : 'Empty Bottles Back'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_400Regular',
                    fontSize: 11,
                    color: '#64748B',
                  }}
                >
                  {isUrdu ? 'صرف ریکارڈ کے لیے' : 'Custody tracking only'}
                </Text>
              </View>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              >
                <TouchableOpacity
                  onPress={() =>
                    onChangeOrderEmptyQty((q) => Math.max(0, q - 1))
                  }
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#CBD5E1',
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
                  {safeOrderEmptyQty}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    onChangeOrderEmptyQty((q) => Math.min(200, q + 1))
                  }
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

            {/* Applied Delivery Breakdown Box */}
            <View
              style={{
                backgroundColor: deliveryFee > 0 ? '#FFFBEB' : '#F0F9FF',
                borderRadius: 16,
                padding: 13,
                borderWidth: 1,
                borderColor: deliveryFee > 0 ? '#FDE68A' : '#BAE6FD',
                marginBottom: 14,
                gap: 6,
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
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12.5,
                    color: '#475569',
                  }}
                >
                  {isUrdu ? 'بوتلوں کی رقم' : 'Bottles Subtotal'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: '#0C4A6E',
                  }}
                >
                  Rs. {bottlesSubtotal.toLocaleString()}
                </Text>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 5,
                    flex: 1,
                  }}
                >
                  <Truck
                    size={13}
                    color={deliveryFee > 0 ? '#B45309' : '#0284C7'}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 12,
                      color: deliveryFee > 0 ? '#92400E' : '#0369A1',
                    }}
                  >
                    {deliverySummaryText}
                  </Text>
                </View>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: deliveryFee > 0 ? '#B45309' : '#15803D',
                  }}
                >
                  {deliveryFee > 0 ? `Rs. ${deliveryFee.toLocaleString()}` : 'FREE'}
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
              <TouchableOpacity
                onPress={() => {
                  if (!canUseKhata) {
                    onChangePaymentMode('cod');
                    Alert.alert(
                      isUrdu ? 'کھاتہ فعال نہیں ہے' : 'Khata Not Verified',
                      isUrdu
                        ? 'اس پلانٹ کے ساتھ آپ کا کھاتہ ابھی منظور/فعال نہیں ہے۔ نقد ادائیگی (COD) استعمال کریں۔'
                        : 'Your Khata is not verified/active with this plant yet. Use Cash on Delivery (COD).'
                    );
                    return;
                  }
                  onChangePaymentMode('khata');
                }}
                activeOpacity={canUseKhata ? 0.85 : 1}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 14,
                  borderWidth: 1.5,
                  borderColor:
                    paymentMode === 'khata' && canUseKhata
                      ? '#0284C7'
                      : '#E2E8F0',
                  backgroundColor: !canUseKhata
                    ? '#F1F5F9'
                    : paymentMode === 'khata'
                    ? '#E0F2FE'
                    : '#FFFFFF',
                  opacity: canUseKhata ? 1 : 0.6,
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: canUseKhata ? '#0C4A6E' : '#94A3B8',
                  }}
                >
                  {isUrdu ? 'ماہانہ کھاتہ' : 'Monthly Khata'}
                </Text>
                {!canUseKhata ? (
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 10,
                      color: '#B45309',
                      marginTop: 2,
                    }}
                  >
                    {isUrdu ? 'منظوری درکار' : 'Owner Approval Needed'}
                  </Text>
                ) : null}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => onChangePaymentMode('cod')}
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

            <TouchableOpacity
              onPress={onConfirmQuickOrder}
              style={{
                marginTop: 10,
                height: 52,
                borderRadius: 16,
                backgroundColor: safeQty > 0 ? '#0284C7' : '#94A3B8',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 15.5,
                  color: '#FFFFFF',
                }}
              >
                {isUrdu
                  ? `آرڈر کنفرم کریں • Rs. ${orderTotal.toLocaleString()}`
                  : `Confirm Order • Rs. ${orderTotal.toLocaleString()}`}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Live Track Order Modal (Read-Only Progress for Customer) */}
      <Modal
        visible={trackModalVisible && !!activeOrder}
        transparent
        animationType="slide"
        onRequestClose={onCloseTrackModal}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(12, 74, 110, 0.45)',
            justifyContent: 'flex-end',
          }}
        >
          {activeOrder ? (
            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderTopLeftRadius: 28,
                borderTopRightRadius: 28,
                padding: 22,
                borderTopWidth: 2,
                borderTopColor: '#BAE6FD',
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
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 19,
                      color: '#0C4A6E',
                    }}
                  >
                    #{activeOrder.id}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 12,
                      color: '#0284C7',
                      marginTop: 2,
                    }}
                  >
                    {[activeOrder.plantName, activeOrder.eta]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>
                  {activeOrder.itemsSummary ? (
                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: 'Inter_400Regular',
                        fontSize: 11.5,
                        color: '#475569',
                        marginTop: 2,
                      }}
                    >
                      {activeOrder.itemsSummary} • Rs.{' '}
                      {Number(activeOrder.totalAmount || 0).toLocaleString()}
                    </Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={onCloseTrackModal}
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

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: '#F0F9FF',
                  borderRadius: 16,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: '#BAE6FD',
                  marginBottom: 16,
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 10.5,
                      color: '#0284C7',
                    }}
                  >
                    {isUrdu ? 'موجودہ حالت' : 'Current Status'}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 15,
                      color: '#0C4A6E',
                      marginTop: 1,
                    }}
                  >
                    {isUrdu ? currentStepObj.ur : currentStepObj.en}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Inter_500Medium',
                      fontSize: 11.5,
                      color: '#475569',
                      marginTop: 2,
                    }}
                  >
                    {activeOrder.riderName
                      ? `${isUrdu ? 'رائیڈر:' : 'Rider:'} ${activeOrder.riderName}${
                          activeOrder.riderVehicle
                            ? ` • ${activeOrder.riderVehicle}`
                            : ''
                        }`
                      : isUrdu
                      ? 'رائیڈر تفویض ہونے کا انتظار ہے'
                      : 'Awaiting Rider Assignment'}
                  </Text>
                </View>
                {activeOrder.riderPhone ? (
                  <TouchableOpacity
                    onPress={() => onCallRider(activeOrder.riderPhone!)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      backgroundColor: '#0284C7',
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                      borderRadius: 12,
                    }}
                  >
                    <PhoneCall size={15} color="#FFFFFF" />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13,
                        color: '#FFFFFF',
                        marginLeft: 6,
                      }}
                    >
                      {isUrdu ? 'کال' : 'Call'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <View style={{ gap: 11, marginBottom: 18 }}>
                {DELIVERY_STEPS.map((step, idx) => {
                  const done = idx <= clampedStep;
                  return (
                    <View
                      key={step.en}
                      style={{ flexDirection: 'row', alignItems: 'center' }}
                    >
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: done ? '#0284C7' : '#E2E8F0',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 10,
                        }}
                      >
                        {done ? (
                          <CheckCircle2 size={14} color="#FFFFFF" />
                        ) : (
                          <Clock size={12} color="#94A3B8" />
                        )}
                      </View>
                      <Text
                        style={{
                          fontFamily: done
                            ? 'PlusJakartaSans_700Bold'
                            : 'Inter_500Medium',
                          fontSize: 13,
                          color: done ? '#0C4A6E' : '#94A3B8',
                        }}
                      >
                        {isUrdu ? step.ur : step.en}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={onAdvanceOrCloseOrder}
                style={{
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: '#E0F2FE',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13.5,
                    color: '#0284C7',
                  }}
                >
                  {isUrdu ? 'بند کریں' : 'Close'}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* Monthly Khata Statement Modal */}
      <Modal
        visible={billModalVisible}
        transparent
        animationType="slide"
        onRequestClose={onCloseBillModal}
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
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 14,
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 18,
                    color: '#0C4A6E',
                  }}
                >
                  {isUrdu ? 'ماہانہ کھاتہ بل' : 'Monthly Khata Statement'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12,
                    color: '#64748B',
                  }}
                >
                  {[khataSupplierName, customerId].filter(Boolean).join(' • ')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={onCloseBillModal}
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

            <View
              style={{
                backgroundColor: '#F8FAFC',
                borderRadius: 16,
                padding: 14,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                gap: 10,
                marginBottom: 18,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 13,
                    color: '#475569',
                  }}
                >
                  {isUrdu ? 'کل بھری بوتلیں' : 'Total Full Bottles Delivered'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: '#0C4A6E',
                  }}
                >
                  {safeTotalFullMonth} {isUrdu ? 'بوتلیں' : 'Bottles'}
                </Text>
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 13,
                    color: '#475569',
                  }}
                >
                  {isUrdu ? 'خالی بوتلیں گھر پر' : 'Empty Bottles in Custody'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 13,
                    color: '#0284C7',
                  }}
                >
                  {safeEmptiesHeld} {isUrdu ? 'خالی' : 'Empties'}
                </Text>
              </View>

              <View
                style={{
                  height: 1,
                  backgroundColor: '#E2E8F0',
                  marginVertical: 2,
                }}
              />

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14.5,
                    color: '#0C4A6E',
                  }}
                >
                  {isUrdu ? 'کل قابل ادائیگی بل' : 'Total Payable Amount'}
                </Text>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 16,
                    color: '#0284C7',
                  }}
                >
                  Rs. {safePendingDues.toLocaleString()}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onSettleBillAndCompleteKhata}
              style={{
                height: 50,
                borderRadius: 16,
                backgroundColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14.5,
                  color: '#FFFFFF',
                }}
              >
                {isUrdu
                  ? 'بل مکمل کریں اور کھاتہ بند کریں'
                  : 'Mark Paid & Complete Khata'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Complaint Modal */}
      <Modal
        visible={complaintModalVisible}
        transparent
        animationType="slide"
        onRequestClose={onCloseComplaintModal}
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
                alignItems: 'center',
                justifyContent: 'space-between',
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
                {isUrdu ? 'شکایت درج کریں' : 'File a Complaint'}
              </Text>
              <TouchableOpacity
                onPress={onCloseComplaintModal}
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

            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 8,
                marginBottom: 12,
              }}
            >
              {COMPLAINT_CATEGORIES.map((cat) => {
                const active = complaintType === cat.key;
                return (
                  <TouchableOpacity
                    key={cat.key}
                    onPress={() => onChangeComplaintType(cat.key)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 7,
                      borderRadius: 999,
                      backgroundColor: active ? '#0284C7' : '#F1F5F9',
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 11.5,
                        color: active ? '#FFFFFF' : '#475569',
                      }}
                    >
                      {isUrdu ? cat.ur : cat.en}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              value={complaintText}
              onChangeText={onChangeComplaintText}
              placeholder={
                isUrdu ? 'مسئلے کی تفصیل لکھیں...' : 'Describe your issue...'
              }
              multiline
              style={{
                minHeight: 84,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: '#CBD5E1',
                padding: 12,
                textAlignVertical: 'top',
                fontFamily: 'Inter_400Regular',
                fontSize: 13,
                color: '#0C4A6E',
                marginBottom: 14,
              }}
            />

            <TouchableOpacity
              onPress={onSubmitComplaint}
              style={{
                height: 48,
                borderRadius: 14,
                backgroundColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: '#FFFFFF',
                }}
              >
                {isUrdu ? 'شکایت جمع کروائیں' : 'Submit Complaint'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  BookOpenCheck,
  Building2,
  CheckCircle2,
  Clock,
  Send,
} from 'lucide-react-native';
import { ROPlant } from '../../services/supplierRanking';

export interface KhataLedgerEntry {
  id: string;
  orderNumber: string;
  date: string;
  itemsSummary: string;
  emptyReturned: number;
  amount: number;
  paymentMode: 'cod' | 'khata';
  note: string;
}

interface CustomerKhataTabProps {
  customerId: string;
  isUrdu: boolean;
  khataStatus: 'none' | 'pending' | 'active';
  availablePlants: ROPlant[];
  khataSupplier: ROPlant | null;
  pendingDues: number;
  totalFullMonth: number;
  emptiesHeld: number;
  khataHistory: KhataLedgerEntry[];
  onTriggerHaptic: () => void;
  onSelectKhataSupplier: (plant: ROPlant) => void;
  onChangeKhataStatus: (
    status: 'none' | 'pending' | 'active'
  ) => void | Promise<void>;
  onOpenBillModal: () => void;
  onCompleteKhata: () => void;
}

export function CustomerKhataTab({
  customerId,
  isUrdu,
  khataStatus,
  availablePlants,
  khataSupplier,
  pendingDues,
  totalFullMonth,
  emptiesHeld,
  khataHistory,
  onTriggerHaptic,
  onSelectKhataSupplier,
  onChangeKhataStatus,
  onOpenBillModal,
  onCompleteKhata,
}: CustomerKhataTabProps) {
  const [submittingRequest, setSubmittingRequest] = useState(false);

  const isActiveKhata = khataStatus === 'active';
  const isPendingKhata = khataStatus === 'pending';

  const appliedPlant = khataSupplier ?? availablePlants[0] ?? null;
  const appliedPlantName = appliedPlant
    ? isUrdu
      ? appliedPlant.urduName || appliedPlant.name
      : appliedPlant.name
    : isUrdu
    ? 'منتخب سپلائر'
    : 'Selected RO Plant';

  const appliedPlantPrice = Number(appliedPlant?.pricePerBottle || 0);

  const handleSendKhataRequest = async () => {
    const chosenPlant = khataSupplier ?? availablePlants[0] ?? null;
    if (!chosenPlant) {
      Alert.alert(
        isUrdu ? 'سپلائر منتخب کریں' : 'Select Supplier',
        isUrdu
          ? 'براہ کرم پہلے ایک آر او پلانٹ منتخب کریں۔'
          : 'Please select an RO plant first.'
      );
      return;
    }

    if (!khataSupplier) {
      onSelectKhataSupplier(chosenPlant);
    }

    try {
      setSubmittingRequest(true);
      onTriggerHaptic();
      await onChangeKhataStatus('pending');
      Alert.alert(
        isUrdu ? 'درخواست بھیج دی گئی' : 'Khata Request Sent',
        isUrdu
          ? `${chosenPlant.urduName || chosenPlant.name} کے لیے کھاتہ درخواست بھیج دی گئی ہے۔ اب منظوری زیر التواء ہے۔`
          : `Khata request sent to ${chosenPlant.name}. Status is now Pending Approval.`
      );
    } finally {
      setSubmittingRequest(false);
    }
  };

  const statusBadgeBg = isActiveKhata
    ? '#DCFCE7'
    : isPendingKhata
    ? '#FEF3C7'
    : '#E0F2FE';

  const statusBadgeColor = isActiveKhata
    ? '#15803D'
    : isPendingKhata
    ? '#B45309'
    : '#0284C7';

  const statusBadgeLabel = isActiveKhata
    ? isUrdu
      ? 'منظور • فعال کھاتہ'
      : 'APPROVED • ACTIVE'
    : isPendingKhata
    ? isUrdu
      ? 'درخواست بھیجی گئی • منظوری زیر التواء'
      : 'REQUEST SENT • PENDING APPROVAL'
    : isUrdu
    ? 'کھاتہ موجود نہیں'
    : 'NOT REQUESTED';

  const safePendingDues = Number(pendingDues || 0);
  const safeTotalFullMonth = Number(totalFullMonth || 0);
  const safeEmptiesHeld = Number(emptiesHeld || 0);
  const supplierPrice = Number(khataSupplier?.pricePerBottle || 0);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 116 }}
    >
      {/* Header */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 4,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 22,
            color: '#0C4A6E',
          }}
        >
          {isUrdu ? 'میرا ڈیجیٹل کھاتہ' : 'My Digital Khata'}
        </Text>

        <View
          style={{
            backgroundColor: statusBadgeBg,
            paddingHorizontal: 10,
            paddingVertical: 4,
            borderRadius: 999,
            flexShrink: 0,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10,
              color: statusBadgeColor,
            }}
          >
            {statusBadgeLabel}
          </Text>
        </View>
      </View>

      <Text
        numberOfLines={1}
        style={{
          fontFamily: 'Inter_500Medium',
          fontSize: 12.5,
          color: '#64748B',
          marginBottom: 12,
        }}
      >
        {[
          customerId,
          khataSupplier
            ? isUrdu
              ? khataSupplier.urduName || khataSupplier.name
              : khataSupplier.name
            : '',
        ]
          .filter(Boolean)
          .join(' • ')}
      </Text>

      {/* Khata Request Lifecycle Status Bar */}
      <View
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          padding: 12,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          marginBottom: 14,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
        }}
      >
        <View
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 }}
        >
          <Send
            size={13}
            color={
              khataStatus === 'pending' || khataStatus === 'active'
                ? '#0284C7'
                : '#94A3B8'
            }
          />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10.5,
              color:
                khataStatus === 'pending' || khataStatus === 'active'
                  ? '#0C4A6E'
                  : '#94A3B8',
            }}
          >
            {isUrdu ? 'درخواست بھیجی' : '1. Sent'}
          </Text>
        </View>

        <View
          style={{
            flex: 1.2,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Clock
            size={13}
            color={
              isPendingKhata
                ? '#D97706'
                : isActiveKhata
                ? '#0284C7'
                : '#94A3B8'
            }
          />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10.5,
              color: isPendingKhata
                ? '#B45309'
                : isActiveKhata
                ? '#0C4A6E'
                : '#94A3B8',
            }}
          >
            {isUrdu ? 'منظوری زیر التواء' : '2. Pending Approval'}
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: 5,
          }}
        >
          <CheckCircle2
            size={13}
            color={isActiveKhata ? '#059669' : '#94A3B8'}
          />
          <Text
            numberOfLines={1}
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10.5,
              color: isActiveKhata ? '#15803D' : '#94A3B8',
            }}
          >
            {isUrdu ? 'منظور شدہ' : '3. Approved'}
          </Text>
        </View>
      </View>

      {/* Single-Supplier Rule Notice */}
      <View
        style={{
          backgroundColor: '#F0F9FF',
          borderRadius: 14,
          padding: 12,
          borderWidth: 1,
          borderColor: '#BAE6FD',
          marginBottom: 16,
        }}
      >
        <Text
          style={{
            fontFamily: 'Inter_500Medium',
            fontSize: 12,
            color: '#0369A1',
            lineHeight: 17,
          }}
        >
          {isUrdu
            ? 'ایک وقت میں صرف ایک آر او سپلائر کے ساتھ کھاتہ کھولا جا سکتا ہے۔ نیا کھاتہ کھولنے کے لیے پہلے موجودہ کھاتہ مکمل/سیٹل کریں۔'
            : 'Only 1 active Khata is allowed with 1 RO supplier at a time. Generate & complete your bill to close or switch suppliers.'}
        </Text>
      </View>

      {!isActiveKhata ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 18,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            marginBottom: 18,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 17,
              color: '#0C4A6E',
              marginBottom: 6,
            }}
          >
            {isPendingKhata
              ? isUrdu
                ? 'کھاتہ درخواست بھیجی گئی • منظوری زیر التواء'
                : 'Khata Request Sent • Pending Approval'
              : isUrdu
              ? 'آر او سپلائر منتخب کریں اور کھاتہ درخواست دیں'
              : 'Select RO Supplier & Request Khata'}
          </Text>

          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 12.5,
              color: '#64748B',
              lineHeight: 18,
              marginBottom: 14,
            }}
          >
            {isPendingKhata
              ? isUrdu
                ? `آپ نے ${appliedPlantName} کے لیے کھاتہ درخواست جمع کرائی ہے۔ مالک کی منظوری کے بعد کھاتہ فعال ہو جائے گا۔`
                : `You applied for Khata with ${appliedPlantName}. Once the RO plant owner approves, your monthly ledger becomes active.`
              : isUrdu
              ? 'وہ آر او پلانٹ چنیں جس کے ساتھ آپ ماہانہ کھاتہ کھولنا چاہتے ہیں۔'
              : 'Choose the RO plant you want to open a monthly Khata with (only 1 at a time):'}
          </Text>

          {!isPendingKhata ? (
            availablePlants.length === 0 ? (
              <View
                style={{
                  backgroundColor: '#F8FAFC',
                  borderRadius: 14,
                  padding: 16,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  alignItems: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12.5,
                    color: '#64748B',
                    textAlign: 'center',
                  }}
                >
                  {isUrdu
                    ? 'اس وقت کوئی آر او پلانٹ دستیاب نہیں ہے۔'
                    : 'No RO plants available right now.'}
                </Text>
              </View>
            ) : (
              <>
                <View style={{ gap: 8, marginBottom: 16 }}>
                  {availablePlants.map((plant) => {
                    const isPicked =
                      khataSupplier?.id === plant.id ||
                      (!khataSupplier && availablePlants[0]?.id === plant.id);
                    const plantPrice = Number(plant.pricePerBottle || 0);
                    const statusText = plant.isOpen
                      ? isUrdu
                        ? 'کھلا ہے'
                        : 'Open'
                      : isUrdu
                      ? 'بند ہے'
                      : 'Closed';

                    return (
                      <TouchableOpacity
                        key={plant.id}
                        onPress={() => {
                          onTriggerHaptic();
                          onSelectKhataSupplier(plant);
                        }}
                        activeOpacity={0.85}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: 12,
                          borderRadius: 14,
                          borderWidth: 1.5,
                          borderColor: isPicked ? '#0284C7' : '#E2E8F0',
                          backgroundColor: isPicked ? '#F0F9FF' : '#F8FAFC',
                        }}
                      >
                        <View style={{ flex: 1, marginRight: 10 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 13.5,
                              color: '#0C4A6E',
                            }}
                          >
                            {isUrdu ? plant.urduName || plant.name : plant.name}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: 'Inter_400Regular',
                              fontSize: 11,
                              color: '#64748B',
                              marginTop: 2,
                            }}
                          >
                            {[plant.area, statusText].filter(Boolean).join(' • ')}
                          </Text>
                        </View>

                        <View style={{ alignItems: 'flex-end', flexShrink: 0 }}>
                          <Text
                            style={{
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 13,
                              color: plantPrice > 0 ? '#0284C7' : '#64748B',
                            }}
                          >
                            {plantPrice > 0
                              ? `Rs. ${plantPrice}`
                              : isUrdu
                              ? 'ریٹ مقرر نہیں'
                              : 'Rate not set'}
                          </Text>
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 10,
                              color: isPicked ? '#0284C7' : '#94A3B8',
                              marginTop: 2,
                            }}
                          >
                            {isPicked
                              ? isUrdu
                                ? '✓ منتخب'
                                : '✓ Selected'
                              : isUrdu
                              ? 'منتخب کریں'
                              : 'Tap to select'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  onPress={handleSendKhataRequest}
                  disabled={submittingRequest}
                  activeOpacity={0.88}
                  style={{
                    minHeight: 48,
                    paddingHorizontal: 16,
                    paddingVertical: 12,
                    borderRadius: 14,
                    backgroundColor: '#0284C7',
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: submittingRequest ? 0.75 : 1,
                  }}
                >
                  {submittingRequest ? (
                    <ActivityIndicator color="#FFFFFF" />
                  ) : (
                    <Text
                      numberOfLines={2}
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        lineHeight: 18,
                        color: '#FFFFFF',
                        textAlign: 'center',
                      }}
                    >
                      {khataSupplier
                        ? isUrdu
                          ? `${khataSupplier.urduName || khataSupplier.name} کو درخواست بھیجیں`
                          : `Request Khata from ${khataSupplier.name}`
                        : isUrdu
                        ? 'کھاتہ درخواست بھیجیں'
                        : 'Request Khata'}
                    </Text>
                  )}
                </TouchableOpacity>
              </>
            )
          ) : (
            <View style={{ gap: 10 }}>
              {/* Applied RO Plant Details Card */}
              <View
                style={{
                  backgroundColor: '#FFFBEB',
                  borderWidth: 1.5,
                  borderColor: '#F59E0B',
                  borderRadius: 14,
                  padding: 13,
                  gap: 6,
                }}
              >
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
                    }}
                  >
                    <Building2 size={14} color="#B45309" />
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 10.5,
                        color: '#B45309',
                      }}
                    >
                      {isUrdu
                        ? 'درخواست شدہ آر او پلانٹ'
                        : 'APPLIED RO PLANT'}
                    </Text>
                  </View>

                  <View
                    style={{
                      backgroundColor: '#FEF3C7',
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 999,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 10,
                        color: '#92400E',
                      }}
                    >
                      {isUrdu ? 'منظوری زیر التواء' : 'Pending Approval'}
                    </Text>
                  </View>
                </View>

                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 15,
                    color: '#0C4A6E',
                  }}
                >
                  {appliedPlantName}
                </Text>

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
                      fontFamily: 'Inter_500Medium',
                      fontSize: 11.5,
                      color: '#475569',
                    }}
                  >
                    {[
                      appliedPlant?.area,
                      appliedPlant?.isOpen
                        ? isUrdu
                          ? 'کھلا ہے'
                          : 'Open'
                        : isUrdu
                        ? 'بند ہے'
                        : 'Closed',
                    ]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>

                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 12,
                      color: '#0284C7',
                    }}
                  >
                    {appliedPlantPrice > 0
                      ? `Rs. ${appliedPlantPrice}/19L`
                      : isUrdu
                      ? 'ریٹ مقرر نہیں'
                      : 'Rate not set'}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  onTriggerHaptic();
                  void onChangeKhataStatus('none');
                }}
                activeOpacity={0.88}
                style={{
                  minHeight: 42,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  borderRadius: 12,
                  backgroundColor: '#FFFFFF',
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 12,
                    color: '#475569',
                  }}
                >
                  {isUrdu
                    ? 'درخواست منسوخ کریں اور دوسرا پلانٹ چنیں'
                    : 'Cancel Request & Choose Another Plant'}
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      ) : (
        <>
          {/* Rich Blue Balance Card */}
          <LinearGradient
            colors={['#0369A1', '#0284C7', '#0EA5E9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18, marginBottom: 14 }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: 8,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 11.5,
                  color: '#E0F2FE',
                }}
              >
                {isUrdu ? 'ماہانہ کھاتہ سائیکل' : 'MONTHLY KHATA LEDGER'}
              </Text>
              {khataSupplier ? (
                <View
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.2)',
                    paddingHorizontal: 9,
                    paddingVertical: 3,
                    borderRadius: 999,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 10.5,
                      color: '#FFFFFF',
                    }}
                  >
                    {supplierPrice > 0
                      ? `Rs. ${supplierPrice}/19L`
                      : isUrdu
                      ? 'ریٹ مقرر نہیں'
                      : 'Rate not set'}
                  </Text>
                </View>
              ) : null}
            </View>

            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12,
                color: '#BAE6FD',
              }}
            >
              {isUrdu ? 'موجودہ ماہانہ بقایا بل' : 'Current Monthly Balance'}
            </Text>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 30,
                color: '#FFFFFF',
                marginTop: 2,
                marginBottom: 14,
              }}
            >
              Rs. {safePendingDues.toLocaleString()}
            </Text>

            <View
              style={{
                flexDirection: 'row',
                backgroundColor: 'rgba(12, 74, 110, 0.35)',
                borderRadius: 14,
                paddingVertical: 10,
                paddingHorizontal: 8,
              }}
            >
              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#FFFFFF',
                  }}
                >
                  {safeTotalFullMonth}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 10.5,
                    color: '#E0F2FE',
                    marginTop: 2,
                  }}
                >
                  {isUrdu ? 'بھری بوتلیں' : 'Full Delivered'}
                </Text>
              </View>

              <View
                style={{
                  width: 1,
                  backgroundColor: 'rgba(255,255,255,0.22)',
                }}
              />

              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#FFFFFF',
                  }}
                >
                  {safeEmptiesHeld}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 10.5,
                    color: '#E0F2FE',
                    marginTop: 2,
                  }}
                >
                  {isUrdu ? 'خالی گھر پر' : 'Empties Held'}
                </Text>
              </View>

              <View
                style={{
                  width: 1,
                  backgroundColor: 'rgba(255,255,255,0.22)',
                }}
              />

              <View style={{ flex: 1, alignItems: 'center' }}>
                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#FFFFFF',
                  }}
                >
                  {khataHistory.length}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 10.5,
                    color: '#E0F2FE',
                    marginTop: 2,
                  }}
                >
                  {isUrdu ? 'ڈلیوریز' : 'Deliveries'}
                </Text>
              </View>
            </View>
          </LinearGradient>

          {/* Generate Bill & Complete Khata Actions */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18 }}>
            <TouchableOpacity
              onPress={() => {
                onTriggerHaptic();
                onOpenBillModal();
              }}
              activeOpacity={0.88}
              style={{
                flex: 1.2,
                minHeight: 46,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#FFFFFF',
                  textAlign: 'center',
                }}
              >
                {isUrdu ? 'بل تیار کریں' : 'Generate Bill'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                onTriggerHaptic();
                Alert.alert(
                  isUrdu ? 'کھاتہ مکمل کریں؟' : 'Complete & Close Khata?',
                  isUrdu
                    ? 'کیا آپ موجودہ کھاتہ مکمل کر کے بقایا صفر کرنا چاہتے ہیں؟'
                    : 'Mark current monthly Khata as settled and complete this billing cycle?',
                  [
                    { text: isUrdu ? 'منسوخ' : 'Cancel', style: 'cancel' },
                    {
                      text: isUrdu ? 'مکمل کریں' : 'Complete Khata',
                      onPress: onCompleteKhata,
                    },
                  ]
                );
              }}
              activeOpacity={0.88}
              style={{
                flex: 1,
                minHeight: 46,
                paddingHorizontal: 12,
                borderRadius: 14,
                backgroundColor: '#FFFFFF',
                borderWidth: 1.5,
                borderColor: '#0284C7',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13,
                  color: '#0284C7',
                  textAlign: 'center',
                }}
              >
                {isUrdu ? 'کھاتہ مکمل کریں' : 'Complete Khata'}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Ledger Entries */}
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 15,
          color: '#0C4A6E',
          marginBottom: 10,
        }}
      >
        {isUrdu ? 'حالیہ ڈلیوری ریکارڈ' : 'Recent Delivery Entries'}
      </Text>

      {khataHistory.length === 0 ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: 22,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            alignItems: 'center',
          }}
        >
          <BookOpenCheck size={26} color="#94A3B8" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 13.5,
              color: '#0C4A6E',
              marginTop: 8,
            }}
          >
            {isUrdu
              ? 'ابھی کوئی ڈلیوری ریکارڈ نہیں ہے'
              : 'No Delivery Entries Yet'}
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
              ? 'جب آپ کا پہلا آرڈر مکمل ہوگا تو ریکارڈ یہاں نظر آئے گا۔'
              : 'Your delivery history and bottle ledger will appear here once orders are placed.'}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {khataHistory.map((entry) => {
            const safeAmount = Number(entry.amount || 0);
            const safeReturned = Number(entry.emptyReturned || 0);
            const metaText = [entry.date, entry.note].filter(Boolean).join(' • ');

            return (
              <View
                key={entry.id}
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 16,
                  padding: 14,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <View style={{ flex: 1 }}>
                  {entry.orderNumber ? (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: 'Inter_600SemiBold',
                        fontSize: 10.5,
                        color: '#0284C7',
                        marginBottom: 2,
                      }}
                    >
                      {entry.orderNumber}
                    </Text>
                  ) : null}
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: 'PlusJakartaSans_700Bold',
                      fontSize: 13.5,
                      color: '#0C4A6E',
                    }}
                  >
                    {entry.itemsSummary} • -{safeReturned}{' '}
                    {isUrdu ? 'خالی واپس' : 'Empty Back'}
                  </Text>
                  {metaText ? (
                    <Text
                      numberOfLines={1}
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 11.5,
                        color: '#64748B',
                        marginTop: 2,
                      }}
                    >
                      {metaText}
                    </Text>
                  ) : null}
                </View>

                <Text
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#0C4A6E',
                    flexShrink: 0,
                  }}
                >
                  Rs. {safeAmount.toLocaleString()}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
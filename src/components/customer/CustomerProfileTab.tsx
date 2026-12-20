import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import {
  User,
  MapPin,
  PhoneCall,
  Bell,
  ArrowRight,
  LogOut,
  PackageCheck,
  Star,
  ArrowLeft,
} from 'lucide-react-native';
import { CustomerProfile } from '../NewCustomerSetup';
import type { CompletedOrderReviewItem } from '../CustomerHome';

interface CustomerProfileTabProps {
  phone: string;
  profile: CustomerProfile;
  customerId: string;
  isUrdu: boolean;
  completedOrders: CompletedOrderReviewItem[];
  submittingReviewOrderId: string | null;
  onSubmitOrderReview: (
    orderId: string,
    plantId: string,
    rating: number,
    comment: string
  ) => Promise<void> | void;
  onTriggerHaptic: () => void;
  onOpenEditProfile: () => void;
  onCallSupport: () => void;
  onOpenComplaintModal: () => void;
  onLogout: () => void;
}

function formatPlaceTypeLabel(
  placeType: string | undefined,
  isUrdu: boolean
): string {
  const normalized = String(placeType || '').trim().toLowerCase();
  if (!normalized) return '';

  if (isUrdu) {
    if (normalized === 'home') return 'گھر';
    if (normalized === 'office') return 'آفس';
    return normalized.toUpperCase();
  }

  return normalized.toUpperCase();
}

export function CustomerProfileTab({
  phone,
  profile,
  customerId,
  isUrdu,
  completedOrders,
  submittingReviewOrderId,
  onSubmitOrderReview,
  onTriggerHaptic,
  onOpenEditProfile,
  onCallSupport,
  onOpenComplaintModal,
  onLogout,
}: CustomerProfileTabProps) {
  const [screen, setScreen] = useState<'main' | 'orders' | 'logout'>('main');
  const [draftRatings, setDraftRatings] = useState<Record<string, number>>({});
  const [draftComments, setDraftComments] = useState<Record<string, string>>(
    {}
  );

  const cleanName =
    String(profile?.name || '').trim() || (isUrdu ? 'صارف' : 'Customer');
  const cleanPhone = String(phone || '').trim();
  const placeLabel = formatPlaceTypeLabel(profile?.placeType, isUrdu);
  const contactMeta = [cleanPhone, placeLabel].filter(Boolean).join(' • ');

  const cleanAddress = String(profile?.address || '').trim();
  const cleanArea = String(profile?.area || '').trim();
  const formattedAddress =
    [cleanAddress, cleanArea].filter(Boolean).join(', ') ||
    (isUrdu ? 'ڈلیوری کا پتہ درج نہیں ہے' : 'No delivery address set yet');

  // New screen: Logout confirmation (no popup/Modal)
  if (screen === 'logout') {
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 116 }}
      >
        <TouchableOpacity
          onPress={() => {
            onTriggerHaptic();
            setScreen('main');
          }}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: 16,
            gap: 8,
          }}
        >
          <ArrowLeft size={18} color="#0C4A6E" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14,
              color: '#0C4A6E',
            }}
          >
            {isUrdu ? 'واپس پروفائل پر' : 'Back to Profile'}
          </Text>
        </TouchableOpacity>

        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 22,
            padding: 22,
            borderWidth: 1,
            borderColor: '#E2E8F0',
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              backgroundColor: '#FEF2F2',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 12,
            }}
          >
            <LogOut size={20} color="#DC2626" />
          </View>

          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 20,
              color: '#0C4A6E',
            }}
          >
            {isUrdu ? 'لاگ آؤٹ کریں؟' : 'Log Out?'}
          </Text>

          <Text
            style={{
              fontFamily: 'Inter_400Regular',
              fontSize: 13.5,
              color: '#64748B',
              lineHeight: 20,
              marginTop: 6,
              marginBottom: 20,
            }}
          >
            {isUrdu
              ? 'کیا آپ واقعی اپنے اکاؤنٹ سے لاگ آؤٹ ہونا چاہتے ہیں؟'
              : 'Are you sure you want to log out of your account?'}
          </Text>

          <View style={{ gap: 10 }}>
            <TouchableOpacity
              onPress={() => {
                onTriggerHaptic();
                onLogout();
              }}
              activeOpacity={0.85}
              style={{
                height: 46,
                borderRadius: 14,
                backgroundColor: '#DC2626',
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
                {isUrdu ? 'لاگ آؤٹ' : 'Log Out'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                onTriggerHaptic();
                setScreen('main');
              }}
              activeOpacity={0.85}
              style={{
                height: 46,
                borderRadius: 14,
                backgroundColor: '#F1F5F9',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: '#475569',
                }}
              >
                {isUrdu ? 'منسوخ' : 'Cancel'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  }

  // New screen: Past Orders & Reviews (no popup/Modal)
  if (screen === 'orders') {
    return (
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 20, paddingBottom: 116 }}
      >
        <TouchableOpacity
          onPress={() => {
            onTriggerHaptic();
            setScreen('main');
          }}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: 14,
            gap: 8,
          }}
        >
          <ArrowLeft size={18} color="#0C4A6E" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14,
              color: '#0C4A6E',
            }}
          >
            {isUrdu ? 'واپس پروفائل پر' : 'Back to Profile'}
          </Text>
        </TouchableOpacity>

        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 22,
            color: '#0C4A6E',
            marginBottom: 14,
          }}
        >
          {isUrdu ? 'گزشتہ آرڈرز اور ریویوز' : 'Orders & Reviews'}
        </Text>

        {completedOrders.length === 0 ? (
          <View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 20,
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 13.5,
                color: '#64748B',
              }}
            >
              {isUrdu
                ? 'ابھی تک کوئی مکمل آرڈر موجود نہیں ہے۔'
                : 'No completed orders yet.'}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {completedOrders.map((order) => {
              const selectedRating =
                draftRatings[order.orderId] ?? order.rating ?? 0;
              const commentValue =
                draftComments[order.orderId] !== undefined
                  ? draftComments[order.orderId]
                  : order.comment;
              const isSubmitting = submittingReviewOrderId === order.orderId;

              return (
                <View
                  key={order.orderId}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 20,
                    padding: 16,
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginBottom: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 15,
                        color: '#0C4A6E',
                      }}
                    >
                      {order.plantName}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Inter_500Medium',
                        fontSize: 12,
                        color: '#64748B',
                      }}
                    >
                      {order.completedAt}
                    </Text>
                  </View>

                  <Text
                    style={{
                      fontFamily: 'Inter_400Regular',
                      fontSize: 12.5,
                      color: '#475569',
                      marginBottom: 12,
                    }}
                  >
                    {order.orderNumber} • {order.itemsSummary} • Rs.{' '}
                    {order.totalAmount}
                  </Text>

                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = star <= selectedRating;
                      return (
                        <TouchableOpacity
                          key={star}
                          onPress={() => {
                            onTriggerHaptic();
                            setDraftRatings((prev) => ({
                              ...prev,
                              [order.orderId]: star,
                            }));
                          }}
                          activeOpacity={0.8}
                        >
                          <Star
                            size={24}
                            color={active ? '#F59E0B' : '#CBD5E1'}
                            fill={active ? '#F59E0B' : 'transparent'}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <TextInput
                    value={commentValue}
                    onChangeText={(text) =>
                      setDraftComments((prev) => ({
                        ...prev,
                        [order.orderId]: text,
                      }))
                    }
                    placeholder={
                      isUrdu
                        ? 'مالک کے لیے تبصرہ لکھیں...'
                        : 'Write a comment for the owner...'
                    }
                    multiline
                    style={{
                      minHeight: 72,
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: '#CBD5E1',
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      fontFamily: 'Inter_400Regular',
                      fontSize: 13,
                      color: '#0C4A6E',
                      textAlignVertical: 'top',
                      marginBottom: 10,
                    }}
                  />

                  <TouchableOpacity
                    disabled={isSubmitting || selectedRating < 1}
                    onPress={() => {
                      onTriggerHaptic();
                      void onSubmitOrderReview(
                        order.orderId,
                        order.plantId,
                        selectedRating,
                        commentValue
                      );
                    }}
                    activeOpacity={0.85}
                    style={{
                      height: 42,
                      borderRadius: 12,
                      backgroundColor: '#0284C7',
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: isSubmitting || selectedRating < 1 ? 0.55 : 1,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 13.5,
                        color: '#FFFFFF',
                      }}
                    >
                      {isSubmitting
                        ? isUrdu
                          ? 'محفوظ ہو رہا ہے...'
                          : 'Saving...'
                        : order.rating
                        ? isUrdu
                          ? 'ریویو اپڈیٹ کریں'
                          : 'Update Review'
                        : isUrdu
                        ? 'ریویو محفوظ کریں'
                        : 'Submit Review'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 116 }}
    >
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 22,
          color: '#0C4A6E',
          marginBottom: 16,
        }}
      >
        {isUrdu ? 'پروفائل اور ڈلیوری پتہ' : 'Account & Delivery Address'}
      </Text>

      {/* Main Identity & Delivery Card */}
      <View
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 22,
          padding: 18,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          marginBottom: 16,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 14,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: '#E0F2FE',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <User size={22} color="#0284C7" />
            </View>

            <View style={{ flex: 1 }}>
              {customerId ? (
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 11,
                    color: '#0284C7',
                  }}
                >
                  {customerId}
                </Text>
              ) : null}
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 18,
                  color: '#0C4A6E',
                  marginTop: 1,
                }}
              >
                {cleanName}
              </Text>
              {contactMeta ? (
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 12.5,
                    color: '#64748B',
                    marginTop: 1,
                  }}
                >
                  {contactMeta}
                </Text>
              ) : null}
            </View>
          </View>

          <TouchableOpacity
            onPress={onOpenEditProfile}
            activeOpacity={0.85}
            style={{
              backgroundColor: '#F0F9FF',
              borderWidth: 1,
              borderColor: '#BAE6FD',
              paddingHorizontal: 12,
              paddingVertical: 7,
              borderRadius: 10,
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 12,
                color: '#0284C7',
              }}
            >
              {isUrdu ? 'ترمیم' : 'Edit'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Delivery Address Box */}
        <View
          style={{
            backgroundColor: '#F0F9FF',
            borderWidth: 1,
            borderColor: '#BAE6FD',
            padding: 13,
            borderRadius: 14,
          }}
        >
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 10.5,
              color: '#0284C7',
              marginBottom: 4,
            }}
          >
            {isUrdu ? 'ڈلیوری کا پتہ' : 'DELIVERY ADDRESS'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <MapPin
              size={16}
              color="#0284C7"
              style={{ marginTop: 2, marginRight: 8 }}
            />
            <Text
              style={{
                flex: 1,
                fontFamily: 'Inter_500Medium',
                fontSize: 13,
                color: '#0C4A6E',
                lineHeight: 18,
              }}
            >
              {formattedAddress}
            </Text>
          </View>
        </View>
      </View>

      {/* Orders & Reviews */}
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 14,
          color: '#0C4A6E',
          marginBottom: 10,
        }}
      >
        {isUrdu ? 'آرڈرز' : 'Orders'}
      </Text>

      <View
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          overflow: 'hidden',
          marginBottom: 16,
        }}
      >
        <TouchableOpacity
          onPress={() => {
            onTriggerHaptic();
            setScreen('orders');
          }}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 15,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: '#F0F9FF',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <PackageCheck size={16} color="#0284C7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'گزشتہ آرڈرز اور ریویوز' : 'Past Orders & Reviews'}
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: '#64748B',
                  marginTop: 1,
                }}
              >
                {isUrdu
                  ? `${completedOrders.length} مکمل آرڈرز`
                  : `${completedOrders.length} completed orders`}
              </Text>
            </View>
          </View>
          <ArrowRight size={16} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Support & Complaints Group */}
      <Text
        style={{
          fontFamily: 'PlusJakartaSans_700Bold',
          fontSize: 14,
          color: '#0C4A6E',
          marginBottom: 10,
        }}
      >
        {isUrdu ? 'مدد اور شکایات' : 'Help & Support'}
      </Text>

      <View
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 20,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          overflow: 'hidden',
        }}
      >
        <TouchableOpacity
          onPress={onCallSupport}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 15,
            borderBottomWidth: 1,
            borderBottomColor: '#F1F5F9',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: '#F0F9FF',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <PhoneCall size={16} color="#0284C7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'ہیلپ لائن پر کال کریں' : 'Call Support'}
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: '#64748B',
                  marginTop: 1,
                }}
              >
                {isUrdu
                  ? 'آرڈر یا سپلائر میں مدد کے لیے کال کریں'
                  : 'Speak with support regarding orders or plants'}
              </Text>
            </View>
          </View>
          <ArrowRight size={16} color="#94A3B8" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            onTriggerHaptic();
            onOpenComplaintModal();
          }}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingVertical: 15,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                backgroundColor: '#FEF2F2',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <Bell size={16} color="#DC2626" />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 13.5,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'شکایت درج کریں' : 'File a Complaint'}
              </Text>
              <Text
                style={{
                  fontFamily: 'Inter_400Regular',
                  fontSize: 11.5,
                  color: '#64748B',
                  marginTop: 1,
                }}
              >
                {isUrdu
                  ? 'ڈلیوری، پانی کے معیار یا کھاتہ کا مسئلہ رپورٹ کریں'
                  : 'Report late delivery, water quality, or Khata issue'}
              </Text>
            </View>
          </View>
          <ArrowRight size={16} color="#94A3B8" />
        </TouchableOpacity>
      </View>

      {/* Log Out Button */}
      <TouchableOpacity
        onPress={() => {
          onTriggerHaptic();
          setScreen('logout');
        }}
        activeOpacity={0.85}
        style={{
          marginTop: 18,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#FEF2F2',
          borderWidth: 1,
          borderColor: '#FECACA',
          paddingVertical: 14,
          borderRadius: 16,
        }}
      >
        <LogOut size={17} color="#DC2626" />
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 14,
            color: '#DC2626',
            marginLeft: 8,
          }}
        >
          {isUrdu ? 'لاگ آؤٹ کریں' : 'Log Out'}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
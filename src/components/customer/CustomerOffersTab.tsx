import React from 'react';
import { View, Text, TouchableOpacity, ScrollView, Image } from 'react-native';
import { Tag } from 'lucide-react-native';
import { PROMO_BANNER_IMAGES, PromoBannerItem } from './CustomerHomeTab';

export interface OfferRecord extends PromoBannerItem {
  title: string;
  urduTitle?: string;
  subtitle?: string;
  urduSubtitle?: string;
  badgeText?: string;
}

interface CustomerOffersTabProps {
  isUrdu: boolean;
  appliedDiscount: number;
  offers: OfferRecord[];
  onClaimBanner: (banner: PromoBannerItem) => void;
}

export function CustomerOffersTab({
  isUrdu,
  appliedDiscount,
  offers,
  onClaimBanner,
}: CustomerOffersTabProps) {
  const safeOffers = Array.isArray(offers) ? offers : [];
  const safeDiscount = Math.max(0, Number(appliedDiscount || 0));

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ padding: 20, paddingBottom: 110 }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 6,
        }}
      >
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 22,
            color: '#0C4A6E',
          }}
        >
          {isUrdu ? 'آفرز اور اسپانسر ڈیلز' : 'Offers & Partner Deals'}
        </Text>

        {safeDiscount > 0 ? (
          <View
            style={{
              backgroundColor: '#DCFCE7',
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 999,
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                color: '#15803D',
              }}
            >
              {isUrdu
                ? `Rs. ${safeDiscount} رعایت فعال`
                : `-Rs. ${safeDiscount} Active`}
            </Text>
          </View>
        ) : null}
      </View>

      <Text
        style={{
          fontFamily: 'Inter_400Regular',
          fontSize: 12.5,
          color: '#64748B',
          marginBottom: 16,
        }}
      >
        {isUrdu
          ? 'اگلے آرڈر پر رعایت لاگو کرنے کے لیے آفر منتخب کریں۔'
          : 'Tap any promo offer below to apply its deal on your next refill.'}
      </Text>

      {safeOffers.length === 0 ? (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 20,
            padding: 26,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            alignItems: 'center',
          }}
        >
          <Tag size={28} color="#94A3B8" />
          <Text
            style={{
              fontFamily: 'PlusJakartaSans_700Bold',
              fontSize: 14.5,
              color: '#0C4A6E',
              marginTop: 10,
            }}
          >
            {isUrdu ? 'ابھی کوئی آفر دستیاب نہیں ہے' : 'No Active Offers Yet'}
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
              ? 'نئی پروموشنل ڈیلز اور ڈسکاؤنٹس دستیاب ہوتے ہی یہاں نظر آئیں گے۔'
              : 'Promotional deals and discounts from RO suppliers will appear here once published.'}
          </Text>
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {safeOffers.map((offer, idx) => {
            const perBottleDiscount = Math.max(
              0,
              Number(offer.promoDiscountPerBottle || 0)
            );
            const cleanBadge = String(offer.badgeText || '').trim();
            const badgeLabel =
              perBottleDiscount > 0
                ? isUrdu
                  ? `-Rs. ${perBottleDiscount} / بوتل`
                  : `-Rs. ${perBottleDiscount}/jar`
                : cleanBadge;

            const displayTitle = isUrdu
              ? offer.urduTitle || offer.title
              : offer.title;
            const displaySubtitle = isUrdu
              ? offer.urduSubtitle || offer.subtitle
              : offer.subtitle;

            return (
              <TouchableOpacity
                key={offer.id}
                onPress={() => onClaimBanner(offer)}
                activeOpacity={0.9}
                style={{
                  borderRadius: 20,
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  backgroundColor: '#FFFFFF',
                }}
              >
                <View style={{ height: 140, backgroundColor: '#E0F2FE' }}>
                  <Image
                    source={
                      PROMO_BANNER_IMAGES[idx % PROMO_BANNER_IMAGES.length]
                    }
                    resizeMode="cover"
                    style={{ width: '100%', height: '100%' }}
                  />
                </View>

                <View style={{ padding: 14 }}>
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
                        flex: 1,
                        fontFamily: 'PlusJakartaSans_700Bold',
                        fontSize: 14.5,
                        color: '#0C4A6E',
                      }}
                    >
                      {displayTitle}
                    </Text>

                    {badgeLabel ? (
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
                            fontSize: 11,
                            color: '#0284C7',
                          }}
                        >
                          {badgeLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {displaySubtitle ? (
                    <Text
                      style={{
                        fontFamily: 'Inter_400Regular',
                        fontSize: 12,
                        color: '#64748B',
                        marginTop: 4,
                      }}
                    >
                      {displaySubtitle}
                    </Text>
                  ) : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}
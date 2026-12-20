import React, { useState, useRef, useEffect, ComponentRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Platform,
  Animated,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import {
  Home,
  Store,
  Building2,
  Droplets,
  BookOpenCheck,
  Truck,
  ArrowRight,
  ArrowLeft,
  Globe,
  CheckCircle2,
  ShieldCheck,
  MapPin,
  PhoneCall,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';

const APP_LOGO = require('../../assets/images/paani_point_logo_mascot_scooter.png');

interface FirstInstallIntroProps {
  onComplete: () => void;
}

type VenueId = 'home' | 'shop' | 'office' | 'mosque';

function MosqueIcon({
  size = 18,
  color = '#0D9488',
}: {
  size?: number;
  color?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 21V9M20 21V9M3 9h2M19 9h2M4 6.5V5M20 6.5V5M7 13c0-3.2 2.2-5.5 5-6.5 2.8 1 5 3.3 5 6.5M12 4v2.5M3 21h18M7 13v8M17 13v8M10.5 21v-3.5a1.5 1.5 0 0 1 3 0V21"
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const SLIDES = [
  {
    id: 'venues',
    badge: 'HOME • SHOP • OFFICE • MOSQUE',
    urduBadge: 'گھر • دکان • آفس • مسجد',
    title: '19L Pure RO Water in 1 Tap',
    urduTitle: 'گھر، دکان، آفس اور مسجد کے لیے صاف پانی',
    description:
      'Order sealed, lab-tested 19L mineral water bottles directly from your neighborhood Karachi RO plant—built for homes, shops, offices, and mosques.',
    urduDescription:
      'کراچی کے مستند آر او پلانٹس سے سیل بند 19 لیٹر بوتلیں اپنے گھر، دکان، آفس یا مسجد کے لیے صرف ایک کلک میں منگوائیں۔',
    accent: '#0284C7',
    bgTint: '#E0F2FE',
  },
  {
    id: 'khata',
    badge: 'LIVE DIGITAL KHATA',
    urduBadge: 'شفاف ڈیجیٹل کھاتہ',
    title: 'Zero Parchi & Bottle Disputes',
    urduTitle: 'پرچی اور خالی بوتلوں کے حساب کی جھنجھٹ ختم',
    description:
      'Every full bottle delivered, empty bottle returned, and monthly rupee balance updates automatically on your phone in real time.',
    urduDescription:
      'ہر بھری بوتل، واپس کی گئی خالی بوتل اور ماہانہ بل کا مکمل ریکارڈ خودکار طریقے سے آپ کے موبائل پر محفوظ رہتا ہے۔',
    accent: '#0D9488',
    bgTint: '#CCFBF1',
  },
  {
    id: 'rider',
    badge: 'PLANT-ASSIGNED RIDERS',
    urduBadge: 'پلانٹ کے اپنے رائیڈرز',
    title: 'Verified Riders Straight to Your Door',
    urduTitle: 'آپ کے علاقے کے پلانٹ رائیڈر سیدھا دروازے پر',
    description:
      'Pick your local RO plant in Karachi and track its dedicated rider from plant dispatch right to your doorstep.',
    urduDescription:
      'اپنے قریبی آر او پلانٹ کا انتخاب کریں اور پلانٹ کے مخصوص رائیڈر کی ڈلیوری لائیو ٹریک کریں۔',
    accent: '#0C4A6E',
    bgTint: '#E0F2FE',
  },
];

const VENUE_ROWS: {
  id: VenueId;
  label: string;
  urdu: string;
  bottles: string;
  accent: string;
  tint: string;
}[][] = [
  [
    {
      id: 'home',
      label: 'Home',
      urdu: 'گھر',
      bottles: '2 Bottles',
      accent: '#0284C7',
      tint: '#E0F2FE',
    },
    {
      id: 'shop',
      label: 'Shop',
      urdu: 'دکان',
      bottles: '2 Bottles',
      accent: '#D97706',
      tint: '#FEF3C7',
    },
  ],
  [
    {
      id: 'office',
      label: 'Office',
      urdu: 'آفس',
      bottles: '3 Bottles',
      accent: '#0C4A6E',
      tint: '#E0F2FE',
    },
    {
      id: 'mosque',
      label: 'Mosque',
      urdu: 'مسجد',
      bottles: '5+ Bottles',
      accent: '#0D9488',
      tint: '#CCFBF1',
    },
  ],
];

export function FirstInstallIntro({ onComplete }: FirstInstallIntroProps) {
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedVenue, setSelectedVenue] = useState<VenueId>('home');
  const [lang, setLang] = useState<'en' | 'ur'>('en');

  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const cardPopAnim = useRef(new Animated.Value(1)).current;
  const useNative = Platform.OS !== 'web';

  const isUrdu = lang === 'ur';
  const isLastSlide = activeIndex === SLIDES.length - 1;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.out(Easing.ease),
          useNativeDriver: useNative,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 600,
          easing: Easing.in(Easing.ease),
          useNativeDriver: useNative,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim, useNative]);
  useEffect(() => {
    cardPopAnim.setValue(0.96);
    Animated.spring(cardPopAnim, {
      toValue: 1,
      friction: 7,
      tension: 65,
      useNativeDriver: useNative,
    }).start();
  }, [activeIndex, cardPopAnim, useNative]);

  const goToSlide = (targetIndex: number) => {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, targetIndex));
    setActiveIndex(clamped);
    scrollRef.current?.scrollTo({
      x: clamped * width,
      y: 0,
      animated: true,
    });
  };

  const handleNext = () => {
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    if (isLastSlide) {
      onComplete();
    } else {
      goToSlide(activeIndex + 1);
    }
  };

  const handleBack = () => {
    if (activeIndex > 0) {
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
      goToSlide(activeIndex - 1);
    }
  };

  const handleScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / width);
    if (index >= 0 && index < SLIDES.length && index !== activeIndex) {
      setActiveIndex(index);
    }
  };

  const renderVenueIcon = (id: VenueId, color: string) => {
    if (id === 'home') return <Home size={18} color={color} strokeWidth={2.2} />;
    if (id === 'shop') return <Store size={18} color={color} strokeWidth={2.2} />;
    if (id === 'office') return <Building2 size={18} color={color} strokeWidth={2.2} />;
    return <MosqueIcon size={19} color={color} />;
  };

  const renderSlideArtwork = (slideId: string) => {
    if (slideId === 'venues') {
      return (
        <View style={{ alignItems: 'center', width: '100%' }}>
          {/* Mascot inside Glowing Halo */}
          <View
            style={{
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <View
              style={{
                position: 'absolute',
                width: 146,
                height: 146,
                borderRadius: 73,
                backgroundColor: 'rgba(255, 255, 255, 0.9)',
                borderWidth: 1.5,
                borderColor: '#BAE6FD',
              }}
            />
            <Image
              source={APP_LOGO}
              style={{
                width: 164,
                height: 164,
                resizeMode: 'contain',
              }}
            />
          </View>

          {/* 2x2 Grid: Home, Shop, Office, Mosque */}
          <View style={{ width: '100%', gap: 9 }}>
            {VENUE_ROWS.map((row, rIdx) => (
              <View key={rIdx} style={{ flexDirection: 'row', gap: 9 }}>
                {row.map((v) => {
                  const active = selectedVenue === v.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => {
                        if (Platform.OS !== 'web') {
                          Haptics.selectionAsync().catch(() => {});
                        }
                        setSelectedVenue(v.id);
                      }}
                      activeOpacity={0.85}
                      style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        backgroundColor: '#FFFFFF',
                        borderRadius: 16,
                        paddingVertical: 11,
                        paddingHorizontal: 11,
                        borderWidth: active ? 1.8 : 1,
                        borderColor: active ? v.accent : '#E2E8F0',
                        shadowColor: '#0C4A6E',
                        shadowOffset: { width: 0, height: 3 },
                        shadowOpacity: active ? 0.08 : 0.03,
                        shadowRadius: 6,
                        elevation: active ? 2 : 1,
                      }}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          backgroundColor: active ? v.tint : '#F1F5F9',
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginRight: 9,
                          flexShrink: 0,
                        }}
                      >
                        {renderVenueIcon(v.id, v.accent)}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 13,
                            color: '#0C4A6E',
                          }}
                        >
                          {isUrdu ? v.urdu : v.label}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 10.5,
                            color: v.accent,
                            marginTop: 1,
                          }}
                        >
                          {v.bottles}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      );
    }

    if (slideId === 'khata') {
      return (
        <View
          style={{
            width: '100%',
            backgroundColor: '#FFFFFF',
            borderRadius: 24,
            padding: 18,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            shadowColor: '#0C4A6E',
            shadowOffset: { width: 0, height: 6 },
            shadowOpacity: 0.06,
            shadowRadius: 14,
            elevation: 2,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 16,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flex: 1,
                marginRight: 10,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  backgroundColor: '#CCFBF1',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 10,
                  flexShrink: 0,
                }}
              >
                <BookOpenCheck size={19} color="#0D9488" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'PlusJakartaSans_700Bold',
                    fontSize: 14,
                    color: '#0C4A6E',
                  }}
                >
                  {isUrdu ? 'ماہانہ ڈیجیٹل کھاتہ' : 'Digital Khata'}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: 'Inter_500Medium',
                    fontSize: 11.5,
                    color: '#64748B',
                    marginTop: 1,
                  }}
                >
                  {isUrdu ? 'المدینہ آر او پلانٹ' : 'Al-Madina RO Plant'}
                </Text>
              </View>
            </View>

            <View
              style={{
                backgroundColor: '#DCFCE7',
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 999,
                flexShrink: 0,
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 10.5,
                  color: '#15803D',
                }}
              >
                {isUrdu ? 'تصدیق شدہ' : '100% Synced'}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
            <View
              style={{
                flex: 1,
                backgroundColor: '#F0F9FF',
                borderRadius: 14,
                paddingVertical: 12,
                paddingHorizontal: 9,
                borderWidth: 1,
                borderColor: '#BAE6FD',
                justifyContent: 'space-between',
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 10.5,
                  color: '#0284C7',
                }}
              >
                {isUrdu ? 'بھری بوتلیں' : 'Full Bottles'}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 18,
                  color: '#0C4A6E',
                  marginTop: 5,
                }}
              >
                14
              </Text>
            </View>

            <View
              style={{
                flex: 1,
                backgroundColor: '#F0FDFA',
                borderRadius: 14,
                paddingVertical: 12,
                paddingHorizontal: 9,
                borderWidth: 1,
                borderColor: '#99F6E4',
                justifyContent: 'space-between',
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 10.5,
                  color: '#0D9488',
                }}
              >
                {isUrdu ? 'خالی واپسی' : 'Empty Back'}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 18,
                  color: '#0F766E',
                  marginTop: 5,
                }}
              >
                14
              </Text>
            </View>

            <View
              style={{
                flex: 1,
                backgroundColor: '#F8FAFC',
                borderRadius: 14,
                paddingVertical: 12,
                paddingHorizontal: 9,
                borderWidth: 1,
                borderColor: '#E2E8F0',
                justifyContent: 'space-between',
              }}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 10.5,
                  color: '#64748B',
                }}
              >
                {isUrdu ? 'کل حساب' : 'Balance'}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 16.5,
                  color: '#0C4A6E',
                  marginTop: 5,
                }}
              >
                Rs. 2,100
              </Text>
            </View>
          </View>

          {/* Recent Drop Row */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: '#F8FAFC',
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: '#E2E8F0',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
              <CheckCircle2 size={15} color="#0D9488" style={{ flexShrink: 0 }} />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 11.5,
                  color: '#334155',
                  marginLeft: 7,
                }}
              >
                {isUrdu
                  ? 'آج کی ڈلیوری: 2 بھری • 2 خالی'
                  : 'Today: 2 Full Dropped • 2 Empty Back'}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11.5,
                color: '#0284C7',
                marginLeft: 8,
              }}
            >
              Rs. 300
            </Text>
          </View>
        </View>
      );
    }

    return (
      <View
        style={{
          width: '100%',
          backgroundColor: '#FFFFFF',
          borderRadius: 24,
          padding: 18,
          borderWidth: 1,
          borderColor: '#E2E8F0',
          shadowColor: '#0C4A6E',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.06,
          shadowRadius: 14,
          elevation: 2,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              flex: 1,
              marginRight: 10,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: '#E0F2FE',
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 10,
                flexShrink: 0,
              }}
            >
              <Truck size={20} color="#0284C7" />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 14,
                  color: '#0C4A6E',
                }}
              >
                {isUrdu ? 'رائیڈر کامران' : 'Rider Kamran'}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 11.5,
                  color: '#64748B',
                  marginTop: 1,
                }}
              >
                {isUrdu ? 'ایف بی ایریا بلاک 14' : 'Federal B Area • Block 14'}
              </Text>
            </View>
          </View>

          <View
            style={{
              backgroundColor: '#E0F2FE',
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11,
                color: '#0284C7',
              }}
            >
              15 min
            </Text>
          </View>
        </View>

        <View
          style={{
            backgroundColor: '#F8FAFC',
            borderRadius: 14,
            padding: 13,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            marginBottom: 12,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 9,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                flex: 1,
                marginRight: 8,
              }}
            >
              <Droplets size={14} color="#0284C7" style={{ flexShrink: 0 }} />
              <Text
                numberOfLines={1}
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12.5,
                  color: '#0C4A6E',
                  marginLeft: 5,
                }}
              >
                2 × 19L Sealed RO Bottles
              </Text>
            </View>
            <Text
              numberOfLines={1}
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 11.5,
                color: '#0D9488',
                flexShrink: 0,
              }}
            >
              On the Way
            </Text>
          </View>

          <View
            style={{
              height: 7,
              backgroundColor: '#E2E8F0',
              borderRadius: 999,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: '74%',
                height: '100%',
                backgroundColor: '#0284C7',
                borderRadius: 999,
              }}
            />
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <MapPin size={13} color="#0284C7" style={{ flexShrink: 0 }} />
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                fontFamily: 'Inter_500Medium',
                fontSize: 11.5,
                color: '#64748B',
                marginLeft: 5,
              }}
            >
              {isUrdu
                ? 'پلانٹ کا تصدیق شدہ رائیڈر'
                : 'Dedicated RO Plant Staff Rider'}
            </Text>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: '#F0FDFA',
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 999,
              marginLeft: 8,
            }}
          >
            <PhoneCall size={11} color="#0D9488" />
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 10.5,
                color: '#0D9488',
                marginLeft: 4,
              }}
            >
              1-Tap Call
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <LinearGradient
        colors={['#E0F2FE', '#F0F9FF', '#F8FAFC']}
        locations={[0, 0.75, 1]}
        style={{
          paddingHorizontal: 20,
          paddingTop: 10,
          paddingBottom: 6,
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
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              borderWidth: 1,
              borderColor: '#BAE6FD',
              paddingHorizontal: 11,
              paddingVertical: 5,
              borderRadius: 999,
            }}
          >
            <View
              style={{
                width: 12,
                height: 12,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 6,
              }}
            >
              <Animated.View
                style={{
                  position: 'absolute',
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: '#0D9488',
                  opacity: pulseAnim.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [0.65, 0.15, 0],
                  }),
                  transform: [
                    {
                      scale: pulseAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [1, 2.1],
                      }),
                    },
                  ],
                }}
              />
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: '#0D9488',
                }}
              />
            </View>
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 11,
                color: '#0C4A6E',
              }}
            >
              {isUrdu ? 'کراچی • لائیو سروس' : 'Karachi • Live Dispatch'}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <TouchableOpacity
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                setLang((prev) => (prev === 'en' ? 'ur' : 'en'));
              }}
              activeOpacity={0.8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: '#FFFFFF',
                borderWidth: 1,
                borderColor: '#BAE6FD',
                paddingHorizontal: 11,
                paddingVertical: 5,
                borderRadius: 999,
              }}
            >
              <Globe size={13} color="#0284C7" />
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 11.5,
                  color: '#0C4A6E',
                  marginLeft: 5,
                }}
              >
                {isUrdu ? 'English' : 'اردو'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onComplete}
              activeOpacity={0.75}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Inter_600SemiBold',
                  fontSize: 12.5,
                  color: '#64748B',
                }}
              >
                {isUrdu ? 'چھوڑیں' : 'Skip'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      <Svg
        width="100%"
        height={16}
        viewBox="0 0 375 16"
        preserveAspectRatio="none"
        style={{ marginTop: -4 }}
      >
        <Path
          d="M0 5 Q93.75 16 187.5 5 T375 5 L375 16 L0 16 Z"
          fill="#F8FAFC"
        />
      </Svg>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        scrollEventThrottle={16}
        style={{ flex: 1 }}
      >
        {SLIDES.map((slide) => (
          <View
            key={slide.id}
            style={{
              width,
              flex: 1,
              justifyContent: 'flex-start',
              paddingTop: 14,
              paddingHorizontal: 22,
            }}
          >
            <Animated.View
              style={{
                transform: [{ scale: cardPopAnim }],
                marginBottom: 22,
              }}
            >
              {renderSlideArtwork(slide.id)}
            </Animated.View>

            <View
              style={{
                alignSelf: isUrdu ? 'flex-end' : 'flex-start',
                backgroundColor: slide.bgTint,
                paddingHorizontal: 11,
                paddingVertical: 4.5,
                borderRadius: 8,
                marginBottom: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: 'PlusJakartaSans_700Bold',
                  fontSize: 10.5,
                  color: slide.accent,
                  letterSpacing: 0.5,
                }}
              >
                {isUrdu ? slide.urduBadge : slide.badge}
              </Text>
            </View>

            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 23,
                color: '#0C4A6E',
                lineHeight: 30,
                marginBottom: 8,
                textAlign: isUrdu ? 'right' : 'left',
              }}
            >
              {isUrdu ? slide.urduTitle : slide.title}
            </Text>

            <Text
              style={{
                fontFamily: 'Inter_400Regular',
                fontSize: 14,
                color: '#64748B',
                lineHeight: 21,
                textAlign: isUrdu ? 'right' : 'left',
              }}
            >
              {isUrdu ? slide.urduDescription : slide.description}
            </Text>
          </View>
        ))}
      </ScrollView>

      <View
        style={{
          paddingHorizontal: 22,
          paddingBottom: 20,
          paddingTop: 6,
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 8,
            marginBottom: 16,
          }}
        >
          {SLIDES.map((s, idx) => {
            const active = idx === activeIndex;
            return (
              <TouchableOpacity
                key={s.id}
                onPress={() => goToSlide(idx)}
                activeOpacity={0.8}
                hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
                style={{
                  width: active ? 28 : 9,
                  height: 9,
                  borderRadius: 999,
                  backgroundColor: active ? '#0284C7' : '#CBD5E1',
                }}
              />
            );
          })}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          {activeIndex > 0 ? (
            <TouchableOpacity
              onPress={handleBack}
              activeOpacity={0.85}
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: '#FFFFFF',
                borderWidth: 1.5,
                borderColor: '#CBD5E1',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ArrowLeft size={20} color="#0C4A6E" strokeWidth={2.3} />
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={handleNext}
            activeOpacity={0.88}
            style={{
              flex: 1,
              height: 52,
              borderRadius: 16,
              backgroundColor: isLastSlide ? '#0C4A6E' : '#0284C7',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              style={{
                fontFamily: 'PlusJakartaSans_700Bold',
                fontSize: 15.5,
                color: '#FFFFFF',
                marginRight: 8,
              }}
            >
              {isLastSlide
                ? isUrdu
                  ? 'لاگ ان پر جائیں'
                  : 'Get Started'
                : isUrdu
                ? 'اگلا'
                : 'Next'}
            </Text>
            <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.4} />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
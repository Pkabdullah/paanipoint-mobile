import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  ComponentRef,
} from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Image,
  Platform,
  Animated,
  Easing,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import {
  User,
  Truck,
  Building2,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  RotateCcw,
  ShieldCheck,
  BookOpenCheck,
  Zap,
  Globe,
  Lock,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { supabase } from '../lib/supabase';
import { requestOtp, verifyOtpAndLogin } from '../services/authService';

const APP_LOGO = require('../../assets/images/paani_point_logo_mascot_scooter.png');

export type UserRole = 'customer' | 'rider' | 'owner';

export interface AuthSession {
  phone: string;
  role: UserRole;
  userId?: string;
  fullName?: string;
  status?: 'active' | 'blocked';
  blockedReason?: string | null;
}

interface LoginScreenProps {
  onAuthenticated: (session: AuthSession) => void;
  onReplayIntro: () => void;
  isActive?: boolean;
}

const ROLES: {
  id: UserRole;
  label: string;
  urduLabel: string;
  subtitle: string;
  urduSubtitle: string;
  accent: string;
  bgTint: string;
  icon: typeof User;
}[] = [
  {
    id: 'customer',
    label: 'Customer',
    urduLabel: 'کسٹمر',
    subtitle: 'Order 19L RO jars & view your monthly digital khata',
    urduSubtitle: '19 لیٹر صاف آر او پانی منگوائیں اور ماہانہ کھاتہ دیکھیں',
    accent: '#0284C7',
    bgTint: '#E0F2FE',
    icon: User,
  },
  {
    id: 'rider',
    label: 'Rider',
    urduLabel: 'رائیڈر',
    subtitle: 'Manage daily route drops, empty returns & cash collection',
    urduSubtitle: 'روزانہ ڈلیوری، خالی بوتلیں اور کیش وصولی کا ریکارڈ رکھیں',
    accent: '#0D9488',
    bgTint: '#CCFBF1',
    icon: Truck,
  },
  {
    id: 'owner',
    label: 'Plant Owner',
    urduLabel: 'پلانٹ اونر',
    subtitle: 'Monitor RO plant dispatch, rider stock & total recovery',
    urduSubtitle: 'آر او پلانٹ ڈسپیچ، رائیڈر اسٹاک اور ریکوری مانیٹر کریں',
    accent: '#0C4A6E',
    bgTint: '#E0F2FE',
    icon: Building2,
  },
];

const BLOCKED_SUBSCRIBER_TAILS = new Set([
  '1234567',
  '2345678',
  '3456789',
  '4567890',
  '7654321',
  '8765432',
  '9876543',
  '0123456',
]);

function validatePkMobileInput(
  rawTenDigits: string,
  isUrdu: boolean
): { valid: boolean; e164: string; nationalDisplay: string; error?: string } {
  const digits = rawTenDigits.replace(/\D/g, '');
  if (!digits.startsWith('3') || digits.length !== 10) {
    return {
      valid: false,
      e164: '',
      nationalDisplay: '',
      error: isUrdu
        ? '3 سے شروع ہونے والا درست 10 ہندسوں کا موبائل نمبر درج کریں (مثلاً 300 1234567)'
        : 'Enter a valid 10-digit mobile number starting with 3 (e.g. 300 1234567)',
    };
  }

  const parsed = parsePhoneNumberFromString(digits, 'PK');
  if (
    !parsed ||
    parsed.country !== 'PK' ||
    !parsed.isValid() ||
    parsed.getType() !== 'MOBILE'
  ) {
    return {
      valid: false,
      e164: '',
      nationalDisplay: '',
      error: isUrdu
        ? 'درست پاکستانی موبائل نمبر درج کریں'
        : 'Enter a valid Pakistani mobile number',
    };
  }

  const subscriber7 = digits.slice(3);
  if (
    /^(\d)\1{6}$/.test(subscriber7) ||
    BLOCKED_SUBSCRIBER_TAILS.has(subscriber7)
  ) {
    return {
      valid: false,
      e164: '',
      nationalDisplay: '',
      error: isUrdu
        ? 'جعلی، ترتیب وار یا بار بار آنے والے ہندسے قابلِ قبول نہیں ہیں۔ اصل نمبر درج کریں'
        : 'Dummy, sequential, or repeated digit patterns are not allowed. Enter a real mobile number',
    };
  }

  return {
    valid: true,
    e164: parsed.number,
    nationalDisplay: parsed.formatNational().replace(/^0/, ''),
  };
}

export function LoginScreen({
  onAuthenticated,
  onReplayIntro,
  isActive = true,
}: LoginScreenProps) {
  const [role, setRole] = useState<UserRole>('customer');
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otp, setOtp] = useState(['', '', '', '']);
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(30);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const otpRefs = useRef<Array<ComponentRef<typeof TextInput> | null>>([]);
  const useNative = Platform.OS !== 'web';
  const isRoleLocked = step === 'otp';

  // Staggered entrance values (1: Logo, 2: Role Tabs, 3: Auth Card, 4: Footer)
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.86)).current;
  const logoTranslateY = useRef(new Animated.Value(-14)).current;

  const roleOpacity = useRef(new Animated.Value(0)).current;
  const roleTranslateY = useRef(new Animated.Value(18)).current;

  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslateY = useRef(new Animated.Value(22)).current;

  const footerOpacity = useRef(new Animated.Value(0)).current;
  const footerTranslateY = useRef(new Animated.Value(14)).current;

  // Step switch transition inside card
  const stepOpacity = useRef(new Animated.Value(1)).current;

  const hasAnimatedRef = useRef(false);

  const resetEntranceValues = useCallback(() => {
    logoOpacity.setValue(0);
    logoScale.setValue(0.88);
    logoTranslateY.setValue(-12);

    roleOpacity.setValue(0);
    roleTranslateY.setValue(16);

    cardOpacity.setValue(0);
    cardTranslateY.setValue(20);

    footerOpacity.setValue(0);
    footerTranslateY.setValue(12);
  }, [
    logoOpacity,
    logoScale,
    logoTranslateY,
    roleOpacity,
    roleTranslateY,
    cardOpacity,
    cardTranslateY,
    footerOpacity,
    footerTranslateY,
  ]);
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
    if (!isActive) {
      hasAnimatedRef.current = false;
      resetEntranceValues();
      return;
    }

    if (hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;

    Animated.stagger(115, [
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 55,
          useNativeDriver: useNative,
        }),
        Animated.timing(logoTranslateY, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
      Animated.parallel([
        Animated.timing(roleOpacity, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(roleTranslateY, {
          toValue: 0,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
      Animated.parallel([
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(cardTranslateY, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
      Animated.parallel([
        Animated.timing(footerOpacity, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
        Animated.timing(footerTranslateY, {
          toValue: 0,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: useNative,
        }),
      ]),
    ]).start();
  }, [
    isActive,
    resetEntranceValues,
    logoOpacity,
    logoScale,
    logoTranslateY,
    roleOpacity,
    roleTranslateY,
    cardOpacity,
    cardTranslateY,
    footerOpacity,
    footerTranslateY,
    useNative,
  ]);

  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const interval = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, [step, resendTimer]);

  const animateStepTransition = (
    nextStep: 'phone' | 'otp',
    after?: () => void
  ) => {
    Animated.timing(stepOpacity, {
      toValue: 0,
      duration: 130,
      useNativeDriver: useNative,
    }).start(() => {
      setStep(nextStep);
      Animated.timing(stepOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: useNative,
      }).start(after);
    });
  };

  const activeRole = ROLES.find((r) => r.id === role) || ROLES[0];
  const isUrdu = lang === 'ur';

  const handlePhoneChange = (text: string) => {
    const cleaned = text.replace(/\D/g, '').slice(0, 10);
    setPhoneDigits(cleaned);
    if (error) setError('');
  };

  const formatDisplayPhone = (digits: string) => {
    if (digits.length <= 3) return digits;
    return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  };

  const handleSendOtp = async () => {
    if (sendingOtp) return;

    const check = validatePkMobileInput(phoneDigits, isUrdu);
    if (!check.valid) {
      setError(check.error || 'Enter a valid Pakistani mobile number');
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
      }
      return;
    }

    try {
      setSendingOtp(true);
      setError('');

      // Server-side check in request-otp runs BEFORE creating an OTP or sending SMS
      await requestOtp(check.e164, role);

      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      setOtp(['', '', '', '']);
      setResendTimer(60);
      animateStepTransition('otp', () => {
        otpRefs.current[0]?.focus();
      });
    } catch (err: any) {
      const rawMessage = String(err?.message || '');
      const isRoleMismatch = /already registered as (customer|owner|rider)/i.test(
        rawMessage
      );

      if (isRoleMismatch) {
        setError(
          isUrdu
            ? 'یہ نمبر اس اکاؤنٹ کی قسم کے لیے استعمال نہیں ہو سکتا۔ دوسرا نمبر آزمائیں یا اوپر انتخاب تبدیل کریں۔'
            : 'This number cannot be used for this account type. Try another number or switch your selection above.'
        );
      } else {
        setError(
          rawMessage ||
            (isUrdu
              ? 'او ٹی پی بھیجنے میں مسئلہ آیا'
              : 'Could not send verification code')
        );
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleOtpChange = (val: string, index: number) => {
    const digit = val.replace(/\D/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (error) setError('');

    if (digit && index < 3) {
      otpRefs.current[index + 1]?.focus();
    }

    if (next.every((d) => d.length === 1)) {
      verifyCode(next.join(''));
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const verifyCode = async (code: string) => {
    if (verifyingOtp) return;

    const check = validatePkMobileInput(phoneDigits, isUrdu);
    if (!check.valid) {
      setError(check.error || 'Enter a valid Pakistani mobile number');
      return;
    }

    if (code.length !== 4) {
      setError(
        isUrdu
          ? 'براہ کرم 4 ہندسوں کا تصدیقی کوڈ درج کریں'
          : 'Please enter the 4-digit verification code'
      );
      return;
    }

    try {
      setVerifyingOtp(true);
      setError('');

      const user = await verifyOtpAndLogin({
        phone: check.e164,
        code,
        role,
      });

      if (user.status === 'blocked') {
        await supabase.auth.signOut().catch(() => {});
        setError(
          user.blocked_reason ||
            (isUrdu
              ? 'آپ کا اکاؤنٹ معطل کر دیا گیا ہے'
              : 'Your account has been suspended. Contact support.')
        );
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error
          ).catch(() => {});
        }
        return;
      }

      // Strict 1-phone = 1-role check: block login if existing account belongs to another role
      if (user.role && user.role !== role) {
        await supabase.auth.signOut().catch(() => {});
        const registeredRoleMeta = ROLES.find((r) => r.id === user.role);
        const registeredLabel = isUrdu
          ? registeredRoleMeta?.urduLabel || user.role
          : registeredRoleMeta?.label || user.role;
        const selectedLabel = isUrdu ? activeRole.urduLabel : activeRole.label;

        setError(
          isUrdu
            ? `یہ نمبر پہلے سے ${registeredLabel} اکاؤنٹ پر رجسٹرڈ ہے، اسے ${selectedLabel} کے لیے استعمال نہیں کیا جا سکتا۔`
            : `This number is already registered as ${registeredLabel} and cannot log in as ${selectedLabel}.`
        );
        if (Platform.OS !== 'web') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Error
          ).catch(() => {});
        }
        return;
      }

      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      }

      onAuthenticated({
        phone: check.e164,
        role,
        userId: user.id,
        fullName: user.full_name,
        status: user.status,
        blockedReason: user.blocked_reason,
      });
    } catch (err: any) {
      setError(
        err?.message ||
          (isUrdu ? 'غلط او ٹی پی کوڈ' : 'Incorrect 4-digit verification code')
      );
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => {}
        );
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleDemoFill = () => {
    if (verifyingOtp) return;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    const demoDigits = ['1', '2', '3', '4'];
    setOtp(demoDigits);
    setTimeout(() => {
      verifyCode('1234');
    }, 180);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'space-between',
            paddingBottom: 20,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Sky-Blue Curved Hero Header */}
          <View>
            <LinearGradient
              colors={['#E0F2FE', '#F0F9FF', '#F8FAFC']}
              locations={[0, 0.72, 1]}
              style={{
                paddingHorizontal: 20,
                paddingTop: 10,
                paddingBottom: 8,
              }}
            >
              {/* Stage 1: Top Utility Bar + Centered Mascot Logo */}
              <Animated.View
                style={{
                  opacity: logoOpacity,
                  transform: [{ translateY: logoTranslateY }],
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 4,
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
                </View>

                {/* Centered Mascot Logo with Soft Radial Backdrop */}
                <Animated.View
                  style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginTop: 2,
                    marginBottom: 4,
                    transform: [{ scale: logoScale }],
                  }}
                >
                  <View
                    style={{
                      position: 'absolute',
                      width: 210,
                      height: 210,
                      borderRadius: 105,
                      backgroundColor: 'rgba(255, 255, 255, 0.75)',
                      borderWidth: 1,
                      borderColor: 'rgba(186, 230, 253, 0.8)',
                    }}
                  />
                  <Image
                    source={APP_LOGO}
                    style={{
                      width: 236,
                      height: 236,
                      resizeMode: 'contain',
                    }}
                  />
                </Animated.View>
              </Animated.View>
            </LinearGradient>

            {/* Subtle Decorative Wave Divider */}
            <Svg
              width="100%"
              height={18}
              viewBox="0 0 375 18"
              preserveAspectRatio="none"
              style={{ marginTop: -6, marginBottom: 4 }}
            >
              <Path
                d="M0 6 Q93.75 18 187.5 6 T375 6 L375 18 L0 18 Z"
                fill="#F8FAFC"
              />
            </Svg>

            {/* Main Content Container */}
            <View style={{ paddingHorizontal: 22 }}>
              {/* Stage 2: Role Selector Tabs (Locked during OTP verification) */}
              <Animated.View
                style={{
                  opacity: roleOpacity,
                  transform: [{ translateY: roleTranslateY }],
                }}
              >
                <View
                  style={{
                    flexDirection: isUrdu ? 'row-reverse' : 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 8,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 11.5,
                      color: '#64748B',
                      textTransform: 'uppercase',
                      letterSpacing: 0.8,
                    }}
                  >
                    {isUrdu ? 'اپنا اکاؤنٹ منتخب کریں' : 'Continue As'}
                  </Text>

                  {isRoleLocked ? (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Lock size={11} color="#64748B" />
                      <Text
                        style={{
                          fontFamily: 'Inter_500Medium',
                          fontSize: 11,
                          color: '#64748B',
                        }}
                      >
                        {isUrdu ? 'او ٹی پی کے لیے لاک' : 'Locked for OTP'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View
                  style={{
                    flexDirection: 'row',
                    backgroundColor: '#E2E8F0',
                    borderRadius: 16,
                    padding: 4,
                    marginBottom: 16,
                    opacity: isRoleLocked ? 0.65 : 1,
                  }}
                >
                  {ROLES.map((item) => {
                    const selected = item.id === role;
                    const IconComp = item.icon;
                    return (
                      <TouchableOpacity
                        key={item.id}
                        disabled={isRoleLocked}
                        onPress={() => {
                          if (Platform.OS !== 'web') {
                            Haptics.selectionAsync().catch(() => {});
                          }
                          setRole(item.id);
                          if (error) setError('');
                        }}
                        activeOpacity={0.85}
                        style={{
                          flex: 1,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingVertical: 9.5,
                          borderRadius: 12,
                          backgroundColor: selected ? '#FFFFFF' : 'transparent',
                        }}
                      >
                        <IconComp
                          size={14}
                          color={selected ? item.accent : '#64748B'}
                          strokeWidth={2.3}
                        />
                        <Text
                          style={{
                            fontFamily: selected
                              ? 'PlusJakartaSans_700Bold'
                              : 'Inter_500Medium',
                            fontSize: 12.5,
                            color: selected ? '#0C4A6E' : '#64748B',
                            marginLeft: 5,
                          }}
                        >
                          {isUrdu ? item.urduLabel : item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </Animated.View>

              {/* Stage 3: Auth Card */}
              <Animated.View
                style={{
                  opacity: cardOpacity,
                  transform: [{ translateY: cardTranslateY }],
                  backgroundColor: '#FFFFFF',
                  borderRadius: 24,
                  padding: 20,
                  borderWidth: 1,
                  borderColor: '#E2E8F0',
                  shadowColor: '#0C4A6E',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.04,
                  shadowRadius: 14,
                  elevation: 2,
                }}
              >
                <Animated.View style={{ opacity: stepOpacity }}>
                  {step === 'phone' ? (
                    <>
                      <View
                        style={{
                          alignSelf: isUrdu ? 'flex-end' : 'flex-start',
                          backgroundColor: activeRole.bgTint,
                          paddingHorizontal: 10,
                          paddingVertical: 4,
                          borderRadius: 8,
                          marginBottom: 10,
                        }}
                      >
                        <Text
                          style={{
                            fontFamily: 'PlusJakartaSans_700Bold',
                            fontSize: 10.5,
                            color: activeRole.accent,
                            textTransform: 'uppercase',
                          }}
                        >
                          {isUrdu
                            ? `${activeRole.urduLabel} پورٹل`
                            : `${activeRole.label} Portal`}
                        </Text>
                      </View>

                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 22,
                          color: '#0C4A6E',
                          lineHeight: 29,
                          marginBottom: 5,
                          textAlign: isUrdu ? 'right' : 'left',
                        }}
                      >
                        {isUrdu
                          ? 'اپنا موبائل نمبر درج کریں'
                          : 'Enter your mobile number'}
                      </Text>

                      <Text
                        style={{
                          fontFamily: 'Inter_400Regular',
                          fontSize: 13,
                          color: '#64748B',
                          lineHeight: 19,
                          marginBottom: 16,
                          textAlign: isUrdu ? 'right' : 'left',
                        }}
                      >
                        {isUrdu ? activeRole.urduSubtitle : activeRole.subtitle}
                      </Text>

                      {/* +92 Input Box */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: '#F8FAFC',
                          borderWidth: 1.5,
                          borderColor: error ? '#EF4444' : '#CBD5E1',
                          borderRadius: 16,
                          paddingHorizontal: 14,
                          height: 54,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            paddingRight: 12,
                            borderRightWidth: 1,
                            borderRightColor: '#CBD5E1',
                            marginRight: 12,
                          }}
                        >
                          <Text style={{ fontSize: 16, marginRight: 6 }}>🇵🇰</Text>
                          <Text
                            style={{
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 16,
                              color: '#0C4A6E',
                            }}
                          >
                            +92
                          </Text>
                        </View>

                        <TextInput
                          value={formatDisplayPhone(phoneDigits)}
                          onChangeText={handlePhoneChange}
                          placeholder="300 1234567"
                          placeholderTextColor="#94A3B8"
                          keyboardType="number-pad"
                          maxLength={11}
                          style={{
                            flex: 1,
                            fontFamily: 'PlusJakartaSans_600SemiBold',
                            fontSize: 17,
                            color: '#0C4A6E',
                            letterSpacing: 0.6,
                          }}
                        />
                      </View>

                      {error ? (
                        <Text
                          style={{
                            fontFamily: 'Inter_500Medium',
                            fontSize: 12,
                            color: '#EF4444',
                            marginTop: 7,
                            textAlign: isUrdu ? 'right' : 'left',
                          }}
                        >
                          {error}
                        </Text>
                      ) : (
                        <Text
                          style={{
                            fontFamily: 'Inter_400Regular',
                            fontSize: 11.5,
                            color: '#94A3B8',
                            marginTop: 7,
                            textAlign: isUrdu ? 'right' : 'left',
                          }}
                        >
                          {isUrdu
                            ? 'ہم 4 ہندسوں کا ایس ایم ایس تصدیقی کوڈ بھیجیں گے'
                            : 'We’ll send a 4-digit SMS verification code.'}
                        </Text>
                      )}

                      <TouchableOpacity
                        onPress={handleSendOtp}
                        disabled={sendingOtp}
                        activeOpacity={0.88}
                        style={{
                          marginTop: 18,
                          height: 52,
                          borderRadius: 16,
                          backgroundColor: '#0284C7',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: sendingOtp ? 0.75 : 1,
                        }}
                      >
                        {sendingOtp ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Text
                              style={{
                                fontFamily: 'PlusJakartaSans_700Bold',
                                fontSize: 15.5,
                                color: '#FFFFFF',
                                marginRight: 8,
                              }}
                            >
                              {isUrdu
                                ? 'تصدیقی کوڈ بھیجیں'
                                : 'Send Verification Code'}
                            </Text>
                            <ArrowRight
                              size={18}
                              color="#FFFFFF"
                              strokeWidth={2.4}
                            />
                          </>
                        )}
                      </TouchableOpacity>
                    </>
                  ) : (
                    <>
                      <TouchableOpacity
                        onPress={() => {
                          setError('');
                          animateStepTransition('phone');
                        }}
                        activeOpacity={0.7}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          alignSelf: 'flex-start',
                          marginBottom: 12,
                        }}
                      >
                        <ArrowLeft size={15} color="#0284C7" />
                        <Text
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            fontSize: 12.5,
                            color: '#0284C7',
                            marginLeft: 5,
                          }}
                        >
                          {isUrdu
                            ? 'نمبر یا رول تبدیل کریں'
                            : 'Change number or role'}
                        </Text>
                      </TouchableOpacity>

                      <Text
                        style={{
                          fontFamily: 'PlusJakartaSans_700Bold',
                          fontSize: 22,
                          color: '#0C4A6E',
                          marginBottom: 5,
                          textAlign: isUrdu ? 'right' : 'left',
                        }}
                      >
                        {isUrdu ? 'او ٹی پی کوڈ درج کریں' : 'Verify OTP Code'}
                      </Text>

                      <Text
                        style={{
                          fontFamily: 'Inter_400Regular',
                          fontSize: 13,
                          color: '#64748B',
                          lineHeight: 19,
                          marginBottom: 18,
                          textAlign: isUrdu ? 'right' : 'left',
                        }}
                      >
                        {isUrdu ? 'کوڈ بھیجا گیا: ' : 'Sent to '}
                        <Text
                          style={{
                            fontFamily: 'Inter_600SemiBold',
                            color: '#0C4A6E',
                          }}
                        >
                          +92 {formatDisplayPhone(phoneDigits)}
                        </Text>{' '}
                        ({isUrdu ? activeRole.urduLabel : activeRole.label})
                      </Text>

                      {/* 4-Digit OTP Boxes (Compact Fixed Size) */}
                      <View
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'center',
                          gap: 12,
                        }}
                      >
                        {otp.map((digit, idx) => (
                          <TextInput
                            key={idx}
                            ref={(el) => {
                              otpRefs.current[idx] = el;
                            }}
                            value={digit}
                            onChangeText={(v) => handleOtpChange(v, idx)}
                            onKeyPress={({ nativeEvent }) =>
                              handleOtpKeyPress(nativeEvent.key, idx)
                            }
                            keyboardType="number-pad"
                            maxLength={1}
                            selectTextOnFocus
                            style={{
                              width: 56,
                              height: 56,
                              paddingHorizontal: 0,
                              paddingVertical: 0,
                              borderRadius: 14,
                              backgroundColor: '#F8FAFC',
                              borderWidth: 1.5,
                              borderColor: digit ? '#0284C7' : '#CBD5E1',
                              textAlign: 'center',
                              fontFamily: 'PlusJakartaSans_700Bold',
                              fontSize: 22,
                              color: '#0C4A6E',
                            }}
                          />
                        ))}
                      </View>

                      {error ? (
                        <Text
                          style={{
                            fontFamily: 'Inter_500Medium',
                            fontSize: 12,
                            color: '#EF4444',
                            marginTop: 10,
                            textAlign: 'center',
                          }}
                        >
                          {error}
                        </Text>
                      ) : null}

                      {/* Resend & 1-Tap Demo Fill Row */}
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginTop: 16,
                        }}
                      >
                        <TouchableOpacity
                          disabled={resendTimer > 0 || sendingOtp}
                          onPress={handleSendOtp}
                        >
                          <Text
                            style={{
                              fontFamily: 'Inter_500Medium',
                              fontSize: 12.5,
                              color: resendTimer > 0 ? '#94A3B8' : '#0284C7',
                            }}
                          >
                            {resendTimer > 0
                              ? isUrdu
                                ? `${resendTimer} سیکنڈ میں دوبارہ بھیجیں`
                                : `Resend in ${resendTimer}s`
                              : isUrdu
                              ? 'کوڈ دوبارہ بھیجیں'
                              : 'Resend SMS'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={handleDemoFill}
                          disabled={verifyingOtp}
                          activeOpacity={0.8}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            backgroundColor: '#FEF3C7',
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 999,
                          }}
                        >
                          <Sparkles size={13} color="#D97706" />
                          <Text
                            style={{
                              fontFamily: 'Inter_600SemiBold',
                              fontSize: 11.5,
                              color: '#B45309',
                              marginLeft: 4,
                            }}
                          >
                            Demo Fill (1234)
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        onPress={() => verifyCode(otp.join(''))}
                        disabled={verifyingOtp}
                        activeOpacity={0.88}
                        style={{
                          marginTop: 18,
                          height: 52,
                          borderRadius: 16,
                          backgroundColor: '#0C4A6E',
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: verifyingOtp ? 0.75 : 1,
                        }}
                      >
                        {verifyingOtp ? (
                          <ActivityIndicator color="#FFFFFF" />
                        ) : (
                          <>
                            <Text
                              style={{
                                fontFamily: 'PlusJakartaSans_700Bold',
                                fontSize: 15.5,
                                color: '#FFFFFF',
                                marginRight: 8,
                              }}
                            >
                              {isUrdu
                                ? 'تصدیق کریں اور آگے بڑھیں'
                                : 'Verify & Continue'}
                            </Text>
                            <ArrowRight
                              size={18}
                              color="#FFFFFF"
                              strokeWidth={2.4}
                            />
                          </>
                        )}
                      </TouchableOpacity>
                    </>
                  )}
                </Animated.View>
              </Animated.View>

              {/* Stage 4: Trust Highlights Strip */}
              <Animated.View
                style={{
                  opacity: footerOpacity,
                  transform: [{ translateY: footerTranslateY }],
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  gap: 8,
                  marginTop: 14,
                }}
              >
                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    borderRadius: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 6,
                  }}
                >
                  <ShieldCheck size={13} color="#0284C7" />
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 10.5,
                      color: '#334155',
                      marginLeft: 4,
                    }}
                  >
                    {isUrdu ? 'صاف آر او' : 'Tested RO'}
                  </Text>
                </View>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    borderRadius: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 6,
                  }}
                >
                  <BookOpenCheck size={13} color="#0D9488" />
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 10.5,
                      color: '#334155',
                      marginLeft: 4,
                    }}
                  >
                    {isUrdu ? 'ڈیجیٹل کھاتہ' : 'Live Khata'}
                  </Text>
                </View>

                <View
                  style={{
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: '#FFFFFF',
                    borderWidth: 1,
                    borderColor: '#E2E8F0',
                    borderRadius: 12,
                    paddingVertical: 8,
                    paddingHorizontal: 6,
                  }}
                >
                  <Zap size={13} color="#D97706" />
                  <Text
                    style={{
                      fontFamily: 'Inter_600SemiBold',
                      fontSize: 10.5,
                      color: '#334155',
                      marginLeft: 4,
                    }}
                  >
                    {isUrdu ? 'تیز ڈلیوری' : 'Fast Drops'}
                  </Text>
                </View>
              </Animated.View>
            </View>
          </View>

          {/* Footer: Replay Intro Link */}
          <Animated.View
            style={{
              opacity: footerOpacity,
              transform: [{ translateY: footerTranslateY }],
              alignItems: 'center',
              marginTop: 14,
            }}
          >
            <TouchableOpacity
              onPress={onReplayIntro}
              activeOpacity={0.7}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 6,
                paddingHorizontal: 14,
              }}
            >
              <RotateCcw size={13} color="#64748B" />
              <Text
                style={{
                  fontFamily: 'Inter_500Medium',
                  fontSize: 12,
                  color: '#64748B',
                  marginLeft: 6,
                }}
              >
                {isUrdu
                  ? 'اسٹارٹ اینیمیشن دوبارہ دیکھیں'
                  : 'Replay Launch Animation'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
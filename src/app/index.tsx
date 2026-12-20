import { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CheckCircle2, LogOut, RotateCcw } from 'lucide-react-native';
import { LogoSplash } from '@/components/LogoSplash';
import { FirstInstallIntro } from '@/components/FirstInstallIntro';
import { LoginScreen, AuthSession } from '@/components/LoginScreen';
import {
  NewCustomerSetup,
  CustomerProfile,
  loadCustomerProfileFromSupabase,
} from '@/components/NewCustomerSetup';
import { CustomerHome } from '@/components/CustomerHome';
import { OwnerHome } from '@/components/OwnerHome';
import { RiderHome } from '@/components/rider/RiderHome';
import {
  NewOwnerSetup,
  OwnerProfile,
  loadOwnerProfileFromSupabase,
} from '@/components/NewOwnerSetup';
import { logoutUser, restoreSessionUser } from '@/services/authService';

const SESSION_KEY = 'paanipoint_auth_session';
const FIRST_INSTALL_KEY = 'paanipoint_first_install_done';

export default function EntryScreen() {
  const [showSplash, setShowSplash] = useState(true);
  const [hasSeenIntro, setHasSeenIntro] = useState<boolean>(false);
  const [loginReady, setLoginReady] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile | null>(null);
  const [customerProfile, setCustomerProfile] =
    useState<CustomerProfile | null>(null);

  const fetchCustomerProfileFromDb = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const dbProfile = await loadCustomerProfileFromSupabase();
      setCustomerProfile(dbProfile ?? null);
    } catch {
      setCustomerProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  const fetchOwnerProfileFromDb = useCallback(async () => {
    setLoadingProfile(true);
    try {
      const dbProfile = await loadOwnerProfileFromSupabase();
      setOwnerProfile(dbProfile ?? null);
    } catch {
      setOwnerProfile(null);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(FIRST_INSTALL_KEY)
      .then(async (introDone) => {
        if (introDone === 'true') {
          setHasSeenIntro(true);
        }

        const liveUser = await restoreSessionUser();
        if (liveUser && liveUser.status !== 'blocked') {
          const activeSession: AuthSession = {
            phone: liveUser.phone.startsWith('+')
              ? liveUser.phone
              : `+${liveUser.phone}`,
            role:
              liveUser.role === 'owner' ||
              liveUser.role === 'rider' ||
              liveUser.role === 'customer'
                ? liveUser.role
                : 'customer',
            userId: liveUser.id,
            fullName: liveUser.full_name,
            status: liveUser.status,
            blockedReason: liveUser.blocked_reason,
          };
          setSession(activeSession);
          await AsyncStorage.setItem(
            SESSION_KEY,
            JSON.stringify(activeSession)
          );

          if (activeSession.role === 'customer') {
            await fetchCustomerProfileFromDb();
          } else if (activeSession.role === 'owner') {
            await fetchOwnerProfileFromDb();
          }
        } else {
          await AsyncStorage.removeItem(SESSION_KEY);
          setSession(null);
          setCustomerProfile(null);
          setOwnerProfile(null);
        }
      })
      .catch(() => {
        setSession(null);
        setCustomerProfile(null);
        setOwnerProfile(null);
      });
  }, [fetchCustomerProfileFromDb, fetchOwnerProfileFromDb]);

  const handleCompleteFirstIntro = async () => {
    setHasSeenIntro(true);
    setLoginReady(true);
    try {
      await AsyncStorage.setItem(FIRST_INSTALL_KEY, 'true');
    } catch {}
  };

  const handleAuthenticated = async (authSession: AuthSession) => {
    setSession(authSession);
    try {
      await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(authSession));
    } catch {}

    if (authSession.role === 'customer') {
      setOwnerProfile(null);
      await fetchCustomerProfileFromDb();
    } else if (authSession.role === 'owner') {
      setCustomerProfile(null);
      await fetchOwnerProfileFromDb();
    } else {
      setCustomerProfile(null);
      setOwnerProfile(null);
    }
  };

  const handleSaveCustomerProfile = async (profile: CustomerProfile) => {
    setCustomerProfile(profile);
    if (session) {
      const updatedSession: AuthSession = {
        ...session,
        fullName: profile.name,
      };
      setSession(updatedSession);
      try {
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      } catch {}
    }
  };

  const handleSaveOwnerProfile = async (profile: OwnerProfile) => {
    setOwnerProfile(profile);
    if (session && profile.ownerName) {
      const updatedSession: AuthSession = {
        ...session,
        fullName: profile.ownerName,
      };
      setSession(updatedSession);
      try {
        await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(updatedSession));
      } catch {}
    }
  };

  const handleLogout = async () => {
    try {
      await logoutUser();
    } catch {}
    try {
      await AsyncStorage.removeItem(SESSION_KEY);
    } catch {}
    setSession(null);
    setCustomerProfile(null);
    setOwnerProfile(null);
    setLoginReady(true);
  };

  const handleReplayFullOnboarding = async () => {
    try {
      await logoutUser();
    } catch {}
    try {
      await AsyncStorage.multiRemove([SESSION_KEY, FIRST_INSTALL_KEY]);
    } catch {}
    setSession(null);
    setCustomerProfile(null);
    setOwnerProfile(null);
    setHasSeenIntro(false);
    setLoginReady(false);
    setShowSplash(true);
  };

  const renderBaseScreen = () => {
    if (!hasSeenIntro && !session) {
      return <FirstInstallIntro onComplete={handleCompleteFirstIntro} />;
    }

    if (!session) {
      return (
        <LoginScreen
          onAuthenticated={handleAuthenticated}
          onReplayIntro={handleReplayFullOnboarding}
          isActive={loginReady}
        />
      );
    }

    if (loadingProfile) {
      return (
        <SafeAreaView
          style={{
            flex: 1,
            backgroundColor: '#F8FAFC',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <ActivityIndicator size="large" color="#0284C7" />
        </SafeAreaView>
      );
    }

    const activeRole = session.role as string;

    if (activeRole === 'rider') {
      return (
        <RiderHome
          riderName={session.fullName || 'Rider'}
          plantName={ownerProfile?.plantName || ''}
          onLogout={handleLogout}
        />
      );
    }

    if (activeRole === 'customer' && !customerProfile) {
      return (
        <NewCustomerSetup
          phone={session.phone}
          onSaveProfile={handleSaveCustomerProfile}
          onBack={handleLogout}
        />
      );
    }

    if (activeRole === 'customer' && customerProfile) {
      return (
        <CustomerHome
          phone={session.phone}
          profile={customerProfile}
          onUpdateProfile={handleSaveCustomerProfile}
          onLogout={handleLogout}
          onReplayIntro={handleReplayFullOnboarding}
        />
      );
    }

    if (activeRole === 'owner' && !ownerProfile) {
      return (
        <NewOwnerSetup
          phone={session.phone}
          onSaveProfile={handleSaveOwnerProfile}
          onBack={handleLogout}
        />
      );
    }

    if (activeRole === 'owner' && ownerProfile) {
      return (
        <OwnerHome
          profile={ownerProfile}
          onUpdateProfile={handleSaveOwnerProfile}
          onLogout={handleLogout}
        />
      );
    }

    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: '#F8FAFC',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 24,
        }}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 20,
            backgroundColor: '#CCFBF1',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 16,
          }}
        >
          <CheckCircle2 size={34} color="#0D9488" />
        </View>
        <Text
          style={{
            fontFamily: 'PlusJakartaSans_700Bold',
            fontSize: 22,
            color: '#0C4A6E',
            textAlign: 'center',
          }}
        >
          {`Signed In (${session.role.toUpperCase()})`}
        </Text>
        <View style={{ gap: 12, width: '100%', maxWidth: 260, marginTop: 24 }}>
          <TouchableOpacity
            onPress={handleLogout}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: '#FFFFFF',
              borderWidth: 1,
              borderColor: '#CBD5E1',
              paddingHorizontal: 20,
              paddingVertical: 12,
              borderRadius: 14,
            }}
          >
            <LogOut size={16} color="#0284C7" />
            <Text
              style={{
                fontFamily: 'Inter_600SemiBold',
                fontSize: 14,
                color: '#0284C7',
                marginLeft: 8,
              }}
            >
              Switch Account / Role
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleReplayFullOnboarding}
            activeOpacity={0.8}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingVertical: 10,
            }}
          >
            <RotateCcw size={14} color="#64748B" />
            <Text
              style={{
                fontFamily: 'Inter_500Medium',
                fontSize: 12.5,
                color: '#64748B',
                marginLeft: 6,
              }}
            >
              Reset & Test First-Install Flow
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
      {renderBaseScreen()}

      {showSplash ? (
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 50,
          }}
          pointerEvents="auto"
        >
          <LogoSplash
            onStartExit={() => {
              if (hasSeenIntro) {
                setLoginReady(true);
              }
            }}
            onFinish={() => setShowSplash(false)}
          />
        </View>
      ) : null}
    </View>
  );
}
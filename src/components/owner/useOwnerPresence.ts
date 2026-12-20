import { useEffect, useState, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { supabase } from '@/lib/supabase';

export type OwnerPresenceMode = 'auto' | 'manual_online' | 'manual_offline';

export function useOwnerPresence(plantId: string | null) {
  const [mode, setMode] = useState<OwnerPresenceMode>('auto');
  const [appIsActive, setAppIsActive] = useState<boolean>(
    AppState.currentState === 'active'
  );

  const isEffectiveOnline =
    mode === 'manual_online'
      ? true
      : mode === 'manual_offline'
      ? false
      : appIsActive;

  const syncPresenceToDb = useCallback(
    async (online: boolean) => {
      if (!plantId) return;
      await supabase
        .from('plants')
        .update({
          owner_online: online,
          owner_last_seen: new Date().toISOString(),
        })
        .eq('id', plantId);
    },
    [plantId]
  );

  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      const activeNow = nextState === 'active';
      setAppIsActive(activeNow);
    };

    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!plantId) return;
    syncPresenceToDb(isEffectiveOnline);
  }, [plantId, isEffectiveOnline, syncPresenceToDb]);

  const cycleMode = useCallback(() => {
    setMode((prev) =>
      prev === 'auto'
        ? 'manual_offline'
        : prev === 'manual_offline'
        ? 'manual_online'
        : 'auto'
    );
  }, []);

  return {
    mode,
    setMode,
    cycleMode,
    isOnline: isEffectiveOnline,
    appIsActive,
  };
}
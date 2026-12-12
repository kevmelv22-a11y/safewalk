import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import {
  openLocationSettings,
  readLocationDetails,
  requestAlways,
  requestWhileUsing,
  type LocationAccess,
} from './locationAccess';

export type LocationNote = 'settings_fail' | 'background_missing' | null;

/** Reads location permission and refreshes when the app returns to the foreground (for example from Settings). */
export function useLocationAccess() {
  const [access, setAccess] = useState<LocationAccess | 'unknown'>('unknown');
  const [upgradeBlocked, setUpgradeBlocked] = useState(false);
  const [note, setNote] = useState<LocationNote>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const details = await readLocationDetails();
      setAccess(details.access);
      setUpgradeBlocked(details.upgradeBlocked);
    } catch {
      setAccess('undetermined');
      setUpgradeBlocked(false);
    }
  }, []);

  useEffect(() => {
    // OS permission is external. Read it on mount and again when the app returns from Settings.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- refresh writes the permission result after the native read
    void refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const allowWhileUsing = useCallback(async () => {
    setBusy(true);
    setNote(null);
    try { setAccess(await requestWhileUsing()); }
    finally { setBusy(false); }
  }, []);

  const allowAlways = useCallback(async () => {
    setBusy(true);
    setNote(null);
    try {
      const result = await requestAlways();
      setAccess(result.access);
      if (result.backgroundUnavailable) setNote('background_missing');
    } finally { setBusy(false); }
  }, []);

  const openSettings = useCallback(async () => {
    setNote(null);
    const ok = await openLocationSettings();
    if (!ok) setNote('settings_fail');
  }, []);

  return { access, upgradeBlocked, note, busy, refresh, allowWhileUsing, allowAlways, openSettings };
}

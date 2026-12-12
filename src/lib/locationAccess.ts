import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';

/** What the user can do with location right now. `restricted` is only set when the OS reports it. */
export type LocationAccess =
  | 'services_off'
  | 'undetermined'
  | 'when_in_use'
  | 'always'
  | 'denied'
  | 'blocked'
  | 'restricted';

export type PermLike = {
  status?: string;
  granted?: boolean;
  canAskAgain?: boolean;
  restricted?: boolean;
  ios?: { scope?: 'whenInUse' | 'always' | 'none' };
  android?: { accuracy?: 'fine' | 'coarse' | 'none' };
};

export type LocationApi = {
  platform: string;
  servicesEnabled: () => Promise<boolean>;
  getForeground: () => Promise<PermLike>;
  getBackground: () => Promise<PermLike>;
  requestForeground: () => Promise<PermLike>;
  requestBackground: () => Promise<PermLike>;
  /** Android: false on a binary built without ACCESS_BACKGROUND_LOCATION. */
  backgroundAvailable: () => Promise<boolean>;
  openSettings: () => Promise<void>;
};

export function isPermissionGranted(perm: PermLike | null | undefined): boolean {
  if (!perm) return false;
  return perm.granted === true || perm.status === 'granted';
}

export function classifyLocationAccess(input: {
  servicesEnabled: boolean;
  foreground: PermLike | null | undefined;
  background: PermLike | null | undefined;
}): LocationAccess {
  const fg = input.foreground ?? {};
  if (fg.status === 'restricted' || fg.restricted === true) return 'restricted';
  if (!input.servicesEnabled) return 'services_off';
  if (!isPermissionGranted(fg)) {
    if (!fg.status || fg.status === 'undetermined') return 'undetermined';
    return fg.canAskAgain === false ? 'blocked' : 'denied';
  }
  const bg = input.background ?? {};
  if (isPermissionGranted(bg) || fg.ios?.scope === 'always' || bg.ios?.scope === 'always') return 'always';
  return 'when_in_use';
}

/** i18n key for the status line. Unknown (still loading) is handled by the caller. */
export function locationStatusKey(access: LocationAccess): string {
  switch (access) {
    case 'services_off': return 'flow.location.statusServices';
    case 'undetermined': return 'flow.location.statusUndetermined';
    case 'when_in_use': return 'flow.location.statusWhenInUse';
    case 'always': return 'flow.location.statusAlways';
    case 'denied': return 'flow.location.statusDenied';
    case 'blocked': return 'flow.location.statusBlocked';
    case 'restricted': return 'flow.location.statusRestricted';
    default: return 'flow.location.statusUndetermined';
  }
}

/** Foreground is on, but Always was permanently refused: the OS will not show that prompt again. */
export function backgroundUpgradeBlocked(background: PermLike | null | undefined, access: LocationAccess): boolean {
  if (access !== 'when_in_use') return false;
  return background?.status === 'denied' && background.canAskAgain === false;
}

export async function readLocationDetailsWith(api: LocationApi): Promise<{ access: LocationAccess; upgradeBlocked: boolean }> {
  let services = true;
  try { services = await api.servicesEnabled(); } catch { services = true; }
  const foreground = await api.getForeground().catch(() => ({ status: 'undetermined' as const }));
  const background = await api.getBackground().catch(() => ({ status: 'undetermined' as const }));
  const access = classifyLocationAccess({ servicesEnabled: services, foreground, background });
  return { access, upgradeBlocked: backgroundUpgradeBlocked(background, access) };
}

export async function readLocationAccessWith(api: LocationApi): Promise<LocationAccess> {
  return (await readLocationDetailsWith(api)).access;
}

/** Step 1 only: While Using / foreground. Does not ask for Always. */
export async function requestWhileUsingWith(api: LocationApi): Promise<LocationAccess> {
  const current = await readLocationAccessWith(api);
  if (current === 'when_in_use' || current === 'always' || current === 'blocked' || current === 'restricted' || current === 'services_off') {
    return current;
  }
  await api.requestForeground();
  return readLocationAccessWith(api);
}

/**
 * Step 2: Always / background. Foreground is requested first when it is still missing.
 * On Android 11+ the OS opens Settings for the background step; call this only after a pre-prompt.
 */
export async function requestAlwaysWith(api: LocationApi): Promise<{ access: LocationAccess; backgroundUnavailable: boolean }> {
  let access = await requestWhileUsingWith(api);
  if (access !== 'when_in_use' && access !== 'always') return { access, backgroundUnavailable: false };
  if (access === 'always') return { access, backgroundUnavailable: false };
  if (api.platform === 'web') return { access, backgroundUnavailable: true };
  if (api.platform === 'android' && !(await api.backgroundAvailable().catch(() => false))) {
    return { access, backgroundUnavailable: true };
  }
  await api.requestBackground().catch(() => undefined);
  access = await readLocationAccessWith(api);
  return { access, backgroundUnavailable: false };
}

export async function openLocationSettingsWith(api: LocationApi): Promise<boolean> {
  try {
    await api.openSettings();
    return true;
  } catch {
    return false;
  }
}

function permOrUndetermined(read: () => Promise<PermLike>): Promise<PermLike> {
  return read().catch(() => ({ status: 'undetermined' }));
}

export function expoLocationApi(): LocationApi {
  return {
    platform: Platform.OS,
    servicesEnabled: async () => {
      if (typeof Location.hasServicesEnabledAsync !== 'function') return true;
      return Location.hasServicesEnabledAsync();
    },
    getForeground: () => permOrUndetermined(() => Location.getForegroundPermissionsAsync()),
    getBackground: () => permOrUndetermined(() => Location.getBackgroundPermissionsAsync()),
    requestForeground: () => Location.requestForegroundPermissionsAsync(),
    requestBackground: () => Location.requestBackgroundPermissionsAsync(),
    backgroundAvailable: async () => {
      if (Platform.OS !== 'android') return Platform.OS === 'ios';
      if (typeof Location.isBackgroundLocationAvailableAsync !== 'function') return false;
      return Location.isBackgroundLocationAvailableAsync();
    },
    openSettings: () => Linking.openSettings(),
  };
}

export const readLocationAccess = () => readLocationAccessWith(expoLocationApi());
export const readLocationDetails = () => readLocationDetailsWith(expoLocationApi());
export const requestWhileUsing = () => requestWhileUsingWith(expoLocationApi());
export const requestAlways = () => requestAlwaysWith(expoLocationApi());
export const openLocationSettings = () => openLocationSettingsWith(expoLocationApi());

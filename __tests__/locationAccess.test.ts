import {
  backgroundUpgradeBlocked,
  classifyLocationAccess,
  locationStatusKey,
  openLocationSettingsWith,
  requestAlwaysWith,
  requestWhileUsingWith,
  type LocationApi,
  type PermLike,
} from '../src/lib/locationAccess';

function api(partial: Partial<LocationApi> & { foreground?: PermLike; background?: PermLike; services?: boolean }): LocationApi & { calls: string[] } {
  const calls: string[] = [];
  const foreground = partial.foreground ?? { status: 'undetermined', canAskAgain: true };
  const background = partial.background ?? { status: 'undetermined', canAskAgain: true };
  return {
    calls,
    platform: partial.platform ?? 'ios',
    servicesEnabled: partial.servicesEnabled ?? (async () => partial.services !== false),
    getForeground: partial.getForeground ?? (async () => foreground),
    getBackground: partial.getBackground ?? (async () => background),
    requestForeground: partial.requestForeground ?? (async () => { calls.push('fg'); return { status: 'granted', granted: true, canAskAgain: true }; }),
    requestBackground: partial.requestBackground ?? (async () => { calls.push('bg'); return { status: 'granted', granted: true, canAskAgain: true }; }),
    backgroundAvailable: partial.backgroundAvailable ?? (async () => true),
    openSettings: partial.openSettings ?? (async () => { calls.push('settings'); }),
  };
}

describe('classifyLocationAccess', () => {
  const granted = { status: 'granted', granted: true, canAskAgain: true };
  test('services off, denied, blocked, restricted, while using, and always', () => {
    expect(classifyLocationAccess({ servicesEnabled: false, foreground: { status: 'undetermined' }, background: {} })).toBe('services_off');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { status: 'undetermined' }, background: {} })).toBe('undetermined');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { status: 'denied', canAskAgain: true }, background: {} })).toBe('denied');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { status: 'denied', canAskAgain: false }, background: {} })).toBe('blocked');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { status: 'restricted' }, background: {} })).toBe('restricted');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { ...granted, ios: { scope: 'whenInUse' } }, background: { status: 'denied' } })).toBe('when_in_use');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: granted, background: granted })).toBe('always');
    expect(classifyLocationAccess({ servicesEnabled: true, foreground: { ...granted, ios: { scope: 'always' } }, background: { status: 'denied' } })).toBe('always');
  });

  test('status keys stay specific and never promise safety', () => {
    expect(locationStatusKey('blocked')).toBe('flow.location.statusBlocked');
    expect(locationStatusKey('restricted')).toBe('flow.location.statusRestricted');
    expect(locationStatusKey('when_in_use')).toBe('flow.location.statusWhenInUse');
    expect(locationStatusKey('always')).not.toMatch(/gegarandeerd/i);
    expect(backgroundUpgradeBlocked({ status: 'denied', canAskAgain: false }, 'when_in_use')).toBe(true);
    expect(backgroundUpgradeBlocked({ status: 'undetermined' }, 'when_in_use')).toBe(false);
    expect(backgroundUpgradeBlocked({ status: 'denied', canAskAgain: false }, 'blocked')).toBe(false);
  });
});

describe('two-step location request', () => {
  test('while using asks only for foreground', async () => {
    const client = api({});
    client.getForeground = async () => (client.calls.includes('fg') ? { status: 'granted', granted: true } : { status: 'undetermined', canAskAgain: true });
    await expect(requestWhileUsingWith(client)).resolves.toBe('when_in_use');
    expect(client.calls).toEqual(['fg']);
  });

  test('always asks foreground first, then background', async () => {
    const client = api({ platform: 'android' });
    client.getForeground = async () => (client.calls.includes('fg') ? { status: 'granted', granted: true } : { status: 'undetermined' });
    client.getBackground = async () => (client.calls.includes('bg') ? { status: 'granted', granted: true } : { status: 'undetermined' });
    const result = await requestAlwaysWith(client);
    expect(result).toEqual({ access: 'always', backgroundUnavailable: false });
    expect(client.calls).toEqual(['fg', 'bg']);
  });

  test('permanently denied does not open a second prompt', async () => {
    const client = api({ foreground: { status: 'denied', canAskAgain: false } });
    await expect(requestAlwaysWith(client)).resolves.toEqual({ access: 'blocked', backgroundUnavailable: false });
    expect(client.calls).toEqual([]);
  });

  test('old Android binary does not request background', async () => {
    const client = api({
      platform: 'android',
      foreground: { status: 'granted', granted: true, ios: { scope: 'whenInUse' } },
      backgroundAvailable: async () => false,
    });
    const result = await requestAlwaysWith(client);
    expect(result.backgroundUnavailable).toBe(true);
    expect(result.access).toBe('when_in_use');
    expect(client.calls).toEqual([]);
  });

  test('open settings uses the injected opener and reports failure', async () => {
    const client = api({});
    await expect(openLocationSettingsWith(client)).resolves.toBe(true);
    client.openSettings = async () => { throw new Error('no settings'); };
    await expect(openLocationSettingsWith(client)).resolves.toBe(false);
  });
});

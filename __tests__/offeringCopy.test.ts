import { classifyStoreError, isStoreConfigurationError } from '../src/lib/offeringLoad';
import { offeringCopy, STORE_UNAVAILABLE_COPY } from '../src/lib/offeringCopy';

// Zo komt de RevenueCat-fout uit react-native-purchases binnen (TestFlight, geen producten in App Store Connect).
const rcConfigError = Object.assign(new Error('There is an issue with your configuration. Check the underlying error for more details.'), {
  code: '23', readableErrorCode: 'CONFIGURATION_ERROR', userInfo: { readableErrorCode: 'CONFIGURATION_ERROR' },
});

describe('winkelfout: abonnementen nog niet beschikbaar', () => {
  it('herkent RevenueCat CONFIGURATION_ERROR (code 23) in alle vormen', () => {
    expect(isStoreConfigurationError(rcConfigError)).toBe(true);
    expect(isStoreConfigurationError({ code: 23 })).toBe(true);
    expect(isStoreConfigurationError({ userInfo: { readableErrorCode: 'CONFIGURATION_ERROR' } })).toBe(true);
    expect(isStoreConfigurationError({ message: "There's a problem with your configuration. None of the products registered in the RevenueCat dashboard could be fetched" })).toBe(true);
    expect(isStoreConfigurationError(new Error('Network error'))).toBe(false);
    expect(isStoreConfigurationError(null)).toBe(false);
  });
  it('wordt "unavailable" met een vriendelijke Nederlandse tekst, zonder ruwe fout of link', () => {
    const r = classifyStoreError(rcConfigError);
    expect(r.reason).toBe('unavailable');
    const copy = offeringCopy(r)!;
    expect(copy.k).toBe('info');
    expect(copy.t).toBe(STORE_UNAVAILABLE_COPY);
    expect(copy.t).not.toMatch(/configuration|rev\.cat|Error|23/);
  });
  it('overige fouten tonen nooit de ruwe Engelse winkeltekst', () => {
    const r = classifyStoreError(new Error('The operation couldn’t be completed. (SKErrorDomain error 0.)'));
    expect(r.reason).toBe('failed');
    const copy = offeringCopy(r)!;
    expect(copy.t).not.toMatch(/SKErrorDomain|operation/);
    expect(copy.t).toMatch(/probeer het opnieuw/);
  });
  it('leeg aanbod: zelfde vriendelijke tekst', () => {
    expect(offeringCopy({ state: 'empty', reason: 'no_current_offering' })!.t).toBe(STORE_UNAVAILABLE_COPY);
    expect(offeringCopy({ state: 'empty', reason: 'no_packages' })!.t).toBe(STORE_UNAVAILABLE_COPY);
  });
  it('timeout en laden blijven ongewijzigd; klaar = geen melding', () => {
    expect(offeringCopy({ state: 'error', reason: 'timeout' })!.t).toMatch(/12 seconden/);
    expect(offeringCopy({ state: 'loading' })!.t).toMatch(/laden/);
    expect(offeringCopy({ state: 'ready' })).toBeNull();
  });
});

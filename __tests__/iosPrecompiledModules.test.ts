// TestFlight 0.1.0 (1) crashte bij opstarten: dyld "Symbol missing" omdat het
// voorgecompileerde ExpoCamera/ExpoContacts/ExpoFileSystem-framework tegen een
// nieuwere ExpoModulesJSI was gebouwd dan de versie in de app. Daarom bouwen we
// alle Expo-modules op iOS vanuit de bron, zodat ze altijd bij elkaar passen.
import appJson from '../app.json';

describe('iOS build: geen voorgecompileerde Expo-modules', () => {
  it('zet expo-build-properties ios.usePrecompiledModules op false', () => {
    const plugins = appJson.expo.plugins as unknown[];
    const entry = plugins.find(
      (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
    ) as [string, { ios?: { usePrecompiledModules?: boolean } }] | undefined;
    expect(entry).toBeDefined();
    expect(entry?.[1].ios?.usePrecompiledModules).toBe(false);
  });
});

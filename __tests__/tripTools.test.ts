import AsyncStorage from '@react-native-async-storage/async-storage';
import { readFileSync } from 'node:fs';
import { APP_LANGS } from '../src/i18n/languages';
import { tripTools } from '../src/i18n/messages/tripTools';
import { createShareReview, nextPracticeStep, parseTravelMinutes, practiceBlocksRealActions, TRAVEL_MINUTES_KEY } from '../src/lib/tripTools';
import { loadTravelMinutes, saveTravelMinutes } from '../src/lib/travelMinutes';

describe('Oefenmodus', () => {
  test('doorloopt alleen lokale oefenstappen en start niet door op een verkeerde knop te tikken', () => {
    expect(nextPracticeStep('intro', 'tryHelp')).toBe('intro');
    const walking = nextPracticeStep('intro', 'start');
    const sample = nextPracticeStep(walking, 'tryHelp');
    expect(sample).toBe('sampleNotice');
    expect(nextPracticeStep(sample, 'arrive')).toBe('sampleNotice');
    const continued = nextPracticeStep(sample, 'continue');
    expect(nextPracticeStep(continued, 'arrive')).toBe('arrived');
    expect(nextPracticeStep('arrived', 'reset')).toBe('intro');
  });

  test('werkelijke oefenroute heeft geen actuele locatie-, alarm-, opslag- of netwerkafhankelijkheid', () => {
    const source = readFileSync('app/oefenen.tsx', 'utf8');
    const imports = Array.from(source.matchAll(/^import .+ from '([^']+)';$/gm), ([, path]) => path);
    expect(imports).toEqual(['react', 'expo-router', 'react-i18next', '../src/components/ui', '../src/lib/tripTools']);
    expect(source).not.toMatch(/fetch\(|\.mutation\(|\.requestForeground|router\.push\(|\.send\(|expo-location|expo-notifications|Linking|startSharing|localNotify|getConsentedLocation|readConsentedFix|tel:|sms:|startUnsafe|comeQuick|onPressOpenEmergency|Share\.share/);
    const dash = readFileSync('app/(tabs)/dashboard.tsx', 'utf8');
    const practice = dash.indexOf("router.push('/oefenen')");
    const panel = dash.indexOf('<TripPanel');
    const nav = dash.indexOf('<NavGrid');
    const actions = dash.indexOf('<ActionButtons');
    expect(practice).toBeGreaterThan(panel);
    expect(practice).toBeLessThan(nav);
    expect(actions).toBeGreaterThan(-1);
    expect(actions).toBeLessThan(panel);
    expect(dash).toContain("hint={t('tripTools.simulation')}");
  });

  test('schudden, val en volumeknop starten vanuit oefenen geen echte melding of GPS', () => {
    expect(practiceBlocksRealActions('/oefenen')).toBe(true);
    expect(practiceBlocksRealActions('/oefenen?lang=nl')).toBe(true);
    expect(practiceBlocksRealActions('/oefenen/extra')).toBe(true);
    expect(practiceBlocksRealActions('/dashboard')).toBe(false);
    expect(practiceBlocksRealActions('/(tabs)/dashboard')).toBe(false);
    expect(practiceBlocksRealActions('/sos')).toBe(false);
    expect(practiceBlocksRealActions(null)).toBe(false);
    expect(readFileSync('app/oefenen.tsx', 'utf8').length).toBeGreaterThan(0);
    expect(readFileSync('app/_layout.tsx', 'utf8')).toContain('name="oefenen"');
    expect(readFileSync('src/components/navigation/tabRoutes.ts', 'utf8')).not.toContain('oefenen');
    const shake = readFileSync('src/components/ShakeSosListener.tsx', 'utf8');
    const root = readFileSync('app/_layout.tsx', 'utf8');
    expect(shake).toContain('practiceBlocksRealActions');
    expect(root).toContain('practiceBlocksRealActions');
  });
});

describe('Deelcheck voor langdurig delen', () => {
  const contacts = [{ userId: 'noor', name: 'Noor' }, { userId: 'timo', name: 'Timo' }];
  const now = new Date('2026-12-07T08:30:00Z').valueOf();

  test('toont uitsluitend gekozen vertrouwde contacten en de gekozen eindtijd', () => {
    const review = createShareReview({
      contacts, selectedIds: ['noor', 'noor'], duration: '4h', link: null, now,
    });
    expect(review).toEqual({
      viewers: [{ userId: 'noor', name: 'Noor' }],
      endsAt: now + 4 * 3_600_000, untilStop: false, link: null,
    });
  });

  test('link zonder contact werkt; niet-geselecteerde of onbekende kijkers worden niet toegevoegd', () => {
    const setup = { contacts, selectedIds: [], duration: 'until_stop' as const, now };
    expect(createShareReview({ ...setup, link: null })).toBeNull();
    expect(createShareReview({ ...setup, selectedIds: ['onbekend'], link: { duration: '15m', withCode: true } })).toBeNull();
    const link = { duration: '15m' as const, withCode: true };
    const result = createShareReview({ ...setup, link });
    link.withCode = false;
    expect(result).toEqual({ viewers: [], endsAt: now + 24 * 3_600_000, untilStop: true, link: { duration: '15m', withCode: true } });
  });

  test('alleen de geplande deelroute gebruikt de Deelcheck', () => {
    const read = (path: string) => readFileSync(path, 'utf8');
    const share = read('app/session/delen.tsx');
    expect(share).toContain('<ShareReviewPage');
    expect(share).not.toMatch(/\b(?:112|911|999|000)\b/);
    expect(share).toContain('if (!started)');
    for (const screen of [
      'app/(tabs)/dashboard.tsx', 'app/(tabs)/nieuwe-reis.tsx', 'app/quick-ping.tsx', 'app/sos.tsx', 'app/danger.tsx',
      'app/session/[id].tsx', 'src/components/TripActions.tsx', 'src/components/ActionButtons.tsx',
    ]) {
      expect(read(screen)).not.toContain('ShareReviewPage');
    }
  });
});

describe('Standaardreistijd op dit toestel', () => {
  test('accepteert alleen bestaande knoppen en geen andere waarden', () => {
    expect(parseTravelMinutes('45')).toBe(45);
    expect(parseTravelMinutes(90)).toBe(90);
    for (const value of ['045', '2h', '0', 180, {}, NaN, null]) expect(parseTravelMinutes(value)).toBeNull();
  });

  test('slaat uitsluitend het aantal minuten op en laadt de laatst expliciet opgeslagen waarde', async () => {
    await AsyncStorage.removeItem(TRAVEL_MINUTES_KEY);
    expect(await loadTravelMinutes()).toBeNull();
    await saveTravelMinutes(45);
    expect(await AsyncStorage.getItem(TRAVEL_MINUTES_KEY)).toBe('45');
    expect(await loadTravelMinutes()).toBe(45);
    await AsyncStorage.setItem(TRAVEL_MINUTES_KEY, 'ongeldige waarde');
    expect(await loadTravelMinutes()).toBeNull();
  });

  test('bewaren staat in instellingen en de reis-tab vult alleen het formulier', () => {
    const settings = readFileSync('app/(tabs)/settings/reistijd.tsx', 'utf8');
    const form = readFileSync('app/(tabs)/nieuwe-reis.tsx', 'utf8');
    const legacy = readFileSync('app/session/new.tsx', 'utf8');
    const layout = readFileSync('app/(tabs)/settings/_layout.tsx', 'utf8');
    expect(settings).toContain("t('tripTools.favoriteSave'");
    expect(settings).toContain('await saveTravelMinutes(selected)');
    expect(layout).toContain('name="reistijd"');
    expect(readFileSync('app/(tabs)/settings/index.tsx', 'utf8')).toContain("router.push('/settings/reistijd')");
    expect(form).toContain('void loadTravelMinutes()');
    expect(form).toContain("router.push('/settings/reistijd')");
    expect(form).not.toContain('saveTravelMinutes');
    const load = form.slice(form.indexOf('void loadTravelMinutes()'), form.indexOf('const now = useNow'));
    expect(load.length).toBeGreaterThan(40);
    expect(load).toContain('setMinutes(stored)');
    expect(load).toContain('!etaKnown.current');
    expect(form).toContain('setMinutes(suggestMinutes(e))');
    expect(form).toContain('etaKnown.current = true');
    expect(load).not.toMatch(/begin\(|startSharing\(|router\.|Linking\.|localNotify\(|Share\.share|saveTravelMinutes/);
    const save = settings.slice(settings.indexOf('const save'), settings.indexOf('return (\n'));
    expect(save).toContain('saveTravelMinutes(selected)');
    expect(save).not.toMatch(/begin\(|startSharing\(|router\.|Linking\.|localNotify\(/);
    expect(legacy).toContain('Redirect href="/nieuwe-reis"');
    expect(legacy).not.toContain('saveTravelMinutes');
    expect(legacy).not.toContain('begin(');
  });
});

test('alle acht talen hebben alle nieuwe labels en dezelfde interpolatievelden', () => {
  const keys = Object.keys(tripTools.nl).sort() as (keyof typeof tripTools.nl)[];
  for (const lang of APP_LANGS) {
    expect(Object.keys(tripTools[lang]).sort()).toEqual(keys);
    for (const key of keys) {
      expect(tripTools[lang][key]).toBeTruthy();
      expect(tripTools[lang][key].match(/{{\w+}}/g)).toEqual(tripTools.nl[key].match(/{{\w+}}/g));
    }
  }
});

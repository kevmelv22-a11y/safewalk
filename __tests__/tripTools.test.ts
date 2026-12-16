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
    const dash = readFileSync('app/dashboard.tsx', 'utf8');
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
    expect(practiceBlocksRealActions('/oefenen/extra')).toBe(true);
    expect(practiceBlocksRealActions('/dashboard')).toBe(false);
    expect(practiceBlocksRealActions('/sos')).toBe(false);
    expect(practiceBlocksRealActions(null)).toBe(false);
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
      'app/dashboard.tsx', 'app/quick-ping.tsx', 'app/sos.tsx', 'app/danger.tsx',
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

  test('de echte nieuwe-reisroute bevat een expliciete bewaarknop', () => {
    const source = readFileSync('app/session/new.tsx', 'utf8');
    expect(source).toContain("i18n.t('tripTools.favoriteSave'");
    expect(source).toContain('await saveTravelMinutes(selected)');
  });

  test('laden of bewaren van de standaardtijd start geen reis, melding of sms', () => {
    const source = readFileSync('app/session/new.tsx', 'utf8');
    const load = source.slice(source.indexOf('void loadTravelMinutes()'), source.indexOf('const now = useNow'));
    const save = source.slice(source.indexOf('const rememberMinutes'), source.indexOf('const ask = async'));
    for (const part of [load, save]) {
      expect(part.length).toBeGreaterThan(40);
      expect(part).not.toMatch(/begin\(|startSharing\(|router\.|Linking\.|localNotify\(|Share\.share/);
    }
    expect(load).toContain('setMinutes(stored)');
    expect(save).toContain('saveTravelMinutes(selected)');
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

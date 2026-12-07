import AsyncStorage from '@react-native-async-storage/async-storage';
import { readFileSync } from 'node:fs';
import { APP_LANGS } from '../src/i18n/languages';
import { tripTools } from '../src/i18n/messages/tripTools';
import { createShareReview, nextPracticeStep, parseTravelMinutes, TRAVEL_MINUTES_KEY } from '../src/lib/tripTools';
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
    expect(source).not.toMatch(/fetch\(|\.mutation\(|\.requestForeground|router\.push\(|\.send\(/);
    const dash = readFileSync('app/dashboard.tsx', 'utf8');
    expect(dash).toContain("router.push('/oefenen')");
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
    expect(read('app/session/delen.tsx')).toContain('<ShareReviewPage');
    for (const screen of ['app/dashboard.tsx', 'app/quick-ping.tsx', 'app/sos.tsx', 'app/danger.tsx']) {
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

/**
 * Country emergency numbers for the in-app helpline screen and the dial button.
 *
 * SafeWalk never places the call. The user confirms in the phone app.
 *
 * Sources (checked 21 November 2026):
 * - EU/EEA 112: European Commission, https://digital-strategy.ec.europa.eu/en/policies/112
 *   112 reaches emergency services in every EU country. It also works in the EEA
 *   (Iceland, Liechtenstein, Norway). National numbers can exist alongside 112.
 * - United Kingdom 999 and 112: https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers
 * - United States 911: https://www.fcc.gov/general/9-1-1-and-e9-1-1-services
 * - Canada 911: https://www.publicsafety.gc.ca/cnt/mrgnc-mngmnt/911/index-en.aspx
 * - Australia 000, and 112 from mobiles: https://www.infrastructure.gov.au/media-communications/phone/triple-zero/using-other-emergency-numbers
 * - New Zealand 111: https://www.govt.nz/browse/law-crime-and-justice/crimes-and-emergencies/111-emergency-service/
 * - Germany 112 (fire/rescue) and 110 (police): https://www.bundesregierung.de/breg-de/aktuelles/notruf-112-und-110-1791484
 * - Netherlands 112, police 0900-8844, Veilig Thuis 0800-2000: see helplines.ts (15 November 2026).
 * - 113 Zelfmoordpreventie 0800-0113: https://www.113.nl/
 * - Kindertelefoon 0800-0432: https://www.kindertelefoon.nl/
 * - Turkey 112: https://www.112.gov.tr/
 * - India 112: https://112.gov.in/
 * - Japan 110 police / 119 fire and ambulance: https://www.npa.go.jp/english/
 * - France 112, 15, 17, 18: https://www.service-public.fr/particuliers/vosdroits/F33954
 * - Norway 112 police, 113 ambulance, 110 fire: https://www.norge.no/en/service/contact-emergency-services
 * - Switzerland 112, 117, 144, 118: https://www.ch.ch/en/safety-and-justice/emergencies-and-dangers/
 * - Mexico 911: https://www.gob.mx/911
 *
 * Countries without a page that states the number (China, Korea, Brazil, South Africa,
 * Singapore, Hong Kong, Malaysia, Thailand, Philippines, Argentina, Colombia, Chile,
 * Peru, Egypt, Israel, UAE, Saudi Arabia, Kenya, and others) are not given a guessed
 * local number. They use the 112 fallback and emergency.notes.unknown.
 *
 * Unknown regions do not pretend 112 is the local number. 112 is shown as a fallback
 * with an explicit warning. It is the EU number and works on many mobile networks,
 * but not on every phone and not in every country.
 */
import { isCountryCode } from './countries';

export type EmergencyRole =
  | 'unified'
  | 'police'
  | 'ambulance'
  | 'fire'
  | 'nonEmergencyPolice'
  | 'domesticViolence'
  | 'mentalHealth'
  | 'childLine';

export type EmergencyLine = {
  id: string;
  role: EmergencyRole;
  /** How to show the number, including dashes. */
  number: string;
  /** Digits only, for tel: */
  digits: string;
  sourceLabel: string;
  sourceUrl: string;
};

export type EmergencyDirectory = {
  /** Uppercase ISO region, or null when the device region is unknown. */
  region: string | null;
  /** False when the region is not in the sourced table. */
  known: boolean;
  /** True when we show 112 only because the local number is unknown. */
  fallback: boolean;
  /** Number for the main "open dialer" button. */
  primary: EmergencyLine;
  lines: readonly EmergencyLine[];
  /** Optional i18n key with a country-specific note. */
  noteKey: string | null;
};

const EU_112: EmergencyLine = {
  id: '112',
  role: 'unified',
  number: '112',
  digits: '112',
  sourceLabel: 'European Commission: 112',
  sourceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112',
};

/** EU member states. 112 is the European emergency number in all of them. */
const EU = [
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT',
  'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE',
] as const;

/**
 * Only regions where 112 is the official emergency number on a primary source
 * we checked (European Commission for EU/EEA). Other countries are either in
 * SPECIAL with their own cited numbers, or they fall back to 112 with the
 * unknown-region warning. Do not add a country here from memory.
 */
const CONFIRMED_112 = new Set<string>([
  ...EU,
  'IS', 'LI', 'NO',
]);

const NL_EXTRA: EmergencyLine[] = [
  {
    id: 'politie',
    role: 'nonEmergencyPolice',
    number: '0900-8844',
    digits: '09008844',
    sourceLabel: 'politie.nl: Wanneer bel ik 0900-8844?',
    sourceUrl: 'https://www.politie.nl/informatie/wanneer-bel-ik-0900-8844.html',
  },
  {
    id: 'veilig-thuis',
    role: 'domesticViolence',
    number: '0800-2000',
    digits: '08002000',
    sourceLabel: 'Rijksoverheid: Veilig Thuis',
    sourceUrl: 'https://www.rijksoverheid.nl/service/contact/contactgids/v/veilig-thuis',
  },
  {
    id: '113',
    role: 'mentalHealth',
    number: '0800-0113',
    digits: '08000113',
    sourceLabel: '113 Zelfmoordpreventie',
    sourceUrl: 'https://www.113.nl/',
  },
  {
    id: 'kindertelefoon',
    role: 'childLine',
    number: '0800-0432',
    digits: '08000432',
    sourceLabel: 'Kindertelefoon',
    sourceUrl: 'https://www.kindertelefoon.nl/',
  },
];

const NL_112: EmergencyLine = {
  id: '112',
  role: 'unified',
  number: '112',
  digits: '112',
  sourceLabel: 'Rijksoverheid: Wanneer kan ik alarmnummer 112 bellen?',
  sourceUrl: 'https://www.rijksoverheid.nl/onderwerpen/hulpdiensten-politie-brandweer-en-ambulance/vraag-en-antwoord/wanneer-kan-ik-alarmnummer-112-bellen',
};

function line(partial: EmergencyLine): EmergencyLine {
  return partial;
}

type Special = { primary: string; lines: EmergencyLine[]; noteKey?: string };

const SPECIAL: Record<string, Special> = {
  NL: { primary: '112', lines: [NL_112, ...NL_EXTRA] },
  DE: {
    primary: '112',
    noteKey: 'emergency.notes.de',
    lines: [
      EU_112,
      line({ id: '110', role: 'police', number: '110', digits: '110', sourceLabel: 'Bundesregierung: Notruf 112 und 110', sourceUrl: 'https://www.bundesregierung.de/breg-de/aktuelles/notruf-112-und-110-1791484' }),
    ],
  },
  FR: {
    primary: '112',
    noteKey: 'emergency.notes.fr',
    lines: [
      EU_112,
      line({ id: '15', role: 'ambulance', number: '15', digits: '15', sourceLabel: 'service-public.fr: Numéros d’urgence', sourceUrl: 'https://www.service-public.fr/particuliers/vosdroits/F33954' }),
      line({ id: '17', role: 'police', number: '17', digits: '17', sourceLabel: 'service-public.fr: Numéros d’urgence', sourceUrl: 'https://www.service-public.fr/particuliers/vosdroits/F33954' }),
      line({ id: '18', role: 'fire', number: '18', digits: '18', sourceLabel: 'service-public.fr: Numéros d’urgence', sourceUrl: 'https://www.service-public.fr/particuliers/vosdroits/F33954' }),
    ],
  },
  NO: {
    primary: '112',
    noteKey: 'emergency.notes.no',
    lines: [
      line({ id: '112', role: 'police', number: '112', digits: '112', sourceLabel: 'norge.no: Emergency services', sourceUrl: 'https://www.norge.no/en/service/contact-emergency-services' }),
      line({ id: '113', role: 'ambulance', number: '113', digits: '113', sourceLabel: 'norge.no: Emergency services', sourceUrl: 'https://www.norge.no/en/service/contact-emergency-services' }),
      line({ id: '110', role: 'fire', number: '110', digits: '110', sourceLabel: 'norge.no: Emergency services', sourceUrl: 'https://www.norge.no/en/service/contact-emergency-services' }),
    ],
  },
  CH: {
    primary: '112',
    noteKey: 'emergency.notes.ch',
    lines: [
      line({ id: '112', role: 'unified', number: '112', digits: '112', sourceLabel: 'ch.ch: Emergencies', sourceUrl: 'https://www.ch.ch/en/safety-and-justice/emergencies-and-dangers/' }),
      line({ id: '117', role: 'police', number: '117', digits: '117', sourceLabel: 'ch.ch: Emergencies', sourceUrl: 'https://www.ch.ch/en/safety-and-justice/emergencies-and-dangers/' }),
      line({ id: '144', role: 'ambulance', number: '144', digits: '144', sourceLabel: 'ch.ch: Emergencies', sourceUrl: 'https://www.ch.ch/en/safety-and-justice/emergencies-and-dangers/' }),
      line({ id: '118', role: 'fire', number: '118', digits: '118', sourceLabel: 'ch.ch: Emergencies', sourceUrl: 'https://www.ch.ch/en/safety-and-justice/emergencies-and-dangers/' }),
    ],
  },
  IE: {
    primary: '112',
    noteKey: 'emergency.notes.ie',
    lines: [
      EU_112,
      line({ id: '999', role: 'unified', number: '999', digits: '999', sourceLabel: 'European Commission: 112', sourceUrl: 'https://digital-strategy.ec.europa.eu/en/policies/112' }),
    ],
  },
  GB: {
    primary: '999',
    noteKey: 'emergency.notes.gb',
    lines: [
      line({ id: '999', role: 'unified', number: '999', digits: '999', sourceLabel: 'GOV.UK: 999 and 112', sourceUrl: 'https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers' }),
      line({ id: '112', role: 'unified', number: '112', digits: '112', sourceLabel: 'GOV.UK: 999 and 112', sourceUrl: 'https://www.gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers' }),
    ],
  },
  US: {
    primary: '911',
    lines: [line({ id: '911', role: 'unified', number: '911', digits: '911', sourceLabel: 'FCC: 9-1-1', sourceUrl: 'https://www.fcc.gov/general/9-1-1-and-e9-1-1-services' })],
  },
  CA: {
    primary: '911',
    lines: [line({ id: '911', role: 'unified', number: '911', digits: '911', sourceLabel: 'Public Safety Canada: 911', sourceUrl: 'https://www.publicsafety.gc.ca/cnt/mrgnc-mngmnt/911/index-en.aspx' })],
  },
  MX: {
    primary: '911',
    lines: [line({ id: '911', role: 'unified', number: '911', digits: '911', sourceLabel: 'Gobierno de México: 911', sourceUrl: 'https://www.gob.mx/911' })],
  },
  AU: {
    primary: '000',
    noteKey: 'emergency.notes.au',
    lines: [
      line({ id: '000', role: 'unified', number: '000', digits: '000', sourceLabel: 'Australia: Triple Zero (000)', sourceUrl: 'https://www.infrastructure.gov.au/media-communications/phone/triple-zero/using-other-emergency-numbers' }),
      line({ id: '112', role: 'unified', number: '112', digits: '112', sourceLabel: 'Australia: 112 from mobiles', sourceUrl: 'https://www.infrastructure.gov.au/media-communications/phone/triple-zero/using-other-emergency-numbers' }),
    ],
  },
  NZ: {
    primary: '111',
    lines: [line({ id: '111', role: 'unified', number: '111', digits: '111', sourceLabel: 'New Zealand Government: 111', sourceUrl: 'https://www.govt.nz/browse/law-crime-and-justice/crimes-and-emergencies/111-emergency-service/' })],
  },
  JP: {
    primary: '110',
    noteKey: 'emergency.notes.jp',
    lines: [
      line({ id: '110', role: 'police', number: '110', digits: '110', sourceLabel: 'National Police Agency of Japan', sourceUrl: 'https://www.npa.go.jp/english/' }),
      line({ id: '119', role: 'ambulance', number: '119', digits: '119', sourceLabel: 'Fire and Disaster Management Agency (119)', sourceUrl: 'https://www.fdma.go.jp/' }),
    ],
  },
  IN: {
    primary: '112',
    lines: [line({ id: '112', role: 'unified', number: '112', digits: '112', sourceLabel: 'ERSS India: 112', sourceUrl: 'https://112.gov.in/' })],
  },
  TR: {
    primary: '112',
    lines: [line({ id: '112', role: 'unified', number: '112', digits: '112', sourceLabel: 'Türkiye 112', sourceUrl: 'https://www.112.gov.tr/' })],
  },
};

/** US and UK numbering plans used by territories. */
const LIKE_US = ['PR', 'VI', 'GU', 'AS', 'MP'];
const LIKE_GB = ['GI', 'IM', 'JE', 'GG'];

function normalizeRegion(region: string | null | undefined): string | null {
  if (!region) return null;
  const code = region.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return null;
  return code;
}

function directoryFrom(region: string | null, spec: Special, known: boolean, fallback: boolean): EmergencyDirectory {
  const primary = spec.lines.find((l) => l.id === spec.primary) ?? spec.lines[0];
  return {
    region,
    known,
    fallback,
    primary,
    lines: spec.lines,
    noteKey: spec.noteKey ?? null,
  };
}

/**
 * Emergency numbers for a region.
 * Pass null when the device region is unknown.
 * An unrecognised but well-formed code still falls back to 112 with fallback=true.
 */
export function emergencyDirectory(region: string | null | undefined): EmergencyDirectory {
  const code = normalizeRegion(region);
  if (!code) {
    return directoryFrom(null, { primary: '112', lines: [EU_112], noteKey: 'emergency.notes.unknown' }, false, true);
  }
  if (LIKE_US.includes(code)) return directoryFrom(code, SPECIAL.US, true, false);
  if (LIKE_GB.includes(code)) return directoryFrom(code, SPECIAL.GB, true, false);
  const special = SPECIAL[code];
  if (special) return directoryFrom(code, special, true, false);
  if (CONFIRMED_112.has(code)) return directoryFrom(code, { primary: '112', lines: [EU_112] }, true, false);
  return directoryFrom(code, { primary: '112', lines: [EU_112], noteKey: 'emergency.notes.unknown' }, false, true);
}

/** True when this region should show Dutch-only helplines (Veilig Thuis, 113, Kindertelefoon, 0900-8844). */
export function showsDutchHelplines(region: string | null | undefined): boolean {
  return normalizeRegion(region) === 'NL';
}

export function isKnownCountry(code: string | null | undefined): boolean {
  return !!code && isCountryCode(code);
}

/** Every sourced emergency digit-string, so a fake call cannot display them. */
export function blockedEmergencyDigits(): Set<string> {
  const out = new Set<string>(['112', '911', '999', '000']);
  for (const spec of Object.values(SPECIAL)) {
    for (const l of spec.lines) out.add(l.digits);
  }
  return out;
}

import { i18n } from '../i18n';
// Nederlandse teksten voor langdurig locatie delen en sms-reserve. Geen "gegarandeerd veilig".

export const SHARE_COPY = {
  title: 'Locatie delen',
  intro: 'Deel je locatie met je vertrouwde contacten voor een gekozen tijd, of tot jij stopt. Zij zien je live locatie zolang er internet is. Dit is een hulpmiddel; SafeWalk is geen hulpdienst en belt niet 112.',
  untilStopHint: '“Tot ik stop” duurt per keer maximaal 24 uur. Ongeveer een uur van tevoren vraagt SafeWalk of je nog 24 uur wilt delen. Jij kunt altijd eerder stoppen.',
  limitHint: 'Een deelperiode duurt nooit langer dan 24 uur. Daarna stopt het delen automatisch, tenzij jij bij “tot ik stop” verlengt.',
  start: 'Start delen',
  stop: 'Stop delen',
  renewTitle: 'Delen stopt bijna',
  renewBody: 'Dit delen stopt over minder dan een uur (limiet van 24 uur). Wil je nog 24 uur delen, of nu stoppen?',
  renew: 'Nog 24 uur delen',
  activeUntil: 'Je deelt je locatie tot',
  activeUntilStop: 'Je deelt je locatie tot jij stopt, uiterlijk tot',
  lostTitle: 'Verbinding kwijt',
  lostBody: 'Er komt geen nieuwe locatie meer binnen. Dit is de laatst bekende locatie en tijd. Zodra er weer internet is, komen bewaarde punten binnen.',
  lastKnown: i18n.t('ui.parentLast'),
  noViewers: i18n.t('ui.valLink'),
  ageBlocked: 'Delen kan pas vanaf 16 jaar. Van 13 tot en met 15 jaar kan dit alleen via kindermodus, nadat een ouder of voogd je heeft gekoppeld.',
} as const;

export const OFFLINE_SMS_COPY = {
  get title() { return i18n.t('ui.offlineTitle'); },
  get body() { return i18n.t('ui.offlineBody'); },
  get action() { return i18n.t('ui.offlineAction'); },
  get notifyTitle() { return i18n.t('ui.offlineNotifyTitle'); },
  get notifyBody() { return i18n.t('ui.offlineNotifyBody'); },
};

export const AUTO_SMS_COPY = {
  get title() { return i18n.t('ui.autoTitle'); },
  get hint() { return i18n.t('ui.autoHintLong'); },
  get playRisk() { return i18n.t('ui.autoPlay'); },
  get cost() { return i18n.t('ui.autoCost'); },
  get permission() { return i18n.t('ui.autoPerm'); },
  get permissionAsk() { return i18n.t('ui.autoPermAsk'); },
  get permissionDenied() { return i18n.t('ui.autoDenied'); },
  get recipients() { return i18n.t('ui.autoRecipients'); },
  get noRecipients() { return i18n.t('ui.autoNone'); },
  get notAndroid() { return i18n.t('ui.autoNotAndroid'); },
  get ageBlocked() { return i18n.t('ui.autoAge'); },
  get statusSent() { return i18n.t('ui.autoSent'); },
  get statusCap() { return i18n.t('ui.autoCap'); },
};

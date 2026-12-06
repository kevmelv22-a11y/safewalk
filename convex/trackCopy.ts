/** Follow-along page copy. Dutch is the default and must stay byte-for-byte for the phrases tests look for. */

export type TrackCopy = {
  htmlLang: string;
  pageTitle: string;
  loading: string;
  codeTitle: string;
  codeBody: string;
  codeAria: string;
  open: string;
  alertsTitle: string;
  notifBtn: string;
  notifHelp: string;
  emailPh: string;
  consent: string;
  emailBtn: string;
  keyNote: string;
  inviteTitle: string;
  inviteBody: string;
  download: string;
  underway: string;
  grace: string;
  missed: string;
  arrived: string;
  ended: string;
  shareName: string;
  navGoogle: string;
  navApple: string;
  recenter: string;
  privacy: string;
  battery: string;
  notLive: string;
  dest: string;
  invalid: string;
  missedWarn: string;
  arrivedNote: string;
  endedShare: string;
  endedTrip: string;
  privacyLifted: string;
  stale: string;
  sosNotify: string;
  missedNotify: string;
  loadFail: string;
  notifOn: string;
  notifOff: string;
  needConsent: string;
  untilShare: string;
  untilTimer: string;
  untilArrival: string;
  graceHint: string;
};

const nl: TrackCopy = {
  htmlLang: 'nl',
  pageTitle: 'SafeWalk – meekijken',
  loading: 'Laden…',
  codeTitle: 'Toegangscode nodig',
  codeBody: 'Deze meekijklink is extra beveiligd. Vraag de code aan de persoon die de link stuurde (bij voorkeur apart, bijvoorbeeld telefonisch).',
  codeAria: 'Toegangscode van 6 cijfers',
  open: 'Openen',
  alertsTitle: 'Meldingen bij SOS, gemiste check-in of aankomst',
  notifBtn: 'Meldingen in deze browser aanzetten',
  notifHelp: 'Werkt alleen zolang deze pagina open is; een telefoon kan een tabblad op de achtergrond pauzeren. Op iPhone alleen als je de pagina aan je beginscherm toevoegt. Voor meldingen als de pagina dicht is: gebruik e-mail hieronder.',
  emailPh: 'jouw@e-mailadres.nl',
  consent: 'Stuur mij een e-mail bij SOS, een gemiste check-in, aankomst, een bijna lege batterij of als de locatie niet meer live is, alleen voor deze link. Je krijgt eerst een bevestigingsmail. Afmelden kan in elke e-mail; na afloop van de link wissen we je adres.',
  emailBtn: 'E-mailmeldingen aanvragen',
  keyNote: '🔑 Deze link werkt als een sleutel: stuur hem niet door. SafeWalk is geen hulpdienst en belt zelf geen hulpdiensten.',
  inviteTitle: 'Ook veilig thuiskomen?',
  inviteBody: 'Laat vrienden meekijken tot je er bent, met check-in en alarm.',
  download: 'Download SafeWalk',
  underway: 'Onderweg',
  grace: 'Aankomsttijd verstreken',
  missed: 'Check-in gemist',
  arrived: 'Veilig aangekomen',
  ended: 'Gestopt',
  shareName: 'Locatie delen',
  navGoogle: 'Navigeer naar mij (Google Maps)',
  navApple: 'Apple Kaarten',
  recenter: 'Kaart weer laten volgen',
  privacy: 'Privacymodus',
  battery: 'Batterij bijna leeg',
  notLive: 'Niet meer live',
  dest: 'Bestemming',
  invalid: 'Deze link is ongeldig, verlopen of ingetrokken.',
  missedWarn: 'Er is niet op tijd bevestigd dat alles goed is. Probeer contact op te nemen. Bij direct gevaar: neem contact op met de hulpdiensten voor de plek waar het gevaar is.',
  arrivedNote: 'De locatie wordt niet meer gedeeld.',
  endedShare: 'Delen gestopt of verlopen.',
  endedTrip: 'Gestopt of verlopen, zonder bevestiging van aankomst.',
  privacyLifted: 'De privacymodus is opgeheven door een gemiste check-in of SOS: je ziet nu locatie en batterij.',
  stale: 'De getoonde plek kan verouderd zijn.',
  sosNotify: 'Er is SOS geactiveerd. Neem bij direct gevaar contact op met de hulpdiensten voor de plek waar het gevaar is.',
  missedNotify: 'Er is niet op tijd bevestigd dat alles goed is.',
  loadFail: 'Kon de gegevens niet laden. Opnieuw proberen…',
  notifOn: 'Aan. Laat deze pagina open staan.',
  notifOff: 'Meldingen zijn geweigerd in deze browser. Gebruik e-mail hieronder.',
  needConsent: 'Vink eerst aan dat je deze e-mails wilt ontvangen.',
  untilShare: 'tot het delen stopt',
  untilTimer: 'tot de timer afloopt',
  untilArrival: 'tot verwachte aankomst',
  graceHint: 'om te bevestigen dat alles goed is. Daarna volgt een waarschuwing.',
};

const en: TrackCopy = {
  ...nl,
  htmlLang: 'en',
  pageTitle: 'SafeWalk – follow along',
  loading: 'Loading…',
  codeTitle: 'Access code needed',
  codeBody: 'This link is locked. Ask the person who sent it for the code, preferably by phone.',
  codeAria: '6-digit access code',
  open: 'Open',
  alertsTitle: 'Alerts for SOS, a missed check-in, or arrival',
  notifBtn: 'Turn on alerts in this browser',
  notifHelp: 'Works only while this page is open. A phone may pause a background tab. On iPhone, add the page to your home screen. For alerts when the page is closed, use email below.',
  emailPh: 'you@email.com',
  consent: 'Email me for SOS, a missed check-in, arrival, a low battery, or when location is no longer live, for this link only. You get a confirmation email first. You can unsubscribe in every email. We delete the address when the link ends.',
  emailBtn: 'Request email alerts',
  keyNote: '🔑 This link works like a key: do not forward it. SafeWalk is not an emergency service and does not call emergency services.',
  inviteTitle: 'Want a safer way home too?',
  inviteBody: 'Let friends follow along until you arrive, with check-in and an alarm.',
  download: 'Get SafeWalk',
  underway: 'On the way',
  grace: 'Arrival time passed',
  missed: 'Check-in missed',
  arrived: 'Arrived safely',
  ended: 'Stopped',
  shareName: 'Location sharing',
  navGoogle: 'Navigate to me (Google Maps)',
  navApple: 'Apple Maps',
  recenter: 'Follow the map again',
  privacy: 'Privacy mode',
  battery: 'Battery almost empty',
  notLive: 'No longer live',
  dest: 'Destination',
  invalid: 'This link is invalid, expired, or revoked.',
  missedWarn: 'Safety was not confirmed in time. Try to make contact. In immediate danger: contact the emergency services for the place where the danger is.',
  arrivedNote: 'Location is no longer shared.',
  endedShare: 'Sharing stopped or expired.',
  endedTrip: 'Stopped or expired, without an arrival confirmation.',
  privacyLifted: 'Privacy mode is off because of a missed check-in or SOS. You can see location and battery.',
  stale: 'The place shown may be out of date.',
  sosNotify: 'SOS was started. In immediate danger, contact the emergency services for the place where the danger is.',
  missedNotify: 'Safety was not confirmed in time.',
  loadFail: 'Could not load the data. Trying again…',
  notifOn: 'On. Keep this page open.',
  notifOff: 'Alerts were blocked in this browser. Use email below.',
  needConsent: 'Tick the box first if you want these emails.',
  untilShare: 'until sharing stops',
  untilTimer: 'until the timer ends',
  untilArrival: 'until the expected arrival',
  graceHint: 'to confirm that everything is fine. Then a warning follows.',
};

function copy(htmlLang: string, patch: Partial<TrackCopy>): TrackCopy {
  return { ...en, ...patch, htmlLang };
}

const de = copy('de', {
  pageTitle: 'SafeWalk – mitsehen', loading: 'Laden…', codeTitle: 'Zugangscode nötig',
  codeBody: 'Dieser Link ist gesperrt. Frag die Person, die ihn geschickt hat, nach dem Code, am besten telefonisch.',
  codeAria: 'Zugangscode, 6 Ziffern', open: 'Öffnen',
  alertsTitle: 'Hinweise bei SOS, verpasstem Check-in oder Ankunft',
  notifBtn: 'Hinweise in diesem Browser einschalten',
  notifHelp: 'Geht nur, solange diese Seite offen ist. Ein Telefon kann einen Tab im Hintergrund pausieren. Auf dem iPhone die Seite zum Home-Bildschirm hinzufügen. Sonst E-Mail unten nutzen.',
  emailPh: 'du@email.de',
  consent: 'Schick mir E-Mails bei SOS, verpasstem Check-in, Ankunft, fast leerem Akku oder wenn der Standort nicht mehr live ist, nur für diesen Link. Zuerst kommt eine Bestätigung. Abmelden geht in jeder E-Mail. Die Adresse löschen wir, wenn der Link endet.',
  emailBtn: 'E-Mail-Hinweise anfragen',
  keyNote: '🔑 Dieser Link ist wie ein Schlüssel: nicht weiterleiten. SafeWalk ist kein Notdienst und ruft selbst keinen Notdienst an.',
  inviteTitle: 'Auch sicher nach Hause kommen?', inviteBody: 'Lass Freundinnen und Freunde mitsehen, bis du da bist, mit Check-in und Alarm.', download: 'SafeWalk laden',
  underway: 'Unterwegs', grace: 'Ankunftszeit vorbei', missed: 'Check-in verpasst', arrived: 'Sicher angekommen', ended: 'Gestoppt',
  shareName: 'Standort teilen', navGoogle: 'Zu mir navigieren (Google Maps)', navApple: 'Apple Karten', recenter: 'Karte wieder folgen lassen',
  privacy: 'Privatmodus', battery: 'Akku fast leer', notLive: 'Nicht mehr live', dest: 'Ziel',
  invalid: 'Dieser Link ist ungültig, abgelaufen oder widerrufen.',
  missedWarn: 'Es wurde nicht rechtzeitig bestätigt, dass alles gut ist. Nimm Kontakt auf. Bei unmittelbarer Gefahr: kontaktiere den Notdienst am Ort der Gefahr.',
  sosNotify: 'SOS wurde ausgelöst. Bei unmittelbarer Gefahr kontaktiere den Notdienst am Ort der Gefahr.',
  missedNotify: 'Es wurde nicht rechtzeitig bestätigt, dass alles gut ist.',
});

const fr = copy('fr', {
  pageTitle: 'SafeWalk – suivre', loading: 'Chargement…', codeTitle: 'Code d’accès requis',
  codeBody: 'Ce lien est verrouillé. Demande le code à la personne qui l’a envoyé, de préférence par téléphone.',
  codeAria: 'Code d’accès à 6 chiffres', open: 'Ouvrir',
  alertsTitle: 'Alertes pour un SOS, un check-in manqué ou une arrivée',
  notifBtn: 'Activer les alertes dans ce navigateur',
  notifHelp: 'Ça marche seulement tant que cette page est ouverte. Un téléphone peut mettre un onglet en pause. Sur iPhone, ajoute la page à l’écran d’accueil. Sinon, utilise l’e-mail ci-dessous.',
  emailPh: 'toi@email.fr',
  consent: 'Envoie-moi un e-mail pour un SOS, un check-in manqué, une arrivée, une batterie faible ou si le lieu n’est plus en direct, pour ce lien seulement. Tu reçois d’abord un e-mail de confirmation. Tu peux te désinscrire dans chaque e-mail. L’adresse est effacée à la fin du lien.',
  emailBtn: 'Demander les e-mails',
  keyNote: '🔑 Ce lien agit comme une clé : ne le transfère pas. SafeWalk n’est pas un service d’urgence et n’appelle pas les secours.',
  inviteTitle: 'Rentrer plus sereinement, toi aussi ?', inviteBody: 'Laisse tes proches te suivre jusqu’à l’arrivée, avec check-in et alarme.', download: 'Télécharger SafeWalk',
  underway: 'En route', grace: 'Heure d’arrivée passée', missed: 'Check-in manqué', arrived: 'Arrivé en sécurité', ended: 'Arrêté',
  shareName: 'Partage de lieu', navGoogle: 'Naviguer vers moi (Google Maps)', navApple: 'Plans Apple', recenter: 'Suivre la carte à nouveau',
  privacy: 'Mode privé', battery: 'Batterie presque vide', notLive: 'Plus en direct', dest: 'Destination',
  invalid: 'Ce lien est invalide, expiré ou révoqué.',
  missedWarn: 'La sécurité n’a pas été confirmée à temps. Prends contact. En danger immédiat : contacte les secours du lieu où se trouve le danger.',
  sosNotify: 'Un SOS a été lancé. En danger immédiat, contacte les secours du lieu où se trouve le danger.',
  missedNotify: 'La sécurité n’a pas été confirmée à temps.',
});

const es = copy('es', {
  pageTitle: 'SafeWalk – seguir', loading: 'Cargando…', codeTitle: 'Hace falta un código',
  codeBody: 'Este enlace está bloqueado. Pide el código a quien lo envió, mejor por teléfono.',
  codeAria: 'Código de 6 dígitos', open: 'Abrir',
  alertsTitle: 'Avisos de SOS, check-in perdido o llegada',
  notifBtn: 'Activar avisos en este navegador',
  notifHelp: 'Solo funciona con esta página abierta. Un teléfono puede pausar una pestaña. En iPhone, añade la página a la pantalla de inicio. Si la página está cerrada, usa el correo de abajo.',
  emailPh: 'tu@email.es',
  consent: 'Envíame un correo si hay SOS, un check-in perdido, llegada, batería baja o si la ubicación deja de estar en vivo, solo para este enlace. Primero llega un correo de confirmación. Puedes darte de baja en cada correo. Borramos la dirección cuando acaba el enlace.',
  emailBtn: 'Pedir avisos por correo',
  keyNote: '🔑 Este enlace es como una llave: no lo reenvíes. SafeWalk no es un servicio de emergencia y no llama a los servicios de emergencia.',
  inviteTitle: '¿Tú también quieres llegar bien a casa?', inviteBody: 'Deja que amistades te sigan hasta que llegues, con check-in y alarma.', download: 'Descargar SafeWalk',
  underway: 'En camino', grace: 'Hora de llegada pasada', missed: 'Check-in perdido', arrived: 'Llegada segura', ended: 'Parado',
  shareName: 'Compartir ubicación', navGoogle: 'Navegar hasta mí (Google Maps)', navApple: 'Mapas de Apple', recenter: 'Seguir el mapa otra vez',
  privacy: 'Modo privado', battery: 'Batería casi vacía', notLive: 'Ya no en vivo', dest: 'Destino',
  invalid: 'Este enlace no vale, caducó o se retiró.',
  missedWarn: 'No se confirmó a tiempo que todo está bien. Contacta. Si hay peligro inmediato: contacta con los servicios de emergencia del lugar donde está el peligro.',
  sosNotify: 'Se activó un SOS. Si hay peligro inmediato, contacta con los servicios de emergencia del lugar donde está el peligro.',
  missedNotify: 'No se confirmó a tiempo que todo está bien.',
});

const tr = copy('tr', {
  pageTitle: 'SafeWalk – takip', loading: 'Yükleniyor…', codeTitle: 'Erişim kodu gerekli',
  codeBody: 'Bu bağlantı kilitli. Kodu gönderen kişiden iste, tercihen telefonla.',
  codeAria: '6 haneli erişim kodu', open: 'Aç',
  alertsTitle: 'SOS, kaçan check-in veya varış uyarıları',
  notifBtn: 'Bu tarayıcıda uyarıları aç',
  notifHelp: 'Yalnızca bu sayfa açıkken çalışır. Telefon arka plandaki sekmeyi durdurabilir. iPhone’da sayfayı ana ekrana ekle. Sayfa kapalıyken e-posta kullan.',
  emailPh: 'sen@email.com',
  consent: 'Yalnızca bu bağlantı için SOS, kaçan check-in, varış, düşük pil veya konumun canlı kalmaması durumunda e-posta gönder. Önce onay e-postası gelir. Her e-postadan çıkabilirsin. Bağlantı bitince adresi sileriz.',
  emailBtn: 'E-posta uyarıları iste',
  keyNote: '🔑 Bu bağlantı bir anahtar gibidir: iletme. SafeWalk acil servis değildir ve acil servisleri kendisi aramaz.',
  inviteTitle: 'Sen de güvenle eve varmak ister misin?', inviteBody: 'Varana kadar arkadaşların seni izlesin: check-in ve alarm ile.', download: 'SafeWalk’u indir',
  underway: 'Yolda', grace: 'Varış saati geçti', missed: 'Check-in kaçtı', arrived: 'Güvenle vardı', ended: 'Durdu',
  shareName: 'Konum paylaşımı', navGoogle: 'Bana git (Google Maps)', navApple: 'Apple Haritalar', recenter: 'Haritayı yine izle',
  privacy: 'Gizlilik modu', battery: 'Pil neredeyse bitti', notLive: 'Artık canlı değil', dest: 'Varış',
  invalid: 'Bu bağlantı geçersiz, süresi doldu veya iptal edildi.',
  missedWarn: 'Güvende olduğu zamanında onaylanmadı. İletişime geç. Yakın tehlike varsa tehlikenin bulunduğu bölgenin acil servislerine ulaş.',
  sosNotify: 'SOS başlatıldı. Yakın tehlike varsa tehlikenin bulunduğu bölgenin acil servislerine ulaş.',
  missedNotify: 'Güvende olduğu zamanında onaylanmadı.',
});

const ar = copy('ar', {
  pageTitle: 'SafeWalk – متابعة', loading: 'جارٍ التحميل…', codeTitle: 'يلزم رمز الدخول',
  codeBody: 'هذا الرابط مقفل. اطلب الرمز من الشخص الذي أرسله، ويفضّل بالهاتف.',
  codeAria: 'رمز من 6 أرقام', open: 'فتح',
  alertsTitle: 'تنبيهات الاستغاثة أو فوات التأكيد أو الوصول',
  notifBtn: 'تشغيل التنبيهات في هذا المتصفح',
  notifHelp: 'يعمل فقط وهذه الصفحة مفتوحة. قد يوقف الهاتف اللسان في الخلفية. على آيفون أضف الصفحة إلى الشاشة الرئيسية. إذا أُغلقت الصفحة فاستخدم البريد أدناه.',
  emailPh: 'you@email.com',
  consent: 'أرسل لي بريداً عند الاستغاثة أو فوات التأكيد أو الوصول أو انخفاض البطارية أو توقف الموقع المباشر، لهذا الرابط فقط. يصل أولاً بريد تأكيد. يمكنك الإلغاء من كل بريد. نحذف العنوان عند انتهاء الرابط.',
  emailBtn: 'طلب تنبيهات البريد',
  keyNote: '🔑 هذا الرابط كمفتاح: لا تعِده. SafeWalk ليست خدمة طوارئ ولا تتصل بخدمات الطوارئ بنفسها.',
  inviteTitle: 'هل تريد أنت أيضاً الوصول بأمان؟', inviteBody: 'دع الأصدقاء يتابعونك حتى تصل، مع تأكيد وزر إنذار.', download: 'تنزيل SafeWalk',
  underway: 'في الطريق', grace: 'تجاوز وقت الوصول', missed: 'فات التأكيد', arrived: 'وصل بأمان', ended: 'توقف',
  shareName: 'مشاركة الموقع', navGoogle: 'انتقل إليّ (خرائط Google)', navApple: 'خرائط Apple', recenter: 'تابع الخريطة من جديد',
  privacy: 'وضع الخصوصية', battery: 'البطارية أوشكت على النفاد', notLive: 'لم يعد مباشراً', dest: 'الوجهة',
  invalid: 'هذا الرابط غير صالح أو انتهت صلاحيته أو أُلغي.',
  missedWarn: 'لم يُؤكد في الوقت أن كل شيء بخير. تواصل. عند الخطر المباشر: اتصل بخدمات الطوارئ في مكان الخطر.',
  sosNotify: 'تم تفعيل الاستغاثة. عند الخطر المباشر اتصل بخدمات الطوارئ في مكان الخطر.',
  missedNotify: 'لم يُؤكد في الوقت أن كل شيء بخير.',
});

const pl = copy('pl', {
  pageTitle: 'SafeWalk – podgląd', loading: 'Ładowanie…', codeTitle: 'Potrzebny kod dostępu',
  codeBody: 'Ten link jest zablokowany. Poproś o kod osobę, która go wysłała, najlepiej telefonicznie.',
  codeAria: 'Kod dostępu, 6 cyfr', open: 'Otwórz',
  alertsTitle: 'Alerty przy SOS, braku potwierdzenia albo przyjeździe',
  notifBtn: 'Włącz alerty w tej przeglądarce',
  notifHelp: 'Działa tylko, gdy ta strona jest otwarta. Telefon może wstrzymać kartę w tle. Na iPhonie dodaj stronę do ekranu początkowego. Gdy strona jest zamknięta, użyj e-maila poniżej.',
  emailPh: 'ty@email.pl',
  consent: 'Wyślij mi e-mail przy SOS, braku potwierdzenia, przyjeździe, słabej baterii albo gdy lokalizacja nie jest już na żywo, tylko dla tego linku. Najpierw dostaniesz e-mail potwierdzający. Wypisać się możesz w każdym mailu. Adres kasujemy, gdy link się kończy.',
  emailBtn: 'Poproś o e-maile',
  keyNote: '🔑 Ten link działa jak klucz: nie przekazuj go dalej. SafeWalk nie jest służbą ratunkową i sam nie dzwoni do służb ratunkowych.',
  inviteTitle: 'Chcesz też bezpiecznie wrócić do domu?', inviteBody: 'Niech znajomi patrzą, aż dotrzesz, z potwierdzeniem i alarmem.', download: 'Pobierz SafeWalk',
  underway: 'W drodze', grace: 'Czas przyjazdu minął', missed: 'Brak potwierdzenia', arrived: 'Bezpieczny przyjazd', ended: 'Zatrzymane',
  shareName: 'Udostępnianie lokalizacji', navGoogle: 'Nawiguj do mnie (Google Maps)', navApple: 'Mapy Apple', recenter: 'Znów śledź mapę',
  privacy: 'Tryb prywatny', battery: 'Bateria prawie pusta', notLive: 'Już nie na żywo', dest: 'Cel',
  invalid: 'Ten link jest nieważny, wygasł albo został cofnięty.',
  missedWarn: 'Nie potwierdzono na czas, że wszystko jest w porządku. Skontaktuj się. Przy bezpośrednim zagrożeniu skontaktuj się ze służbami ratunkowymi właściwymi dla miejsca zagrożenia.',
  sosNotify: 'Uruchomiono SOS. Przy bezpośrednim zagrożeniu skontaktuj się ze służbami ratunkowymi właściwymi dla miejsca zagrożenia.',
  missedNotify: 'Nie potwierdzono na czas, że wszystko jest w porządku.',
});

const ALL: Record<string, TrackCopy> = { nl, en, de, fr, es, tr, ar, pl };

export function trackCopy(lang: string | null | undefined): TrackCopy {
  return ALL[lang ?? 'nl'] ?? nl;
}

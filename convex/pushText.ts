import type { UiLang } from './uiLang';

export type PushText = { title: string; body: string };

function L(lang: string): UiLang {
  return (['nl', 'en', 'de', 'fr', 'es', 'tr', 'ar', 'pl'] as const).includes(lang as UiLang) ? lang as UiLang : 'nl';
}

function foreign(lang: string): Exclude<UiLang, 'nl'> {
  const l = L(lang);
  return l === 'nl' ? 'en' : l;
}

/** SOS push. Dutch matches the previous hardcoded copy exactly. */
export function sosPush(lang: string, name: string, link: string | null, ride: string): PushText {
  if (L(lang) === 'nl') {
    const base = link ? `${name} heeft SOS geactiveerd. Laatst bekende locatie: ${link}` : `${name} heeft SOS geactiveerd. Geen recente locatie beschikbaar.`;
    return { title: `🆘 SOS van ${name}`, body: ride ? `${base} ${ride}` : base };
  }
  const title = {
    en: `🆘 SOS from ${name}`, de: `🆘 SOS von ${name}`, fr: `🆘 SOS de ${name}`, es: `🆘 SOS de ${name}`,
    tr: `🆘 ${name} SOS gönderdi`, ar: `🆘 استغاثة من ${name}`, pl: `🆘 SOS od ${name}`,
  }[foreign(lang)];
  const base = link
    ? {
      en: `${name} started SOS. Last known location: ${link}`,
      de: `${name} hat SOS ausgelöst. Letzter Standort: ${link}`,
      fr: `${name} a lancé un SOS. Dernier lieu : ${link}`,
      es: `${name} activó SOS. Última ubicación: ${link}`,
      tr: `${name} SOS başlattı. Son konum: ${link}`,
      ar: `${name} فعّل الاستغاثة. آخر موقع: ${link}`,
      pl: `${name} uruchomił SOS. Ostatnia lokalizacja: ${link}`,
    }[foreign(lang)]
    : {
      en: `${name} started SOS. No recent location.`,
      de: `${name} hat SOS ausgelöst. Kein aktueller Standort.`,
      fr: `${name} a lancé un SOS. Pas de lieu récent.`,
      es: `${name} activó SOS. Sin ubicación reciente.`,
      tr: `${name} SOS başlattı. Güncel konum yok.`,
      ar: `${name} فعّل الاستغاثة. لا يوجد موقع حديث.`,
      pl: `${name} uruchomił SOS. Brak aktualnej lokalizacji.`,
    }[foreign(lang)];
  return { title, body: ride ? `${base} ${ride}` : base };
}

export function falseAlarmPush(lang: string, name: string): PushText {
  if (L(lang) === 'nl') return { title: `✅ ${name}: vals alarm`, body: `${name} heeft aangegeven dat alles goed is.` };
  const title = {
    en: `✅ ${name}: false alarm`, de: `✅ ${name}: Fehlalarm`, fr: `✅ ${name} : fausse alerte`, es: `✅ ${name}: falsa alarma`,
    tr: `✅ ${name}: yanlış alarm`, ar: `✅ ${name}: إنذار كاذب`, pl: `✅ ${name}: fałszywy alarm`,
  }[foreign(lang)];
  const body = {
    en: `${name} says everything is fine.`, de: `${name} sagt, dass alles in Ordnung ist.`,
    fr: `${name} indique que tout va bien.`, es: `${name} dice que todo está bien.`,
    tr: `${name} her şeyin yolunda olduğunu bildirdi.`, ar: `${name} يقول إن كل شيء بخير.`, pl: `${name} potwierdza, że wszystko w porządku.`,
  }[foreign(lang)];
  return { title, body };
}

export function checkInAsk(lang: string, graceMinutes: number): PushText {
  if (L(lang) === 'nl') return {
    title: 'Alles goed?',
    body: `Je verwachte aankomsttijd is verstreken. Bevestig binnen ${graceMinutes} min dat je veilig bent, of verleng.`,
  };
  return {
    en: { title: 'Are you OK?', body: `Your arrival time has passed. Confirm within ${graceMinutes} min that you are safe, or extend.` },
    de: { title: 'Alles gut?', body: `Deine Ankunftszeit ist vorbei. Bestätige innerhalb von ${graceMinutes} Min., dass du sicher bist, oder verlängere.` },
    fr: { title: 'Tout va bien ?', body: `L’heure d’arrivée est passée. Confirme dans ${graceMinutes} min que tu es en sécurité, ou prolonge.` },
    es: { title: '¿Todo bien?', body: `Ya pasó tu hora de llegada. Confirma en ${graceMinutes} min que estás bien, o amplía.` },
    tr: { title: 'İyi misin?', body: `Varış saatin geçti. ${graceMinutes} dk içinde güvende olduğunu onayla veya süreyi uzat.` },
    ar: { title: 'هل أنت بخير؟', body: `تجاوزت وقت الوصول. أكّد خلال ${graceMinutes} د أنك بخير، أو مدّد.` },
    pl: { title: 'Wszystko w porządku?', body: `Minął czas przyjazdu. Potwierdź w ciągu ${graceMinutes} min, że jesteś bezpiecznie, albo przedłuż.` },
  }[foreign(lang)];
}

export function missedViewers(lang: string, name: string, link: string | null, deviceLine: string): PushText {
  if (L(lang) === 'nl') return {
    title: `⚠️ ${name} heeft niet ingecheckt`,
    body: `${name} heeft niet op tijd bevestigd veilig te zijn. ${link ? `Laatst bekende locatie: ${link}` : 'Geen recente locatie.'}${deviceLine ? ` ${deviceLine}.` : ''} Probeer contact op te nemen.`,
  };
  const where = link
    ? { en: `Last known location: ${link}`, de: `Letzter Standort: ${link}`, fr: `Dernier lieu : ${link}`, es: `Última ubicación: ${link}`, tr: `Son konum: ${link}`, ar: `آخر موقع: ${link}`, pl: `Ostatnia lokalizacja: ${link}` }[foreign(lang)]
    : { en: 'No recent location.', de: 'Kein aktueller Standort.', fr: 'Pas de lieu récent.', es: 'Sin ubicación reciente.', tr: 'Güncel konum yok.', ar: 'لا يوجد موقع حديث.', pl: 'Brak aktualnej lokalizacji.' }[foreign(lang)];
  const title = {
    en: `⚠️ ${name} missed check-in`, de: `⚠️ ${name} hat nicht eingecheckt`, fr: `⚠️ ${name} n’a pas confirmé`, es: `⚠️ ${name} no confirmó`,
    tr: `⚠️ ${name} check-in yapmadı`, ar: `⚠️ ${name} لم يؤكد الوصول`, pl: `⚠️ ${name} nie potwierdził`,
  }[foreign(lang)];
  const tail = {
    en: 'Try to make contact.', de: 'Versuch, Kontakt aufzunehmen.', fr: 'Essaie de prendre contact.', es: 'Intenta contactar.',
    tr: 'İletişime geçmeyi dene.', ar: 'حاول التواصل.', pl: 'Spróbuj się skontaktować.',
  }[foreign(lang)];
  return { title, body: `${name}: ${where}${deviceLine ? ` ${deviceLine}.` : ''} ${tail}` };
}

export function missedOwner(lang: string): PushText {
  if (L(lang) === 'nl') return { title: 'Check-in gemist', body: 'Je contacten zijn gewaarschuwd. Open SafeWalk om te bevestigen dat alles goed is.' };
  return {
    en: { title: 'Check-in missed', body: 'Your contacts were alerted. Open SafeWalk to confirm you are safe.' },
    de: { title: 'Check-in verpasst', body: 'Deine Kontakte sind gewarnt. Öffne SafeWalk und bestätige, dass alles gut ist.' },
    fr: { title: 'Check-in manqué', body: 'Tes contacts sont prévenus. Ouvre SafeWalk pour confirmer que tout va bien.' },
    es: { title: 'Check-in perdido', body: 'Tus contactos fueron avisados. Abre SafeWalk para confirmar que estás bien.' },
    tr: { title: 'Check-in kaçtı', body: 'Kişilerin uyarıldı. Güvende olduğunu onaylamak için SafeWalk’u aç.' },
    ar: { title: 'فات تسجيل الوصول', body: 'تم تنبيه جهات اتصالك. افتح SafeWalk لتأكيد أنك بخير.' },
    pl: { title: 'Brak potwierdzenia', body: 'Kontakty dostały alert. Otwórz SafeWalk i potwierdź, że jesteś bezpiecznie.' },
  }[foreign(lang)];
}

export function notLivePush(lang: string, name: string, since: string): PushText {
  if (L(lang) === 'nl') return {
    title: `📡 ${name} is niet meer live`,
    body: `Sinds ${since} komt er geen nieuwe locatie binnen. Dat kan door geen bereik, een lege batterij of een uitgezette telefoon.`,
  };
  const title = {
    en: `📡 ${name} is no longer live`, de: `📡 ${name} ist nicht mehr live`, fr: `📡 ${name} n’est plus en direct`, es: `📡 ${name} ya no está en vivo`,
    tr: `📡 ${name} artık canlı değil`, ar: `📡 ${name} لم يعد متصلاً`, pl: `📡 ${name} nie jest już na żywo`,
  }[foreign(lang)];
  const body = {
    en: `No new location since ${since}. This can be no signal, an empty battery, or a switched-off phone.`,
    de: `Seit ${since} kommt kein neuer Standort. Das kann kein Empfang, ein leerer Akku oder ein ausgeschaltetes Telefon sein.`,
    fr: `Plus de lieu depuis ${since}. Cela peut venir du réseau, d’une batterie vide ou d’un téléphone éteint.`,
    es: `Sin ubicación nueva desde ${since}. Puede ser falta de señal, batería vacía o el teléfono apagado.`,
    tr: `${since} saatinden beri yeni konum yok. Sinyal, boş pil veya kapalı telefon olabilir.`,
    ar: `لا موقع جديد منذ ${since}. قد يكون انقطاع الشبكة أو نفاد البطارية أو إغلاق الهاتف.`,
    pl: `Brak nowej lokalizacji od ${since}. To może być brak zasięgu, pusta bateria albo wyłączony telefon.`,
  }[foreign(lang)];
  return { title, body };
}

export function lowBatteryPush(lang: string, name: string, pct: number | undefined): PushText {
  if (L(lang) === 'nl') return {
    title: `🔋 Batterij van ${name} bijna leeg`,
    body: `${name} heeft nog ${pct}% batterij. Valt de telefoon uit, dan stopt de live locatie.`,
  };
  const title = {
    en: `🔋 ${name}'s battery is low`, de: `🔋 Akku von ${name} fast leer`, fr: `🔋 Batterie de ${name} presque vide`, es: `🔋 Batería de ${name} casi vacía`,
    tr: `🔋 ${name} pilini bitiriyor`, ar: `🔋 بطارية ${name} أوشكت على النفاد`, pl: `🔋 Bateria ${name} jest prawie pusta`,
  }[foreign(lang)];
  const body = {
    en: `${name} has ${pct}% battery left. If the phone dies, live location stops.`,
    de: `${name} hat noch ${pct}% Akku. Geht das Telefon aus, stoppt der Live-Standort.`,
    fr: `${name} a encore ${pct} % de batterie. Si le téléphone s’éteint, le lieu en direct s’arrête.`,
    es: `A ${name} le queda ${pct}% de batería. Si el teléfono se apaga, se detiene la ubicación en vivo.`,
    tr: `${name} kişisinin pili %${pct}. Telefon kapanırsa canlı konum durur.`,
    ar: `تبقى ${pct}% من بطارية ${name}. إذا انطفأ الهاتف يتوقف الموقع المباشر.`,
    pl: `${name} ma ${pct}% baterii. Gdy telefon się wyłączy, lokalizacja na żywo się zatrzyma.`,
  }[foreign(lang)];
  return { title, body };
}

/** In-app/push only. The new code is never included. Dutch is the source. */
export function pinResetPush(lang: string, name: string): PushText {
  if (L(lang) === 'nl') return {
    title: 'Veiligheidscode gewijzigd',
    body: `${name} heeft de veiligheidscode in SafeWalk opnieuw ingesteld. Was jij dit niet, neem contact op. Dit is alleen een melding in de app, geen sms.`,
  };
  const title = {
    en: 'Safety code changed',
    de: 'Sicherheitscode geändert',
    fr: 'Code de sécurité modifié',
    es: 'Código de seguridad cambiado',
    tr: 'Güvenlik kodu değişti',
    ar: 'تم تغيير رمز الأمان',
    pl: 'Kod bezpieczeństwa zmieniony',
  }[foreign(lang)];
  const body = {
    en: `${name} set a new SafeWalk safety code. If this was not you, get in touch. This is an in-app notice only, not a text message.`,
    de: `${name} hat den SafeWalk-Sicherheitscode neu gesetzt. Wenn du das nicht warst, nimm Kontakt auf. Das ist nur eine Meldung in der App, keine SMS.`,
    fr: `${name} a choisi un nouveau code SafeWalk. Si ce n’était pas toi, prends contact. Ceci est seulement une notification dans l’app, pas un SMS.`,
    es: `${name} ha puesto un código nuevo en SafeWalk. Si no fuiste tú, ponte en contacto. Esto es solo un aviso en la app, no un SMS.`,
    tr: `${name} SafeWalk güvenlik kodunu yeniden belirledi. Sen değilsen iletişime geç. Bu yalnızca uygulamadaki bir bildirimdir, SMS değil.`,
    ar: `${name} أعاد ضبط رمز SafeWalk. إن لم تكن أنت، تواصل معه. هذا تنبيه داخل التطبيق فقط، وليس رسالة نصية.`,
    pl: `${name} ustawił nowy kod SafeWalk. Jeśli to nie ty, skontaktuj się. To tylko powiadomienie w aplikacji, nie SMS.`,
  }[foreign(lang)];
  return { title, body };
}

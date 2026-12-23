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

export function wrongPinPush(lang: string, name: string, link: string | null): PushText {
  if (L(lang) === 'nl') return {
    title: `⚠️ Melding van ${name}`,
    body: link ? `Er is een melding verstuurd met een fout wachtwoord. Locatie: ${link}` : 'Er is een melding verstuurd met een fout wachtwoord.',
  };
  const title = {
    en: `⚠️ Alert from ${name}`, de: `⚠️ Meldung von ${name}`, fr: `⚠️ Alerte de ${name}`, es: `⚠️ Aviso de ${name}`,
    tr: `⚠️ ${name} bildirimi`, ar: `⚠️ تنبيه من ${name}`, pl: `⚠️ Alert od ${name}`,
  }[foreign(lang)];
  const body = link
    ? {
      en: `An alert was sent with a wrong password. Location: ${link}`,
      de: `Eine Meldung wurde mit einem falschen Passwort gesendet. Standort: ${link}`,
      fr: `Une alerte a été envoyée avec un mauvais mot de passe. Lieu : ${link}`,
      es: `Se envió un aviso con una contraseña incorrecta. Ubicación: ${link}`,
      tr: `Yanlış parolayla bir bildirim gönderildi. Konum: ${link}`,
      ar: `أُرسل تنبيه بكلمة مرور خاطئة. الموقع: ${link}`,
      pl: `Wysłano alert z błędnym hasłem. Lokalizacja: ${link}`,
    }[foreign(lang)]
    : {
      en: 'An alert was sent with a wrong password.',
      de: 'Eine Meldung wurde mit einem falschen Passwort gesendet.',
      fr: 'Une alerte a été envoyée avec un mauvais mot de passe.',
      es: 'Se envió un aviso con una contraseña incorrecta.',
      tr: 'Yanlış parolayla bir bildirim gönderildi.',
      ar: 'أُرسل تنبيه بكلمة مرور خاطئة.',
      pl: 'Wysłano alert z błędnym hasłem.',
    }[foreign(lang)];
  return { title, body };
}

export function arrivedSafePush(lang: string, name: string): PushText {
  if (L(lang) === 'nl') return { title: `✅ ${name} is veilig aangekomen`, body: `${name} heeft bevestigd veilig te zijn aangekomen (PIN geverifieerd).` };
  return {
    en: { title: `✅ ${name} arrived safely`, body: `${name} confirmed a safe arrival (code checked).` },
    de: { title: `✅ ${name} ist sicher angekommen`, body: `${name} hat die sichere Ankunft bestätigt (Code geprüft).` },
    fr: { title: `✅ ${name} est bien arrivé`, body: `${name} a confirmé être bien arrivé (code vérifié).` },
    es: { title: `✅ ${name} llegó bien`, body: `${name} confirmó que llegó bien (código comprobado).` },
    tr: { title: `✅ ${name} güvenle vardı`, body: `${name} güvenle vardığını onayladı (kod kontrol edildi).` },
    ar: { title: `✅ وصل ${name} بأمان`, body: `${name} أكّد الوصول بأمان (تم التحقق من الرمز).` },
    pl: { title: `✅ ${name} dotarł bezpiecznie`, body: `${name} potwierdził bezpieczne przybycie (kod sprawdzony).` },
  }[foreign(lang)];
}

export function almostArrivedPush(lang: string, name: string, meters: number, dest: string): PushText {
  if (L(lang) === 'nl') return { title: `${name} is bijna aangekomen`, body: `${name} is minder dan ${meters} m van ${dest}.` };
  return {
    en: { title: `${name} is almost there`, body: `${name} is less than ${meters} m from ${dest}.` },
    de: { title: `${name} ist fast da`, body: `${name} ist weniger als ${meters} m von ${dest}.` },
    fr: { title: `${name} est presque arrivé`, body: `${name} est à moins de ${meters} m de ${dest}.` },
    es: { title: `${name} casi llega`, body: `${name} está a menos de ${meters} m de ${dest}.` },
    tr: { title: `${name} neredeyse vardı`, body: `${name}, ${dest} konumuna ${meters} m’den yakın.` },
    ar: { title: `${name} على وشك الوصول`, body: `${name} على بعد أقل من ${meters} م من ${dest}.` },
    pl: { title: `${name} jest już blisko`, body: `${name} jest mniej niż ${meters} m od ${dest}.` },
  }[foreign(lang)];
}

export function tripEndedPush(lang: string, name: string, share: boolean, timer: boolean, reason: 'stopped' | 'arrived' | 'expired' | 'replaced'): PushText {
  const nlTitle = share ? 'Delen gestopt' : timer ? 'Timer beëindigd' : 'Reis beëindigd';
  const nlBody = share
    ? { arrived: `${name} heeft het delen gestopt.`, stopped: `${name} heeft het delen van de locatie gestopt.`, expired: `Het locatie delen van ${name} is verlopen.`, replaced: `${name} heeft het delen gestopt.` }[reason]
    : { arrived: `${name} heeft bevestigd veilig te zijn aangekomen.`, stopped: `${name} heeft het delen van de reis gestopt.`, expired: `De reis van ${name} is verlopen; locatie wordt niet meer gedeeld.`, replaced: `${name} heeft het delen van de reis gestopt.` }[reason];
  if (L(lang) === 'nl') return { title: nlTitle, body: nlBody };
  const title = {
    en: share ? 'Sharing stopped' : timer ? 'Timer ended' : 'Trip ended',
    de: share ? 'Teilen beendet' : timer ? 'Timer beendet' : 'Fahrt beendet',
    fr: share ? 'Partage arrêté' : timer ? 'Minuteur terminé' : 'Trajet terminé',
    es: share ? 'Dejar de compartir' : timer ? 'Temporizador terminado' : 'Viaje terminado',
    tr: share ? 'Paylaşım durdu' : timer ? 'Zamanlayıcı bitti' : 'Yolculuk bitti',
    ar: share ? 'توقفت المشاركة' : timer ? 'انتهى المؤقت' : 'انتهت الرحلة',
    pl: share ? 'Udostępnianie zatrzymane' : timer ? 'Minutnik zakończony' : 'Podróż zakończona',
  }[foreign(lang)];
  const body = {
    en: reason === 'arrived' ? `${name} confirmed a safe arrival.` : reason === 'expired' ? `${name}'s trip expired; location is no longer shared.` : `${name} stopped sharing.`,
    de: reason === 'arrived' ? `${name} hat die sichere Ankunft bestätigt.` : reason === 'expired' ? `Die Fahrt von ${name} ist abgelaufen; der Standort wird nicht mehr geteilt.` : `${name} hat das Teilen beendet.`,
    fr: reason === 'arrived' ? `${name} a confirmé être bien arrivé.` : reason === 'expired' ? `Le trajet de ${name} a expiré ; le lieu n’est plus partagé.` : `${name} a arrêté le partage.`,
    es: reason === 'arrived' ? `${name} confirmó que llegó bien.` : reason === 'expired' ? `El viaje de ${name} caducó; ya no se comparte la ubicación.` : `${name} dejó de compartir.`,
    tr: reason === 'arrived' ? `${name} güvenle vardığını onayladı.` : reason === 'expired' ? `${name} yolculuğunun süresi doldu; konum artık paylaşılmıyor.` : `${name} paylaşımı durdurdu.`,
    ar: reason === 'arrived' ? `${name} أكّد الوصول بأمان.` : reason === 'expired' ? `انتهت رحلة ${name}؛ لم يعد الموقع يُشارك.` : `${name} أوقف المشاركة.`,
    pl: reason === 'arrived' ? `${name} potwierdził bezpieczne przybycie.` : reason === 'expired' ? `Podróż ${name} wygasła; lokalizacja nie jest już udostępniana.` : `${name} zatrzymał udostępnianie.`,
  }[foreign(lang)];
  return { title, body };
}

export function tripStartedPush(lang: string, o: { name: string; kind: string; dest: string; at: string; privacy: boolean; untilStop: boolean; ride: string }): PushText {
  const privacyNl = o.privacy ? ' Je ziet alleen de status; locatie pas bij een gemiste check-in of SOS.' : ' Je kunt de locatie volgen tot het delen eindigt.';
  if (L(lang) === 'nl') {
    return {
      title: o.kind === 'share' ? `${o.name} deelt nu locatie` : o.kind === 'timer' ? `${o.name} heeft een timer gestart` : `${o.name} deelt een reis met je`,
      body: o.kind === 'share'
        ? `${o.name} deelt locatie tot ${o.at}${o.untilStop ? ' (of eerder als diegene stopt; daarna eventueel verlengen)' : ''}.${privacyNl}`
        : o.kind === 'timer' ? `${o.name}: ${o.dest} (tot ${o.at}).${privacyNl}` : `${o.name} is onderweg naar ${o.dest} (verwacht ${o.at}).${privacyNl}${o.ride}`,
    };
  }
  const title = {
    en: o.kind === 'share' ? `${o.name} is sharing location` : o.kind === 'timer' ? `${o.name} started a timer` : `${o.name} is sharing a trip`,
    de: o.kind === 'share' ? `${o.name} teilt jetzt den Standort` : o.kind === 'timer' ? `${o.name} hat einen Timer gestartet` : `${o.name} teilt eine Fahrt`,
    fr: o.kind === 'share' ? `${o.name} partage sa position` : o.kind === 'timer' ? `${o.name} a démarré un minuteur` : `${o.name} partage un trajet`,
    es: o.kind === 'share' ? `${o.name} comparte la ubicación` : o.kind === 'timer' ? `${o.name} inició un temporizador` : `${o.name} comparte un viaje`,
    tr: o.kind === 'share' ? `${o.name} konum paylaşıyor` : o.kind === 'timer' ? `${o.name} bir zamanlayıcı başlattı` : `${o.name} bir yolculuk paylaşıyor`,
    ar: o.kind === 'share' ? `${o.name} يشارك الموقع` : o.kind === 'timer' ? `${o.name} بدأ مؤقتًا` : `${o.name} يشارك رحلة`,
    pl: o.kind === 'share' ? `${o.name} udostępnia lokalizację` : o.kind === 'timer' ? `${o.name} uruchomił minutnik` : `${o.name} udostępnia podróż`,
  }[foreign(lang)];
  const body = {
    en: `${o.name} is sharing until ${o.at}. ${o.privacy ? 'You see status only until a missed check-in or SOS.' : 'You can follow until sharing ends.'}`,
    de: `${o.name} teilt bis ${o.at}. ${o.privacy ? 'Du siehst nur den Status, bis ein Check-in fehlt oder SOS kommt.' : 'Du kannst folgen, bis das Teilen endet.'}`,
    fr: `${o.name} partage jusqu’à ${o.at}. ${o.privacy ? 'Tu vois seulement le statut jusqu’à un check-in manqué ou un SOS.' : 'Tu peux suivre jusqu’à la fin du partage.'}`,
    es: `${o.name} comparte hasta ${o.at}. ${o.privacy ? 'Solo ves el estado hasta un check-in perdido o un SOS.' : 'Puedes seguir hasta que termine el uso compartido.'}`,
    tr: `${o.name} ${o.at} saatine kadar paylaşıyor. ${o.privacy ? 'Kaçan check-in veya SOS’a kadar yalnızca durumu görürsün.' : 'Paylaşım bitene kadar izleyebilirsin.'}`,
    ar: `${o.name} يشارك حتى ${o.at}. ${o.privacy ? 'ترى الحالة فقط حتى تسجيل وصول فائت أو SOS.' : 'يمكنك المتابعة حتى تنتهي المشاركة.'}`,
    pl: `${o.name} udostępnia do ${o.at}. ${o.privacy ? 'Widzisz tylko status do pominiętego check-inu albo SOS.' : 'Możesz śledzić, aż udostępnianie się skończy.'}`,
  }[foreign(lang)];
  return { title, body };
}

export function motionCheckPush(lang: string, kind: 'stationary' | 'deviation' | 'no_data'): PushText {
  const nlBody = {
    stationary: 'Je staat al een tijdje stil. Alles goed?',
    deviation: 'Je lijkt verder van je bestemming te gaan. Alles goed?',
    no_data: 'We ontvangen al even geen locatie meer. Alles goed? (Controleer GPS en internet.)',
  }[kind] + ' Open SafeWalk om te bevestigen.';
  if (L(lang) === 'nl') return { title: 'Extra check-in', body: nlBody };
  const body = {
    stationary: { en: 'You have been still for a while. Are you OK? Open SafeWalk to confirm.', de: 'Du stehst schon eine Weile still. Alles gut? Öffne SafeWalk zum Bestätigen.', fr: 'Tu es immobile depuis un moment. Tout va bien ? Ouvre SafeWalk pour confirmer.', es: 'Llevas un rato quieto. ¿Todo bien? Abre SafeWalk para confirmar.', tr: 'Bir süredir duruyorsun. İyi misin? Onaylamak için SafeWalk’u aç.', ar: 'أنت ثابت منذ فترة. هل أنت بخير؟ افتح SafeWalk للتأكيد.', pl: 'Od jakiegoś czasu stoisz w miejscu. Wszystko w porządku? Otwórz SafeWalk, aby potwierdzić.' },
    deviation: { en: 'You seem to be moving away from your destination. Are you OK? Open SafeWalk to confirm.', de: 'Du scheinst dich von deinem Ziel zu entfernen. Alles gut? Öffne SafeWalk zum Bestätigen.', fr: 'Tu sembles t’éloigner de ta destination. Tout va bien ? Ouvre SafeWalk pour confirmer.', es: 'Parece que te alejas de tu destino. ¿Todo bien? Abre SafeWalk para confirmar.', tr: 'Hedefinden uzaklaşıyor gibisin. İyi misin? Onaylamak için SafeWalk’u aç.', ar: 'يبدو أنك تبتعد عن وجهتك. هل أنت بخير؟ افتح SafeWalk للتأكيد.', pl: 'Wygląda na to, że oddalasz się od celu. Wszystko w porządku? Otwórz SafeWalk, aby potwierdzić.' },
    no_data: { en: 'We have not received a location for a while. Are you OK? Open SafeWalk to confirm.', de: 'Wir bekommen schon eine Weile keinen Standort. Alles gut? Öffne SafeWalk zum Bestätigen.', fr: 'Nous ne recevons plus de lieu depuis un moment. Tout va bien ? Ouvre SafeWalk pour confirmer.', es: 'Hace un rato que no recibimos ubicación. ¿Todo bien? Abre SafeWalk para confirmar.', tr: 'Bir süredir konum gelmiyor. İyi misin? Onaylamak için SafeWalk’u aç.', ar: 'لم يصل موقع منذ فترة. هل أنت بخير؟ افتح SafeWalk للتأكيد.', pl: 'Od jakiegoś czasu nie dostajemy lokalizacji. Wszystko w porządku? Otwórz SafeWalk, aby potwierdzić.' },
  }[kind][foreign(lang)];
  const title = { en: 'Extra check-in', de: 'Extra-Check-in', fr: 'Check-in extra', es: 'Check-in extra', tr: 'Ek check-in', ar: 'تسجيل وصول إضافي', pl: 'Dodatkowy check-in' }[foreign(lang)];
  return { title, body };
}

export function unsafePush(lang: string, name: string, maps: string | null, trackHint: string): PushText {
  if (L(lang) === 'nl') return {
    title: `🆘 ${name} voelt zich niet veilig`,
    body: maps
      ? `${name} heeft "Ik voel me niet veilig" geactiveerd. Locatie: ${maps}.${trackHint} SafeWalk belt niet 112.`
      : `${name} heeft "Ik voel me niet veilig" geactiveerd. Geen recente locatie.${trackHint} SafeWalk belt niet 112.`,
  };
  const title = {
    en: `🆘 ${name} does not feel safe`, de: `🆘 ${name} fühlt sich nicht sicher`, fr: `🆘 ${name} ne se sent pas en sécurité`,
    es: `🆘 ${name} no se siente seguro`, tr: `🆘 ${name} kendini güvende hissetmiyor`, ar: `🆘 ${name} لا يشعر بالأمان`, pl: `🆘 ${name} nie czuje się bezpiecznie`,
  }[foreign(lang)];
  const where = maps
    ? { en: `Location: ${maps}.`, de: `Standort: ${maps}.`, fr: `Lieu : ${maps}.`, es: `Ubicación: ${maps}.`, tr: `Konum: ${maps}.`, ar: `الموقع: ${maps}.`, pl: `Lokalizacja: ${maps}.` }[foreign(lang)]
    : { en: 'No recent location.', de: 'Kein aktueller Standort.', fr: 'Pas de lieu récent.', es: 'Sin ubicación reciente.', tr: 'Güncel konum yok.', ar: 'لا يوجد موقع حديث.', pl: 'Brak aktualnej lokalizacji.' }[foreign(lang)];
  const tail = { en: 'SafeWalk does not call 112.', de: 'SafeWalk ruft nicht 112 an.', fr: 'SafeWalk n’appelle pas le 112.', es: 'SafeWalk no llama al 112.', tr: 'SafeWalk 112’yi aramaz.', ar: 'SafeWalk لا يتصل بـ 112.', pl: 'SafeWalk nie dzwoni pod 112.' }[foreign(lang)];
  return { title, body: `${where}${trackHint} ${tail}` };
}

export function comeQuickPush(lang: string, name: string, link: string | null): PushText {
  if (L(lang) === 'nl') return {
    title: `🟠 ${name}: kom snel`,
    body: link ? `${name} vraagt je snel te komen. Locatie: ${link}. SafeWalk belt niet 112.` : `${name} vraagt je snel te komen. Geen recente locatie. SafeWalk belt niet 112.`,
  };
  const title = {
    en: `🟠 ${name}: come quickly`, de: `🟠 ${name}: komm schnell`, fr: `🟠 ${name} : viens vite`, es: `🟠 ${name}: ven rápido`,
    tr: `🟠 ${name}: çabuk gel`, ar: `🟠 ${name}: تعال بسرعة`, pl: `🟠 ${name}: przyjdź szybko`,
  }[foreign(lang)];
  const body = link
    ? { en: `${name} asks you to come quickly. Location: ${link}. SafeWalk does not call 112.`, de: `${name} bittet dich, schnell zu kommen. Standort: ${link}. SafeWalk ruft nicht 112 an.`, fr: `${name} te demande de venir vite. Lieu : ${link}. SafeWalk n’appelle pas le 112.`, es: `${name} te pide que vengas rápido. Ubicación: ${link}. SafeWalk no llama al 112.`, tr: `${name} çabuk gelmeni istiyor. Konum: ${link}. SafeWalk 112’yi aramaz.`, ar: `${name} يطلب أن تأتي بسرعة. الموقع: ${link}. SafeWalk لا يتصل بـ 112.`, pl: `${name} prosi, żebyś szybko przyszedł. Lokalizacja: ${link}. SafeWalk nie dzwoni pod 112.` }[foreign(lang)]
    : { en: `${name} asks you to come quickly. No recent location. SafeWalk does not call 112.`, de: `${name} bittet dich, schnell zu kommen. Kein aktueller Standort. SafeWalk ruft nicht 112 an.`, fr: `${name} te demande de venir vite. Pas de lieu récent. SafeWalk n’appelle pas le 112.`, es: `${name} te pide que vengas rápido. Sin ubicación reciente. SafeWalk no llama al 112.`, tr: `${name} çabuk gelmeni istiyor. Güncel konum yok. SafeWalk 112’yi aramaz.`, ar: `${name} يطلب أن تأتي بسرعة. لا يوجد موقع حديث. SafeWalk لا يتصل بـ 112.`, pl: `${name} prosi, żebyś szybko przyszedł. Brak aktualnej lokalizacji. SafeWalk nie dzwoni pod 112.` }[foreign(lang)];
  return { title, body };
}

export function geofencePush(lang: string, name: string, where: string, enter: boolean, link: string | null): PushText {
  const title = enter ? `${name} is bij ${where} aangekomen` : `${name} heeft ${where} verlaten`;
  const body = link ? `${title}. Laatst bekende locatie: ${link}. SafeWalk belt niet 112.` : `${title}. SafeWalk belt niet 112.`;
  if (L(lang) === 'nl') return { title, body };
  const t = enter
    ? { en: `${name} arrived at ${where}`, de: `${name} ist bei ${where} angekommen`, fr: `${name} est arrivé à ${where}`, es: `${name} llegó a ${where}`, tr: `${name} ${where} konumuna vardı`, ar: `وصل ${name} إلى ${where}`, pl: `${name} dotarł do ${where}` }[foreign(lang)]
    : { en: `${name} left ${where}`, de: `${name} hat ${where} verlassen`, fr: `${name} a quitté ${where}`, es: `${name} salió de ${where}`, tr: `${name} ${where} konumundan ayrıldı`, ar: `غادر ${name} ${where}`, pl: `${name} opuścił ${where}` }[foreign(lang)];
  const b = link
    ? { en: `${t}. Last known location: ${link}. SafeWalk does not call 112.`, de: `${t}. Letzter Standort: ${link}. SafeWalk ruft nicht 112 an.`, fr: `${t}. Dernier lieu : ${link}. SafeWalk n’appelle pas le 112.`, es: `${t}. Última ubicación: ${link}. SafeWalk no llama al 112.`, tr: `${t}. Son konum: ${link}. SafeWalk 112’yi aramaz.`, ar: `${t}. آخر موقع: ${link}. SafeWalk لا يتصل بـ 112.`, pl: `${t}. Ostatnia lokalizacja: ${link}. SafeWalk nie dzwoni pod 112.` }[foreign(lang)]
    : { en: `${t}. SafeWalk does not call 112.`, de: `${t}. SafeWalk ruft nicht 112 an.`, fr: `${t}. SafeWalk n’appelle pas le 112.`, es: `${t}. SafeWalk no llama al 112.`, tr: `${t}. SafeWalk 112’yi aramaz.`, ar: `${t}. SafeWalk لا يتصل بـ 112.`, pl: `${t}. SafeWalk nie dzwoni pod 112.` }[foreign(lang)];
  return { title: t, body: b };
}

export function childSharePush(lang: string, name: string): PushText {
  if (L(lang) === 'nl') return { title: `${name} deelt locatie`, body: `${name} deelt nu locatie met je, zolang SafeWalk op de telefoon loopt of de zichtbare locatiemelding aanstaat. Geen 24-uurs achtergrondlocatie.` };
  return {
    en: { title: `${name} is sharing location`, body: `${name} is sharing location with you while SafeWalk is open or the visible location notice is on.` },
    de: { title: `${name} teilt den Standort`, body: `${name} teilt den Standort mit dir, solange SafeWalk offen ist oder die sichtbare Standortmeldung an ist.` },
    fr: { title: `${name} partage sa position`, body: `${name} partage sa position avec toi tant que SafeWalk est ouvert ou que l’avis de position visible est actif.` },
    es: { title: `${name} comparte la ubicación`, body: `${name} comparte la ubicación contigo mientras SafeWalk está abierto o el aviso visible de ubicación está activo.` },
    tr: { title: `${name} konum paylaşıyor`, body: `${name} SafeWalk açıkken veya görünür konum bildirimi açıkken konumunu seninle paylaşıyor.` },
    ar: { title: `${name} يشارك الموقع`, body: `${name} يشارك الموقع معك طالما SafeWalk مفتوح أو إشعار الموقع الظاهر يعمل.` },
    pl: { title: `${name} udostępnia lokalizację`, body: `${name} udostępnia ci lokalizację, dopóki SafeWalk jest otwarty albo widać powiadomienie o lokalizacji.` },
  }[foreign(lang)];
}

export function childArrivedPush(lang: string, name: string, home: boolean, maps: string | null): PushText {
  const where = home ? 'thuis' : 'school';
  if (L(lang) === 'nl') return {
    title: `${name} is veilig ${where}`,
    body: maps ? `${name} geeft aan veilig ${where} te zijn aangekomen. Locatie: ${maps}. SafeWalk belt niet 112.` : `${name} geeft aan veilig ${where} te zijn aangekomen. SafeWalk belt niet 112.`,
  };
  const place = home
    ? { en: 'home', de: 'zu Hause', fr: 'à la maison', es: 'en casa', tr: 'evde', ar: 'في المنزل', pl: 'w domu' }[foreign(lang)]
    : { en: 'school', de: 'in der Schule', fr: 'à l’école', es: 'en el colegio', tr: 'okulda', ar: 'في المدرسة', pl: 'w szkole' }[foreign(lang)];
  const title = { en: `${name} is safe at ${place}`, de: `${name} ist sicher ${place}`, fr: `${name} est en sécurité ${place}`, es: `${name} está bien ${place}`, tr: `${name} ${place} güvende`, ar: `${name} بأمان ${place}`, pl: `${name} jest bezpiecznie ${place}` }[foreign(lang)];
  const body = maps
    ? { en: `${name} says they arrived safely. Location: ${maps}. SafeWalk does not call 112.`, de: `${name} sagt, sicher angekommen zu sein. Standort: ${maps}. SafeWalk ruft nicht 112 an.`, fr: `${name} indique être bien arrivé. Lieu : ${maps}. SafeWalk n’appelle pas le 112.`, es: `${name} dice que llegó bien. Ubicación: ${maps}. SafeWalk no llama al 112.`, tr: `${name} güvenle vardığını söylüyor. Konum: ${maps}. SafeWalk 112’yi aramaz.`, ar: `${name} يقول إنه وصل بأمان. الموقع: ${maps}. SafeWalk لا يتصل بـ 112.`, pl: `${name} mówi, że dotarł bezpiecznie. Lokalizacja: ${maps}. SafeWalk nie dzwoni pod 112.` }[foreign(lang)]
    : { en: `${name} says they arrived safely. SafeWalk does not call 112.`, de: `${name} sagt, sicher angekommen zu sein. SafeWalk ruft nicht 112 an.`, fr: `${name} indique être bien arrivé. SafeWalk n’appelle pas le 112.`, es: `${name} dice que llegó bien. SafeWalk no llama al 112.`, tr: `${name} güvenle vardığını söylüyor. SafeWalk 112’yi aramaz.`, ar: `${name} يقول إنه وصل بأمان. SafeWalk لا يتصل بـ 112.`, pl: `${name} mówi, że dotarł bezpiecznie. SafeWalk nie dzwoni pod 112.` }[foreign(lang)];
  return { title, body };
}

export function childLinkedPush(lang: string, childName: string): PushText {
  if (L(lang) === 'nl') return { title: `${childName} is gekoppeld`, body: `${childName} heeft je koppelcode gebruikt. Kindermodus staat klaar. Je kunt de koppeling altijd intrekken.` };
  return {
    en: { title: `${childName} is linked`, body: `${childName} used your link code. Child mode is ready. You can revoke the link at any time.` },
    de: { title: `${childName} ist gekoppelt`, body: `${childName} hat deinen Koppelcode benutzt. Der Kindermodus ist bereit. Du kannst die Kopplung jederzeit aufheben.` },
    fr: { title: `${childName} est lié`, body: `${childName} a utilisé ton code de liaison. Le mode enfant est prêt. Tu peux retirer le lien à tout moment.` },
    es: { title: `${childName} está vinculado`, body: `${childName} usó tu código. El modo niño está listo. Puedes quitar el vínculo cuando quieras.` },
    tr: { title: `${childName} bağlandı`, body: `${childName} bağlama kodunu kullandı. Çocuk modu hazır. Bağlantıyı istediğin zaman kaldırabilirsin.` },
    ar: { title: `تم ربط ${childName}`, body: `${childName} استخدم رمز الربط. وضع الطفل جاهز. يمكنك إلغاء الربط في أي وقت.` },
    pl: { title: `${childName} jest połączony`, body: `${childName} użył twojego kodu. Tryb dziecka jest gotowy. Możesz cofnąć połączenie w każdej chwili.` },
  }[foreign(lang)];
}


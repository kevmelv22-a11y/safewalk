import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Choice } from '../../../src/components/Choice';
import { Button, H1, Notice, P, Screen } from '../../../src/components/ui';
import { loadTravelMinutes, saveTravelMinutes } from '../../../src/lib/travelMinutes';
import { DEFAULT_TRAVEL_MINUTES, parseTravelMinutes, TRAVEL_MINUTES, type TravelMinutes } from '../../../src/lib/tripTools';

/** Explicit save only. Opening or saving this screen never starts a trip. */
export default function DefaultTravelTime() {
  const { t } = useTranslation();
  const [minutes, setMinutes] = useState<TravelMinutes>(DEFAULT_TRAVEL_MINUTES);
  const [saved, setSaved] = useState<TravelMinutes | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    void loadTravelMinutes().then((stored) => {
      if (!live || stored === null) return;
      setSaved(stored);
      setMinutes(stored);
    }).catch(() => undefined);
    return () => { live = false; };
  }, []);

  const save = async () => {
    const selected = parseTravelMinutes(minutes);
    if (selected === null || busy) return;
    setBusy(true);
    setError(false);
    try {
      await saveTravelMinutes(selected);
      setSaved(selected);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <H1>{t('tripTools.favoriteTitle')}</H1>
      <P muted>{t('tripTools.favoriteBody')}</P>
      <Choice<TravelMinutes>
        label={t('tripTools.favoriteTitle')}
        value={minutes}
        onChange={(value) => { setError(false); setMinutes(value); }}
        options={TRAVEL_MINUTES.map((m) => ({ value: m, label: t('ui.minutes', { n: m }) }))}
      />
      {saved === minutes && !error
        ? <P muted>{t('tripTools.favoriteSaved', { minutes })}</P>
        : <Button title={t('tripTools.favoriteSave', { minutes })} variant="secondary" loading={busy} onPress={() => { void save(); }} />}
      {error && <Notice kind="warn">{t('tripTools.favoriteError')}</Notice>}
    </Screen>
  );
}

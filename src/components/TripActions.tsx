import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActionButtons } from './ActionButtons';
import { Button, Notice, P } from './ui';

type Kind = 'unsafe' | 'come' | 'safe';

type Props = {
  onUnsafe: () => Promise<void> | void;
  onCome: () => Promise<void> | void;
  onSafe: () => Promise<void> | void;
  onError?: (error: unknown) => void;
  disabled?: boolean;
};

/** Three large actions after a trip has started. Alerting actions wait 5 seconds so a stray tap can be undone. */
export function TripActions({ onUnsafe, onCome, onSafe, onError, disabled }: Props) {
  const { t } = useTranslation();
  const [pending, setPending] = useState<Kind | null>(null);
  const [left, setLeft] = useState(5);
  const [busy, setBusy] = useState<Kind | null>(null);
  const fired = useRef(false);
  // Het reisscherm rendert elke seconde opnieuw. Nieuwe callbacks mogen de aftel-timer niet resetten.
  const actions = useRef({ onUnsafe, onCome, onSafe, onError });
  useEffect(() => {
    actions.current = { onUnsafe, onCome, onSafe, onError };
  });

  useEffect(() => {
    if (!pending) return;
    if (left <= 0) {
      if (fired.current) return;
      fired.current = true;
      const kind = pending;
      setPending(null);
      setBusy(kind);
      const run = kind === 'unsafe' ? actions.current.onUnsafe : kind === 'come' ? actions.current.onCome : actions.current.onSafe;
      void Promise.resolve(run()).catch((error) => { actions.current.onError?.(error); }).finally(() => setBusy(null));
      return;
    }
    const timer = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [pending, left]);

  const arm = (kind: Kind) => {
    if (disabled || busy) return;
    fired.current = false;
    setLeft(5);
    setPending(kind);
  };

  if (pending) {
    const title = pending === 'unsafe' ? t('flow.session.unsafe') : pending === 'come' ? t('flow.session.come') : t('flow.session.safe');
    return (
      <>
        {pending !== 'safe' && <Notice kind="warn">{t('flow.session.alertRecipients')}</Notice>}
        <P>{title}</P>
        <P muted>{t(pending === 'safe' ? 'flow.session.undoArrival' : 'flow.session.undoBody', { seconds: left })}</P>
        <Button title={t('flow.session.undo')} variant="secondary" onPress={() => { fired.current = true; setPending(null); }} />
      </>
    );
  }

  return (
    <>
      <P muted>{t('flow.session.alertRecipients')}</P>
      <ActionButtons
        onUnsafe={() => arm('unsafe')}
        onComeQuick={() => arm('come')}
        onSafe={() => arm('safe')}
        disabled={disabled || !!busy}
        busy={busy}
      />
    </>
  );
}

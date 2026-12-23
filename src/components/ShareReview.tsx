import { useTranslation } from 'react-i18next';
import type { LinkDuration } from '../../convex/liveShare';
import type { ShareReview } from '../lib/tripTools';
import { Button, Card, H1, Notice, P, Screen } from './ui';

const LINK_LABELS: Record<Exclude<LinkDuration, 'arrival'>, string> = {
  '15m': 'flow.share.l15', '1h': 'flow.share.l1', '8h': 'flow.share.d8',
};

export function ShareReviewPage<T extends string>({ review, onConfirm, onEdit, busy = false }: {
  review: ShareReview<T>;
  onConfirm: () => void;
  onEdit: () => void;
  busy?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const end = new Date(review.endsAt).toLocaleString(i18n.resolvedLanguage ?? i18n.language, {
    weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  });

  return (
    <Screen ambient={false}>
      <H1>{t('tripTools.review')}</H1>
      <P muted>{t('tripTools.reviewIntro')}</P>
      <Card>
        <P>{t('tripTools.reviewViewers')}</P>
        {review.viewers.length ? review.viewers.map(({ userId, name }) => <P key={userId} muted>{name}</P>)
          : <P muted>{t('tripTools.reviewNoViewers')}</P>}
      </Card>
      <Card>
        <P>{t('tripTools.reviewLink')}</P>
        {review.link ? (
          <>
            <P muted>{t(review.link.duration === 'arrival' ? 'tripTools.reviewLinkSession' : LINK_LABELS[review.link.duration])}</P>
            <P muted>{t(review.link.withCode ? 'tripTools.reviewWithCode' : 'tripTools.reviewWithoutCode')}</P>
            <P muted>{t('tripTools.reviewManualLink')}</P>
          </>
        ) : <P muted>{t('tripTools.reviewNoLink')}</P>}
      </Card>
      <Card>
        <P>{t('tripTools.reviewEnd', { end })}</P>
        <P muted>{t(review.untilStop ? 'tripTools.reviewRenew' : 'tripTools.reviewStopEarly')}</P>
      </Card>
      <Notice>{t('tripTools.reviewLocation')}</Notice>
      <Button title={t('tripTools.reviewConfirm')} variant="success" onPress={onConfirm} loading={busy} disabled={busy} />
      <Button title={t('tripTools.reviewEdit')} variant="secondary" onPress={onEdit} disabled={busy} />
    </Screen>
  );
}

import { useTranslation } from 'react-i18next';
import { i18n } from '../i18n';
import { deliveryIcon, deliveryLabel } from '../lib/safety';
import { Card, P } from './ui';

export type Delivery = { recipientId: string; status: string; detail: string | null; name: string };
export function DeliveryList({ deliveries }: { deliveries: Delivery[] }) {
  useTranslation();
  return (
    <Card>
      <P>{i18n.t('ui.deliveryTitle')}</P>
      {deliveries.length === 0 && <P muted>{i18n.t('ui.deliveryEmpty')}</P>}
      {deliveries.map((d) => (
        <P key={d.recipientId} muted>{deliveryIcon(d.status)} {d.name}: {deliveryLabel[d.status]}{d.detail ? ` (${d.detail})` : ''}</P>
      ))}
    </Card>
  );
}

import { useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import { P, Screen } from '../../../src/components/ui';
import { StaffDenied, StaffPanelBody } from '../../../src/components/StaffPanel';
import { staffDataEnabled, staffGate } from '../../../src/lib/staffPanel';
import { ScreenErrorBoundary } from '../../../src/components/ScreenErrorBoundary';

/**
 * Staff data queries live in LiveStaffWorkspace, which mounts only after
 * `staff.whoami` says this account is staff or admin. A normal account gets
 * the denial screen and no user, gift, or log subscription.
 */
export default function StaffRoute() {
  const { t } = useTranslation();
  return (
    <ScreenErrorBoundary message={t('fix.staffLoadFail')}>
      <StaffRouteBody />
    </ScreenErrorBoundary>
  );
}

function StaffRouteBody() {
  const { t } = useTranslation();
  const who = useQuery(api.staff.whoami);
  const gate = staffGate(who);
  if (gate === 'loading') return <Screen><P muted>{t('staff.loading')}</P></Screen>;
  if (!staffDataEnabled(gate)) return <StaffDenied />;
  return <LiveStaffWorkspace isAdmin={gate === 'admin'} />;
}

function LiveStaffWorkspace({ isAdmin }: { isAdmin: boolean }) {
  const [search, setSearch] = useState('');
  const trimmed = search.trim();
  const users = useQuery(api.staff.users, { search: trimmed || undefined });
  const grants = useQuery(api.staff.grants, {});
  const rows = useQuery(api.staff.log, {});
  const grant = useMutation(api.staff.grant);
  const extend = useMutation(api.staff.extend);
  const revoke = useMutation(api.staff.revoke);
  const setStaff = useMutation(api.admin.setStaff);
  return (
    <StaffPanelBody
      isAdmin={isAdmin}
      users={users}
      grants={grants}
      log={rows}
      search={search}
      onSearch={setSearch}
      onGrant={(userId, duration, customExpiresAt, note) => grant({
        userId: userId as Id<'users'>,
        tier: 'premium',
        duration,
        customExpiresAt,
        note: note || undefined,
      }).then(() => undefined)}
      onExtend={(grantId, duration, customExpiresAt) => extend({
        grantId: grantId as Id<'staffGrants'>,
        duration,
        customExpiresAt,
      }).then(() => undefined)}
      onRevoke={(grantId) => revoke({ grantId: grantId as Id<'staffGrants'> }).then(() => undefined)}
      onSetStaff={(userId, enabled) => setStaff({ userId: userId as Id<'users'>, enabled }).then(() => undefined)}
    />
  );
}

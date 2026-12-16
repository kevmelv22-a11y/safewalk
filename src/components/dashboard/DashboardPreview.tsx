import React from 'react';
import { DashboardHeader } from './DashboardHeader';
import { DashboardShell } from './DashboardShell';
import { NavGrid } from './NavGrid';
import { StatusPanel } from './StatusPanel';
import { Disclaimer } from '../ui';
import { LocationAccessBody } from '../LocationAccessCard';

const noop = () => undefined;

/** Static home for local screenshots. No account, no location read, no alarm. */
export function DashboardPreview() {
  return (
    <DashboardShell>
      <DashboardHeader />
      <LocationAccessBody
        variant="dash"
        access="when_in_use"
        note={null}
        busy={false}
        showAlways
        showSettings={false}
        onWhileUsing={noop}
        onAlways={noop}
        onOpenSettings={noop}
      />
      <StatusPanel sharing={false} contactCount={2} />
      <NavGrid
        onLiveNow={noop}
        onCall112={noop}
        onContacts={noop}
        onHistory={noop}
        onPremium={noop}
        onSettings={noop}
        onFakeCall={noop}
        onCheckIn={noop}
        onHulplijnen={noop}
        onSafePlaces={noop}
      />
      <Disclaimer />
    </DashboardShell>
  );
}

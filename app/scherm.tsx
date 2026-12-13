import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { screenshotMode } from '../src/lib/screenshotMode';
import { LanguagePicker } from '../src/components/LanguagePicker';
import { DashboardShell } from '../src/components/dashboard/DashboardShell';
import { DashboardHeader } from '../src/components/dashboard/DashboardHeader';
import { StatusPanel } from '../src/components/dashboard/StatusPanel';
import { ActionButtons } from '../src/components/ActionButtons';
import { NavGrid } from '../src/components/dashboard/NavGrid';
import { HelplinesBody } from './hulplijnen';
import { Card, H1, Notice, P, Screen } from '../src/components/ui';
import { LocationAccessBody } from '../src/components/LocationAccessCard';
import { useTranslation } from 'react-i18next';
import { PinRecoveryPreview } from '../src/components/PinRecoveryView';
import { StaffDenied, StaffPanelPreview, StaffSettingsEntry } from '../src/components/StaffPanel';

/** Static screens for language screenshots. Only rendered when EXPO_PUBLIC_SCREENSHOTS=1. */
export default function Scherm() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ view?: string; region?: string; variant?: string; shot?: string }>();
  if (!screenshotMode) return <Redirect href="/" />;
  const view = params.view ?? 'taal';
  if (view === 'staff') {
    const shot = typeof params.shot === 'string' ? params.shot : 'users';
    if (shot === 'denied') return <StaffDenied />;
    if (shot === 'entry') {
      return (
        <Screen>
          <H1>{t('settings.title')}</H1>
          <StaffSettingsEntry onOpen={() => undefined} />
        </Screen>
      );
    }
    const panel = shot === 'confirm' || shot === 'gifts' || shot === 'log' ? shot : 'users';
    return <StaffPanelPreview shot={panel} />;
  }
  if (view === 'pinherstel') {
    const variant = typeof params.variant === 'string' ? params.variant : 'password';
    return <PinRecoveryPreview variant={variant} />;
  }
  if (view === 'nood') {
    const region = typeof params.region === 'string' ? params.region : 'NL';
    return <HelplinesBody region={region} />;
  }
  if (view === 'locatie') {
    const noop = () => undefined;
    return (
      <View testID="location-preview" style={{ flex: 1 }}>
        <DashboardShell>
          <H1>{t('flow.onboard.locTitle')}</H1>
          <P>{t('flow.onboard.locBody')}</P>
          <P muted>{t('flow.onboard.locBullets')}</P>
          <Notice kind="info">{t('flow.onboard.locInfo')}</Notice>
          <LocationAccessBody
            variant="dash"
            access="blocked"
            note={null}
            busy={false}
            showAlways={false}
            showSettings
            onWhileUsing={noop}
            onAlways={noop}
            onOpenSettings={noop}
          />
        </DashboardShell>
      </View>
    );
  }
  if (view === 'dashboard' || view === 'trip') {
    const noop = () => undefined;
    const active = view === 'trip';
    return (
      <View testID={active ? 'trip-preview' : 'dashboard-preview'} style={{ flex: 1 }}>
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
          <StatusPanel sharing={active} contactCount={2} />
          {active && <ActionButtons onUnsafe={noop} onComeQuick={noop} onSafe={noop} />}
          <NavGrid
            onLiveNow={noop} onCall112={noop} onContacts={noop} onHistory={noop}
            onPremium={noop} onSettings={noop} onFakeCall={noop} onCheckIn={noop}
            onHulplijnen={noop} onSafePlaces={noop}
          />
        </DashboardShell>
      </View>
    );
  }
  return (
    <View testID="language-preview" style={{ flex: 1 }}>
      <DashboardShell>
        <Card>
          <LanguagePicker />
        </Card>
      </DashboardShell>
    </View>
  );
}

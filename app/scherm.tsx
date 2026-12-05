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
import { Card } from '../src/components/ui';
import { PinRecoveryPreview } from '../src/components/PinRecoveryView';

/** Static screens for language screenshots. Only rendered when EXPO_PUBLIC_SCREENSHOTS=1. */
export default function Scherm() {
  const params = useLocalSearchParams<{ view?: string; region?: string; variant?: string }>();
  if (!screenshotMode) return <Redirect href="/" />;
  const view = params.view ?? 'taal';
  if (view === 'pinherstel') {
    const variant = typeof params.variant === 'string' ? params.variant : 'password';
    return <PinRecoveryPreview variant={variant} />;
  }
  if (view === 'nood') {
    const region = typeof params.region === 'string' ? params.region : 'NL';
    return <HelplinesBody region={region} />;
  }
  if (view === 'dashboard' || view === 'trip') {
    const noop = () => undefined;
    const active = view === 'trip';
    return (
      <View testID={active ? 'trip-preview' : 'dashboard-preview'} style={{ flex: 1 }}>
        <DashboardShell>
          <DashboardHeader />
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

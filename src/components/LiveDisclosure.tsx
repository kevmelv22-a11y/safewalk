import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../lib/theme';
import { Button } from './ui';

/**
 * Duidelijke uitleg vóór de locatievraag van het systeem (Play "prominent disclosure"):
 * wat, met wie, wanneer, hoe lang, en hoe je het stopt. Geen toestemming = niets starten.
 */
export function LiveDisclosure({ visible, privacyMode, onAccept, onCancel }: { visible: boolean; privacyMode: boolean; onAccept: () => void; onCancel: () => void }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const points = ['ui.disc1', 'ui.disc2', 'ui.disc3', 'ui.disc4', 'ui.disc5', 'ui.disc6'] as const;
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel} presentationStyle="fullScreen">
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
        <ScrollView contentContainerStyle={{ padding: 22, gap: 14 }}>
          <Text accessibilityRole="header" style={{ color: theme.text, fontSize: 26, fontWeight: '800' }}>📍 {t('ui.discTitle')}</Text>
          {points.map((key) => (
            <View key={key} style={{ flexDirection: 'row', gap: 10 }}>
              <Text style={{ color: theme.purple, fontSize: 18, fontWeight: '800' }}>•</Text>
              <Text style={{ color: theme.text, fontSize: 16, lineHeight: 23, flex: 1 }}>{t(key)}</Text>
            </View>
          ))}
          {privacyMode && <Text style={{ color: theme.text, fontSize: 16, lineHeight: 23, backgroundColor: theme.field, padding: 12, borderRadius: 12 }}>🔒 {t('ui.discPrivacy')}</Text>}
          <Text style={{ color: theme.muted, fontSize: 14, lineHeight: 20 }}>{t('ui.discAfter')}</Text>
          <Button title={t('ui.discAccept')} variant="success" onPress={onAccept} />
          <Button title={t('common.cancel')} variant="secondary" onPress={onCancel} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

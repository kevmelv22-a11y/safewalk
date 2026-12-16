import { useState } from 'react';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, Card, H1, Notice, P, Screen } from '../src/components/ui';
import { nextPracticeStep, type PracticeAction, type PracticeStep } from '../src/lib/tripTools';

export default function TripPractice() {
  const { t } = useTranslation();
  const [step, setStep] = useState<PracticeStep>('intro');
  const move = (action: PracticeAction) => setStep((current) => nextPracticeStep(current, action));

  return (
    <Screen ambient={false}>
      <Notice>{t('tripTools.simulation')}</Notice>
      <H1>{t('tripTools.practice')}</H1>
      <P muted>{t('tripTools.practiceIntro')}</P>
      {step === 'intro' && (
        <>
          <Card>
            <P>{t('tripTools.practiceRoute')}</P>
            <P muted>{t('tripTools.practiceWhat')}</P>
          </Card>
          <Button title={t('tripTools.practiceStart')} hint={t('tripTools.simulation')} onPress={() => move('start')} />
        </>
      )}
      {step === 'walking' && (
        <Card>
          <P>{t('tripTools.practiceWalking')}</P>
          <Button title={t('tripTools.practiceHelp')} hint={t('tripTools.simulation')} variant="secondary" onPress={() => move('tryHelp')} />
          <Button title={t('tripTools.practiceArrive')} hint={t('tripTools.simulation')} variant="secondary" onPress={() => move('arrive')} />
        </Card>
      )}
      {step === 'sampleNotice' && (
        <Card>
          <P>{t('tripTools.practiceSample')}</P>
          <P muted>{t('tripTools.practiceSampleMessage')}</P>
          <Button title={t('tripTools.practiceContinue')} hint={t('tripTools.simulation')} onPress={() => move('continue')} />
        </Card>
      )}
      {step === 'arrived' && (
        <Card>
          <P>{t('tripTools.practiceDone')}</P>
          <Button title={t('tripTools.practiceReset')} hint={t('tripTools.simulation')} onPress={() => move('reset')} />
        </Card>
      )}
      <Button title={t('tripTools.practiceExit')} hint={t('tripTools.simulation')} variant="secondary"
        onPress={() => { if (router.canGoBack()) router.back(); else router.replace('/'); }} />
    </Screen>
  );
}

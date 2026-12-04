import { i18n } from '../i18n';
// Gewone Nederlandse uitleg voor technische resultaten (geen interne codes in beeld).

export function pushResultNl(reason: string, detail?: string): string {
  switch (reason) {
    case 'web': return i18n.t('ui.pushWeb');
    case 'simulator': return i18n.t('ui.pushSim');
    case 'permission_denied': return i18n.t('ui.pushDenied');
    case 'no_project_id': return i18n.t('ui.pushNoProject');
    case 'token_failed': return i18n.t('ui.pushToken');
    case 'register_failed': return 'Opslaan op de server lukte niet' + (detail && /AGE_/.test(detail) ? ' (leeftijdsgrens: meldingen pas vanaf 16 jaar).' : '. Controleer je internet en probeer opnieuw.');
    default: return i18n.t('ui.pushFail');
  }
}

export function tileResultNl(r: string): string {
  switch (r) {
    case 'added': return i18n.t('ui.tileAdded');
    case 'already_added': return i18n.t('ui.tileAlready');
    case 'declined': return i18n.t('ui.tileDeclined');
    case 'unsupported': return i18n.t('ui.tileUnsupported');
    default: return i18n.t('ui.tileFail');
  }
}

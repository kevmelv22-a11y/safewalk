/** Pure push-tik routing. Geen navigatie hier: de root-layout voert het pad uit. */
export type PushData = {
  type?: string;
  sessionId?: string;
  alertId?: string;
  homeCheckInId?: string;
  linkId?: string;
};

export type PushRoute =
  | { kind: 'path'; href: string }
  | { kind: 'none' };

const WATCH_TYPES = new Set(['trip_started', 'trip_ended', 'almost_arrived', 'not_live', 'low_battery']);
const ALERT_TYPES = new Set(['sos', 'missed_check_in', 'unsafe', 'wrong_pin', 'come_quick', 'child_arrived', 'geofence_enter', 'geofence_leave']);
const SESSION_TYPES = new Set(['check_in', 'check_in_required', 'motion_check']);

export function routeFromPushData(data: PushData | null | undefined): PushRoute {
  if (!data) return { kind: 'none' };
  if (typeof data.homeCheckInId === 'string' && data.homeCheckInId) {
    return { kind: 'path', href: `/check-in/${data.homeCheckInId}` };
  }
  if (typeof data.linkId === 'string' && data.linkId && (data.type === 'geofence_enter' || data.type === 'geofence_leave' || data.type === 'child_arrived')) {
    return { kind: 'path', href: `/ouder/${data.linkId}` };
  }
  if (data.type && ALERT_TYPES.has(data.type) && typeof data.alertId === 'string' && data.alertId) {
    return { kind: 'path', href: `/alert/${data.alertId}` };
  }
  if (data.type && SESSION_TYPES.has(data.type) && typeof data.sessionId === 'string' && data.sessionId) {
    return { kind: 'path', href: `/session/${data.sessionId}` };
  }
  if (data.type && WATCH_TYPES.has(data.type) && typeof data.sessionId === 'string' && data.sessionId) {
    return { kind: 'path', href: `/watch/${data.sessionId}` };
  }
  if ((data.type === 'geofence_enter' || data.type === 'geofence_leave' || data.type === 'child_arrived') && typeof data.alertId === 'string' && data.alertId) {
    return { kind: 'path', href: `/alert/${data.alertId}` };
  }
  return { kind: 'none' };
}

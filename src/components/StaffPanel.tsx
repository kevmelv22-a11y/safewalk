import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Choice } from './Choice';
import { Button, Card, Field, H1, Notice, P, Screen } from './ui';
import { useLocale } from '../i18n/provider';
import { useTheme } from '../lib/theme';
import {
  STAFF_DURATION_IDS, acceptedCustomEnd, durationLabelKey, grantStatusKey, logActionKey, parseStaffEndInput, planKey, planTone,
  roleKey, staffErrorKey, staffPreviewModel, staffRoleAction, visibleGrants,
  type PlanTone, type StaffPreviewGrant, type StaffPreviewLog, type StaffPreviewUser,
} from '../lib/staffPanel';

type DurationId = (typeof STAFF_DURATION_IDS)[number];
type TabId = 'people' | 'gifts' | 'log';

type Actions = {
  onGrant: (userId: string, duration: DurationId, customExpiresAt: number | undefined, note: string) => Promise<void>;
  onExtend: (grantId: string, duration: DurationId, customExpiresAt: number | undefined) => Promise<void>;
  onRevoke: (grantId: string) => Promise<void>;
  onSetStaff: (userId: string, enabled: boolean) => Promise<void>;
};

function useWhen() {
  const { t } = useTranslation();
  const { language } = useLocale();
  return (ms: number | null | undefined) => {
    if (!ms) return t('staff.dash');
    return new Date(ms).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' });
  };
}

function useDurationLabel() {
  const { t } = useTranslation();
  return (id: string) => {
    const key = durationLabelKey(id);
    return key ? t(key) : id;
  };
}

function Pill({ label, tone }: { label: string; tone: PlanTone | 'role' }) {
  const theme = useTheme();
  const border = tone === 'paid' ? theme.green : tone === 'gift' ? theme.purple : tone === 'referral' ? theme.amber : theme.border;
  return (
    <View style={{ borderRadius: 999, borderWidth: 1.5, borderColor: border, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: theme.field }}>
      <Text style={{ color: theme.text, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ color: theme.muted, fontSize: 14 }}>{label}</Text>
      <Text style={{ color: theme.text, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}

function personName(name: string, fallback: string) {
  const trimmed = name.trim();
  return trimmed || fallback;
}

function PeopleSection({
  isAdmin, users, loading, search, onSearch, onGrant, onSetStaff, initialUserId, initialConfirm, initialDuration, initialNote,
}: {
  isAdmin: boolean;
  users: StaffPreviewUser[] | undefined;
  loading: boolean;
  search: string;
  onSearch: (value: string) => void;
  initialUserId?: string;
  initialConfirm?: boolean;
  initialDuration?: DurationId;
  initialNote?: string;
} & Pick<Actions, 'onGrant' | 'onSetStaff'>) {
  const { t } = useTranslation();
  const theme = useTheme();
  const when = useWhen();
  const durationLabel = useDurationLabel();
  const [selectedId, setSelectedId] = useState<string | null>(initialUserId ?? null);
  const [duration, setDuration] = useState<DurationId>(initialDuration ?? '1m');
  const [custom, setCustom] = useState('');
  const [note, setNote] = useState(initialNote ?? '');
  const [confirming, setConfirming] = useState(!!initialConfirm);
  const [roleConfirm, setRoleConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const parsedCustom = duration === 'custom' ? parseStaffEndInput(custom) : null;
  const formatOk = duration !== 'custom' || parsedCustom !== null;
  const nameOf = (user: StaffPreviewUser) => personName(user.displayName, t('staff.unnamed'));

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try { await fn(); }
    catch (e) { setError(t(staffErrorKey(e))); }
    finally { setBusy(false); }
  };

  return (
    <View testID="staff-users" style={{ gap: 12 }}>
      <Field label={t('staff.searchLabel')} value={search} onChangeText={onSearch} placeholder={t('staff.searchPlaceholder')} autoCapitalize="none" autoCorrect={false} autoComplete="off" />
      {loading && <P muted>{t('staff.loading')}</P>}
      {!loading && users && users.length === 0 && <Notice kind="info">{t('staff.emptySearch')}</Notice>}
      {!loading && !!users?.length && <P muted>{t('staff.pickHint')}</P>}
      {users?.map((user) => {
        const open = user.userId === selectedId;
        const roleAction = staffRoleAction(isAdmin, user.role);
        return (
          <Pressable
            key={user.userId}
            accessibilityRole="button"
            accessibilityState={{ selected: open }}
            onPress={() => { setSelectedId(user.userId); setConfirming(false); setRoleConfirm(false); setError(null); setDone(null); }}
          >
            <Card style={open ? { borderColor: theme.purple, borderWidth: 2 } : undefined}>
              <P>{nameOf(user)}</P>
              <P muted>{user.email ?? t('staff.noEmail')}</P>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Pill tone={planTone(user)} label={t(planKey(user))} />
                <Pill tone="role" label={t(roleKey(user.role))} />
                {user.restricted ? <Pill tone="role" label={t('staff.restricted')} /> : null}
              </View>
              <Fact label={t('staff.created')} value={when(user.createdAt)} />
              {open && (
                <View style={{ gap: 10 }}>
                  <Fact label={t('staff.role')} value={t(roleKey(user.role))} />
                  <Fact label={t('staff.effective')} value={user.premium ? t('staff.effectivePremium') : t('staff.effectiveFree')} />
                  <Fact label={t('staff.store')} value={user.storeActive ? (user.storeExpiresAt ? t('staff.storePaidUntil', { date: when(user.storeExpiresAt) }) : t('staff.storePaid')) : t('staff.storeNone')} />
                  <Fact label={t('staff.referral')} value={user.referralUntil ? t('staff.referralUntil', { date: when(user.referralUntil) }) : t('staff.referralNone')} />
                  <Fact label={t('staff.gift')} value={user.staffActive ? (user.staffLifetime ? t('staff.unlimited') : t('staff.giftUntil', { date: when(user.staffExpiresAt) })) : t('staff.giftNone')} />
                  {user.staffNote ? <P muted>{t('staff.confirmNote', { note: user.staffNote })}</P> : null}
                  <P muted>{t('staff.planExplain')}</P>
                  <P>{t('staff.duration')}</P>
                  <Choice
                    label={t('staff.duration')}
                    value={duration}
                    onChange={(value) => { setDuration(value); setConfirming(false); }}
                    options={STAFF_DURATION_IDS.map((id) => ({ value: id, label: durationLabel(id) }))}
                  />
                  {duration === 'custom' && (
                    <View style={{ gap: 6 }}>
                      <Field label={t('staff.endDate')} value={custom} onChangeText={(value) => { setCustom(value); setConfirming(false); }} placeholder={t('staff.endDatePlaceholder')} autoCapitalize="none" autoCorrect={false} />
                      <P muted>{t('staff.endDateHint')}</P>
                    </View>
                  )}
                  <Field label={t('staff.note')} value={note} onChangeText={(value) => { setNote(value); setConfirming(false); }} placeholder={t('staff.notePlaceholder')} maxLength={300} />
                  {!confirming && (
                    <Button title={t('staff.review')} disabled={!formatOk || busy} onPress={() => {
                      if (duration === 'custom' && acceptedCustomEnd(custom, Date.now(), Date.now()) === null) {
                        setError(t('staff.errDate'));
                        return;
                      }
                      setError(null);
                      setConfirming(true);
                    }} />
                  )}
                  {confirming && (
                    <Card testID="staff-confirm">
                      <P>{t('staff.confirmGrantTitle', { name: nameOf(user) })}</P>
                      <P>{t('staff.confirmDuration', { duration: durationLabel(duration) })}</P>
                      {duration === 'custom' && parsedCustom !== null && <P>{t('staff.confirmUntil', { date: when(parsedCustom) })}</P>}
                      {!!note.trim() && <P>{t('staff.confirmNote', { note: note.trim() })}</P>}
                      {user.staffActive && <P>{t('staff.confirmReplace')}</P>}
                      <P muted>{t('staff.confirmKeepPaid')}</P>
                      <Button title={t('staff.confirmGrant')} loading={busy} onPress={() => {
                        const now = Date.now();
                        const customMs = duration === 'custom' ? acceptedCustomEnd(custom, now, now) : null;
                        if (duration === 'custom' && customMs === null) {
                          setError(t('staff.errDate'));
                          return;
                        }
                        void run(async () => {
                          await onGrant(user.userId, duration, customMs ?? undefined, note.trim());
                          setConfirming(false);
                          setNote('');
                          setDone(t('staff.granted'));
                        });
                      }} />
                      <Button title={t('common.cancel')} variant="secondary" onPress={() => setConfirming(false)} />
                    </Card>
                  )}
                  {roleAction === 'grant' && !roleConfirm && (
                    <Button title={t('staff.makeStaff')} variant="secondary" disabled={busy} onPress={() => setRoleConfirm(true)} />
                  )}
                  {roleAction === 'revoke' && !roleConfirm && (
                    <Button title={t('staff.revokeStaff')} variant="secondary" disabled={busy} onPress={() => setRoleConfirm(true)} />
                  )}
                  {roleAction && roleConfirm && (
                    <Card>
                      <P>{roleAction === 'grant' ? t('staff.confirmMakeStaff', { name: nameOf(user) }) : t('staff.confirmRevokeStaff', { name: nameOf(user) })}</P>
                      <Button title={t('staff.confirmRole')} variant={roleAction === 'revoke' ? 'danger' : 'primary'} loading={busy} onPress={() => {
                        void run(async () => {
                          await onSetStaff(user.userId, roleAction === 'grant');
                          setRoleConfirm(false);
                          setDone(t(roleAction === 'grant' ? 'staff.staffOn' : 'staff.staffOff'));
                        });
                      }} />
                      <Button title={t('common.cancel')} variant="secondary" onPress={() => setRoleConfirm(false)} />
                    </Card>
                  )}
                  {user.role === 'admin' && <P muted>{t('staff.adminNote')}</P>}
                </View>
              )}
            </Card>
          </Pressable>
        );
      })}
      {error && <Notice kind="danger">{error}</Notice>}
      {done && <Notice kind="ok">{done}</Notice>}
    </View>
  );
}

function GiftsSection({
  grants, loading, onExtend, onRevoke,
}: { grants: StaffPreviewGrant[] | undefined; loading: boolean } & Pick<Actions, 'onExtend' | 'onRevoke'>) {
  const { t } = useTranslation();
  const when = useWhen();
  const durationLabel = useDurationLabel();
  const [onlyActive, setOnlyActive] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<'extend' | 'revoke' | null>(null);
  const [duration, setDuration] = useState<DurationId>('1m');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const rows = visibleGrants(grants ?? [], onlyActive);
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await fn();
      setOpenId(null);
      setMode(null);
      setDone(ok);
    } catch (e) { setError(t(staffErrorKey(e))); }
    finally { setBusy(false); }
  };

  return (
    <View testID="staff-gifts" style={{ gap: 12 }}>
      <Choice
        label={t('staff.tabGifts')}
        value={onlyActive ? 'active' : 'recent'}
        onChange={(value) => setOnlyActive(value === 'active')}
        options={[{ value: 'active', label: t('staff.filterActive') }, { value: 'recent', label: t('staff.filterRecent') }]}
      />
      {loading && <P muted>{t('staff.loading')}</P>}
      {!loading && rows.length === 0 && <Notice kind="info">{onlyActive ? t('staff.emptyActive') : t('staff.emptyGifts')}</Notice>}
      {rows.map((gift) => {
        const parsedCustom = duration === 'custom' ? parseStaffEndInput(custom) : null;
        const formatOk = duration !== 'custom' || parsedCustom !== null;
        const end = gift.lifetime ? t('staff.unlimited') : when(gift.expiresAt);
        return (
          <Card key={gift.id}>
            <P>{personName(gift.displayName, t('staff.unnamed'))}</P>
            <P muted>{gift.email ?? t('staff.noEmail')}</P>
            <Fact label={t('staff.planField')} value={t('staff.effectivePremium')} />
            <Fact label={t('staff.endDate')} value={end} />
            <Fact label={t('staff.statusActive')} value={t(grantStatusKey(gift))} />
            <P muted>{t('staff.givenBy', { name: personName(gift.grantedByName, t('staff.unnamed')) })}</P>
            <P muted>{when(gift.grantedAt)}</P>
            {gift.note ? <P muted>{t('staff.confirmNote', { note: gift.note })}</P> : null}
            {gift.active && (
              <View style={{ gap: 8 }}>
                {!gift.lifetime && <Button title={t('staff.extend')} variant="secondary" onPress={() => { setOpenId(gift.id); setMode('extend'); setError(null); }} />}
                <Button title={t('staff.revoke')} variant="danger" onPress={() => { setOpenId(gift.id); setMode('revoke'); setError(null); }} />
              </View>
            )}
            {openId === gift.id && mode === 'extend' && (
              <View style={{ gap: 8 }}>
                <Choice
                  label={t('staff.duration')}
                  value={duration}
                  onChange={setDuration}
                  options={STAFF_DURATION_IDS.map((id) => ({ value: id, label: durationLabel(id) }))}
                />
                {duration === 'custom' && (
                  <View style={{ gap: 6 }}>
                    <Field label={t('staff.endDate')} value={custom} onChangeText={setCustom} placeholder={t('staff.endDatePlaceholder')} autoCapitalize="none" autoCorrect={false} />
                    <P muted>{t('staff.endDateHintExtend')}</P>
                  </View>
                )}
                <Button title={t('staff.confirmExtend')} disabled={!formatOk} loading={busy} onPress={() => {
                  const now = Date.now();
                  const earliest = Math.max(now, gift.expiresAt ?? now);
                  const customMs = duration === 'custom' ? acceptedCustomEnd(custom, now, earliest) : null;
                  if (duration === 'custom' && customMs === null) {
                    setError(t('staff.errDate'));
                    return;
                  }
                  void run(() => onExtend(gift.id, duration, customMs ?? undefined), t('staff.extended'));
                }} />
                <Button title={t('common.cancel')} variant="secondary" onPress={() => setOpenId(null)} />
              </View>
            )}
            {openId === gift.id && mode === 'revoke' && (
              <View style={{ gap: 8 }}>
                <P>{t('staff.revokeWarn')}</P>
                <Button title={t('staff.confirmRevoke')} variant="danger" loading={busy} onPress={() => { void run(() => onRevoke(gift.id), t('staff.revokedDone')); }} />
                <Button title={t('common.cancel')} variant="secondary" onPress={() => setOpenId(null)} />
              </View>
            )}
          </Card>
        );
      })}
      {error && <Notice kind="danger">{error}</Notice>}
      {done && <Notice kind="ok">{done}</Notice>}
    </View>
  );
}

function LogSection({ rows, loading }: { rows: StaffPreviewLog[] | undefined; loading: boolean }) {
  const { t } = useTranslation();
  const when = useWhen();
  const durationLabel = useDurationLabel();
  if (loading) return <P muted>{t('staff.loading')}</P>;
  if (!rows?.length) return <Notice kind="info">{t('staff.emptyLog')}</Notice>;
  return (
    <View testID="staff-log" style={{ gap: 12 }}>
      {rows.map((row) => {
        const end = row.lifetime ? t('staff.unlimited') : when(row.expiresAt);
        const action = t(logActionKey(row));
        const duration = durationLabel(row.duration);
        const summary = duration === action
          ? t('staff.logShort', { action, end })
          : t('staff.logWhen', { action, duration, end });
        return (
          <Card key={row.id}>
            <P>{when(row.at)}</P>
            <P>{summary}</P>
            <P muted>{t('staff.actorLine', { name: personName(row.actorName, t('staff.unnamed')) })}</P>
            <P muted>{t('staff.targetLine', { name: personName(row.targetName, t('staff.unnamed')) })}</P>
            {row.note ? <P muted>{t('staff.confirmNote', { note: row.note })}</P> : null}
          </Card>
        );
      })}
    </View>
  );
}

export function StaffDenied() {
  const { t } = useTranslation();
  return (
    <Screen>
      <View testID="staff-denied" style={{ gap: 12 }}>
        <H1>{t('staff.deniedTitle')}</H1>
        <Notice kind="warn">{t('staff.deniedBody')}</Notice>
      </View>
    </Screen>
  );
}

export function StaffSettingsEntry({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <Card testID="staff-settings-entry">
      <P>{t('staff.entryTitle')}</P>
      <P muted>{t('staff.entryHint')}</P>
      <Button title={t('staff.open')} variant="secondary" onPress={onOpen} />
    </Card>
  );
}

export function StaffPanelBody({
  isAdmin, users, grants, log, search, onSearch, onGrant, onExtend, onRevoke, onSetStaff,
  initialTab = 'people', initialUserId, initialConfirm, initialDuration, initialNote, showPreviewNote,
}: {
  isAdmin: boolean;
  users: StaffPreviewUser[] | undefined;
  grants: StaffPreviewGrant[] | undefined;
  log: StaffPreviewLog[] | undefined;
  search: string;
  onSearch: (value: string) => void;
  initialTab?: TabId;
  initialUserId?: string;
  initialConfirm?: boolean;
  initialDuration?: DurationId;
  initialNote?: string;
  showPreviewNote?: boolean;
} & Actions) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<TabId>(initialTab);
  return (
    <Screen>
      <View testID="staff-panel" style={{ gap: 14 }}>
        <H1>{t('staff.title')}</H1>
        <P muted>{t('staff.intro')}</P>
        {showPreviewNote ? <Notice kind="info">{t('staff.previewNote')}</Notice> : null}
        <Choice
          label={t('staff.tabsLabel')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'people', label: t('staff.tabPeople') },
            { value: 'gifts', label: t('staff.tabGifts') },
            { value: 'log', label: t('staff.tabLog') },
          ]}
        />
        {tab === 'people' && (
          <PeopleSection
            isAdmin={isAdmin}
            users={users}
            loading={users === undefined}
            search={search}
            onSearch={onSearch}
            onGrant={onGrant}
            onSetStaff={onSetStaff}
            initialUserId={initialUserId}
            initialConfirm={initialConfirm}
            initialDuration={initialDuration}
            initialNote={initialNote}
          />
        )}
        {tab === 'gifts' && <GiftsSection grants={grants} loading={grants === undefined} onExtend={onExtend} onRevoke={onRevoke} />}
        {tab === 'log' && <LogSection rows={log} loading={log === undefined} />}
      </View>
    </Screen>
  );
}

export function StaffPanelPreview({ shot }: { shot: 'users' | 'confirm' | 'gifts' | 'log' }) {
  const [model] = useState(() => staffPreviewModel(Date.now()));
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const users = model.users.filter((user) => !q || user.displayName.toLowerCase().includes(q) || (user.email ?? '').toLowerCase().includes(q));
  const tab: TabId = shot === 'gifts' ? 'gifts' : shot === 'log' ? 'log' : 'people';
  return (
    <StaffPanelBody
      isAdmin
      users={users}
      grants={model.grants}
      log={model.log}
      search={search}
      onSearch={setSearch}
      showPreviewNote
      initialTab={tab}
      initialUserId={shot === 'confirm' ? 'preview-noor' : shot === 'users' ? 'preview-lina' : undefined}
      initialConfirm={shot === 'confirm'}
      initialDuration="1m"
      initialNote={shot === 'confirm' ? model.grants[0]?.note ?? '' : ''}
      onGrant={async () => undefined}
      onExtend={async () => undefined}
      onRevoke={async () => undefined}
      onSetStaff={async () => undefined}
    />
  );
}

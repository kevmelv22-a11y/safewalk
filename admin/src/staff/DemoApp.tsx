import { useMemo, useState } from 'react';
import { GiftsTab, LogTab, UsersTab } from './StaffViews';
import type { DurationKey, GrantRow, LogRow, StaffUserRow } from './model';

const DAY = 24 * 60 * 60 * 1000;

function endFor(duration: DurationKey, custom?: number, from = Date.now()) {
  if (duration === 'lifetime') return { lifetime: true, expiresAt: null as number | null };
  if (duration === 'custom') return { lifetime: false, expiresAt: custom ?? from };
  const extra = duration === '7d' ? 7 : duration === '1m' ? 30 : duration === '3m' ? 90 : 365;
  return { lifetime: false, expiresAt: from + extra * DAY };
}

function LoginPreview() {
  return (
    <form className="login">
      <h2>SafeWalk Staffpanel</h2>
      <input placeholder="E-mail" type="email" autoComplete="username" />
      <input placeholder="Wachtwoord" type="password" autoComplete="current-password" />
      <button className="primary" type="button">Inloggen</button>
      <p className="muted">Alleen voor staff en beheerders. Toegang wordt op de server gecontroleerd.</p>
    </form>
  );
}

/** Alleen `vite` in ontwikkeling (`?demo=1`). Geen echte accounts en geen mutaties. */
export function DemoApp() {
  const screen = new URLSearchParams(window.location.search).get('screen');
  if (screen === 'login') return <LoginPreview />;
  return <DemoPanel />;
}

function DemoPanel() {
  const now = useMemo(() => Date.now(), []);
  const [tab, setTab] = useState<'people' | 'gifts' | 'log'>('people');
  const [search, setSearch] = useState('');
  const [users, setUsers] = useState<StaffUserRow[]>([
    { userId: 'u-noor', displayName: 'Noor Bakker', email: 'noor@example.com', role: 'user', createdAt: now - 40 * DAY, restricted: false, premium: false, storeActive: false, storeExpiresAt: null, referralUntil: null, staffActive: false, staffLifetime: false, staffExpiresAt: null, staffNote: null },
    { userId: 'u-sem', displayName: 'Sem de Vries', email: 'sem@example.com', role: 'user', createdAt: now - 12 * DAY, restricted: false, premium: true, storeActive: true, storeExpiresAt: now + 18 * DAY, referralUntil: null, staffActive: false, staffLifetime: false, staffExpiresAt: null, staffNote: null },
    { userId: 'u-lina', displayName: 'Lina Costa', email: 'lina@example.com', role: 'staff', createdAt: now - 120 * DAY, restricted: false, premium: true, storeActive: false, storeExpiresAt: null, referralUntil: null, staffActive: true, staffLifetime: false, staffExpiresAt: now + 12 * DAY, staffNote: 'Tester' },
  ]);
  const [grants, setGrants] = useState<GrantRow[]>([
    { id: 'g-lina', userId: 'u-lina', displayName: 'Lina Costa', email: 'lina@example.com', lifetime: false, expiresAt: now + 12 * DAY, grantedAt: now - 2 * DAY, grantedByName: 'Kevin', note: 'Tester', active: true, revokedAt: null },
  ]);
  const [log, setLog] = useState<LogRow[]>([
    { id: 'l1', at: now - 2 * DAY, action: 'grant', actorName: 'Kevin', targetName: 'Lina Costa', lifetime: false, expiresAt: now + 12 * DAY, duration: '1m', note: 'Tester', reason: null },
  ]);

  const shown = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return u.displayName.toLowerCase().includes(q) || (u.email ?? '').toLowerCase().includes(q);
  });

  return (<>
    <header>
      <div className="brand"><h1>SafeWalk Staffpanel</h1><span className="pill paid">Beheerder</span></div>
      <nav>
        <button type="button" className={tab === 'people' ? 'active' : ''} onClick={() => setTab('people')}>Gebruikers</button>
        <button type="button" className={tab === 'gifts' ? 'active' : ''} onClick={() => setTab('gifts')}>Weggegeven</button>
        <button type="button" className={tab === 'log' ? 'active' : ''} onClick={() => setTab('log')}>Logboek</button>
      </nav>
      <button type="button" style={{ marginLeft: 'auto' }}>Uitloggen</button>
    </header>
    <main>
      <div className="notice">Staff en beheerders zien geen locaties, reizen, veiligheidscodes of dwangcodes. Dit is een lokaal voorbeeld, zonder echte accounts.</div>
      {tab === 'people' && (
        <UsersTab users={shown} search={search} onSearch={setSearch} loading={false} isAdmin onGrant={async (userId, duration, customExpiresAt, note) => {
          const user = users.find((u) => u.userId === userId);
          if (!user) return;
          const end = endFor(duration, customExpiresAt);
          const id = `g-${Date.now()}`;
          setGrants((rows) => [{ id, userId, displayName: user.displayName, email: user.email, ...end, grantedAt: Date.now(), grantedByName: 'Kevin', note: note || null, active: true, revokedAt: null }, ...rows.map((row) => row.userId === userId && row.active ? { ...row, active: false, revokedAt: Date.now() } : row)]);
          setUsers((rows) => rows.map((row) => row.userId === userId ? { ...row, premium: true, staffActive: true, staffLifetime: end.lifetime, staffExpiresAt: end.expiresAt, staffNote: note || null } : row));
          setLog((rows) => [{ id: `l-${Date.now()}`, at: Date.now(), action: 'grant', actorName: 'Kevin', targetName: user.displayName, lifetime: end.lifetime, expiresAt: end.expiresAt, duration, note: note || null, reason: null }, ...rows]);
        }} onSetStaff={async (userId, enabled) => {
          setUsers((rows) => rows.map((row) => row.userId === userId ? { ...row, role: enabled ? 'staff' : 'user' } : row));
        }} />
      )}
      {tab === 'gifts' && (
        <GiftsTab grants={grants} loading={false} onExtend={async (grantId, duration, customExpiresAt) => {
          const current = grants.find((g) => g.id === grantId);
          if (!current) return;
          const end = endFor(duration, customExpiresAt, current.expiresAt ?? Date.now());
          setGrants((rows) => rows.map((row) => row.id === grantId ? { ...row, ...end } : row));
          setUsers((rows) => rows.map((row) => row.userId === current.userId ? { ...row, staffLifetime: end.lifetime, staffExpiresAt: end.expiresAt, staffActive: true, premium: true } : row));
          setLog((rows) => [{ id: `l-${Date.now()}`, at: Date.now(), action: 'extend', actorName: 'Kevin', targetName: current.displayName, lifetime: end.lifetime, expiresAt: end.expiresAt, duration, note: current.note, reason: null }, ...rows]);
        }} onRevoke={async (grantId) => {
          const current = grants.find((g) => g.id === grantId);
          if (!current) return;
          setGrants((rows) => rows.map((row) => row.id === grantId ? { ...row, active: false, revokedAt: Date.now() } : row));
          setUsers((rows) => rows.map((row) => row.userId === current.userId ? { ...row, staffActive: false, staffLifetime: false, staffExpiresAt: null, premium: row.storeActive || !!row.referralUntil } : row));
          setLog((rows) => [{ id: `l-${Date.now()}`, at: Date.now(), action: 'revoke', actorName: 'Kevin', targetName: current.displayName, lifetime: current.lifetime, expiresAt: current.expiresAt, duration: 'revoke', note: current.note, reason: 'manual' }, ...rows]);
        }} />
      )}
      {tab === 'log' && <LogTab rows={log} loading={false} />}
    </main>
  </>);
}

import { useState } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { api } from '../../convex/_generated/api';
import type { Id } from '../../convex/_generated/dataModel';
import { GiftsTab, LogTab, UsersTab } from './staff/StaffViews';
import type { DurationKey, GrantRow, LogRow, StaffUserRow } from './staff/model';

const fmt = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleString('nl-NL') : '—');
type Tab = 'people' | 'gifts' | 'log' | 'stats' | 'users' | 'reports' | 'subs' | 'errors' | 'audit';

function Login() {
  const { signIn } = useAuthActions();
  const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState<string | null>(null);
  return (
    <form className="login" onSubmit={async (e) => { e.preventDefault(); setErr(null); try { await signIn('password', { flow: 'signIn', email, password: pw }); } catch { setErr('Inloggen mislukt'); } }}>
      <h2>SafeWalk Staffpanel</h2>
      <input placeholder="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" />
      <input placeholder="Wachtwoord" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" />
      <button className="primary" type="submit">Inloggen</button>
      {err && <p style={{ color: 'var(--red)' }}>{err}</p>}
      <p className="muted">Alleen voor staff en beheerders. Toegang wordt op de server gecontroleerd.</p>
    </form>
  );
}

function Stats() {
  const s = useQuery(api.admin.stats);
  if (!s) return <p className="muted">Laden…</p>;
  const items: [string, string | number][] = [['Gebruikers', s.users], ['Premium', s.premium], ['Beperkt', s.restricted], ['Actieve reizen', s.activeSessions],
    ['Reizen 24u', s.sessions24h], ['SOS 24u', s.sos24h], ['Gemiste check-ins 24u', s.missedCheckIns24h], ['Open meldingen', s.openReports]];
  return (<>
    <div className="grid">{items.map(([k, v]) => <div className="card" key={k}><span className="muted">{k}</span><b>{v}</b></div>)}</div>
    <h3>Pushstatus (24u)</h3>
    <div className="grid">{Object.entries(s.push24h).map(([k, v]) => <div className="card" key={k}><span className="muted">{k}</span><b>{v}</b></div>)}</div>
    <p className="muted">Geanonimiseerd: alleen tellingen; aantallen 1–4 worden getoond als “&lt;5”.</p>
  </>);
}

function Users() {
  const [q, setQ] = useState('');
  const users = useQuery(api.admin.users, { search: q || undefined });
  const setRestricted = useMutation(api.admin.setRestricted);
  return (<>
    <input placeholder="Zoek op naam of e-mail" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12, width: 320 }} />
    <table><thead><tr><th>Naam</th><th>E-mail</th><th>Abonnement</th><th>Aangemaakt</th><th>Status</th><th /></tr></thead><tbody>
      {users?.map((u) => (
        <tr key={u.userId}><td>{u.displayName || '—'}</td><td>{u.email}</td><td>{u.premium ? 'Premium' : 'Gratis'}</td><td>{fmt(u.createdAt)}</td>
          <td>{u.restricted ? '⛔ Beperkt' : 'Actief'}</td>
          <td><button className={u.restricted ? '' : 'danger'} onClick={() => {
            const reason = u.restricted ? undefined : prompt('Reden van beperking?') ?? undefined;
            if (!u.restricted && reason === undefined) return;
            setRestricted({ userId: u.userId as Id<'users'>, restricted: !u.restricted, reason });
          }}>{u.restricted ? 'Beperking opheffen' : 'Beperken'}</button></td></tr>
      ))}
    </tbody></table>
  </>);
}

function Reports() {
  const reports = useQuery(api.admin.reports); const setStatus = useMutation(api.admin.setReportStatus);
  const reason: Record<string, string> = { stalking: 'Stalking / volgen', harassment: 'Intimidatie', spam: 'Spam', other: 'Overig' };
  return (
    <table><thead><tr><th>Datum</th><th>Melder</th><th>Gemeld</th><th>Reden</th><th>Toelichting</th><th>Status</th></tr></thead><tbody>
      {reports?.map((r) => (
        <tr key={r._id}><td>{fmt(r._creationTime)}</td><td>{r.reporterName}</td><td>{r.reportedName}</td><td>{reason[r.reason]}</td><td>{r.details ?? '—'}</td>
          <td><select value={r.status} onChange={(e) => setStatus({ reportId: r._id, status: e.target.value as 'open' | 'reviewing' | 'closed' })}>
            <option value="open">Open</option><option value="reviewing">In behandeling</option><option value="closed">Gesloten</option></select></td></tr>
      ))}
    </tbody></table>
  );
}

function Subs() {
  const subs = useQuery(api.admin.subscriptions);
  return <table><thead><tr><th>Gebruiker</th><th>Bron</th><th>Verloopt</th></tr></thead><tbody>
    {subs?.map((s) => <tr key={s.userId}><td>{s.displayName}</td><td>{s.provider ?? '—'}</td><td>{fmt(s.expiresAt)}</td></tr>)}</tbody></table>;
}
function Errors() {
  const errs = useQuery(api.admin.errors);
  return <table><thead><tr><th>Tijd</th><th>Bron</th><th>Melding</th></tr></thead><tbody>
    {errs?.map((e) => <tr key={e.id}><td>{fmt(e.at)}</td><td>{e.source}</td><td>{e.message}</td></tr>)}</tbody></table>;
}
function Audit() {
  const rows = useQuery(api.admin.auditLog);
  return <table><thead><tr><th>Tijd</th><th>Actie</th><th>Actor</th></tr></thead><tbody>
    {rows?.map((a) => <tr key={a.id}><td>{fmt(a.at)}</td><td>{a.action}</td><td className="muted">{a.actor ?? 'systeem'}</td></tr>)}</tbody></table>;
}

function asUser(row: {
  userId: Id<'users'>; displayName: string; email: string | null; role: StaffUserRow['role']; createdAt: number; restricted: boolean;
  premium: boolean; storeActive: boolean; storeExpiresAt: number | null; referralUntil: number | null;
  staffActive: boolean; staffLifetime: boolean; staffExpiresAt: number | null; staffNote: string | null;
}): StaffUserRow {
  return { ...row, userId: row.userId };
}

function StaffWorkspace({ isAdmin }: { isAdmin: boolean }) {
  const [tab, setTab] = useState<Tab>('people');
  const [search, setSearch] = useState('');
  const users = useQuery(api.staff.users, { search: search || undefined });
  const grants = useQuery(api.staff.grants, {});
  const log = useQuery(api.staff.log, {});
  const grant = useMutation(api.staff.grant);
  const extend = useMutation(api.staff.extend);
  const revoke = useMutation(api.staff.revoke);
  const setStaff = useMutation(api.admin.setStaff);
  const staffTabs: [Tab, string][] = [['people', 'Gebruikers'], ['gifts', 'Weggegeven'], ['log', 'Logboek']];
  const adminTabs: [Tab, string][] = [['stats', 'Statistieken'], ['users', 'Beperken'], ['reports', 'Misbruikmeldingen'], ['subs', 'Winkelabonnementen'], ['errors', 'Foutmeldingen'], ['audit', 'Auditlog']];
  const give = (userId: string, duration: DurationKey, customExpiresAt: number | undefined, note: string) =>
    grant({ userId: userId as Id<'users'>, tier: 'premium', duration, customExpiresAt, note: note || undefined }).then(() => undefined);
  const mappedGrants: GrantRow[] | undefined = grants?.map((g) => ({
    id: g.id, userId: g.userId, displayName: g.displayName, email: g.email, lifetime: g.lifetime, expiresAt: g.expiresAt,
    grantedAt: g.grantedAt, grantedByName: g.grantedByName, note: g.note, active: g.active, revokedAt: g.revokedAt,
  }));
  const mappedLog: LogRow[] | undefined = log?.map((row) => ({
    id: row.id, at: row.at, action: row.action, actorName: row.actorName, targetName: row.targetName,
    lifetime: row.lifetime, expiresAt: row.expiresAt, duration: row.duration, note: row.note, reason: row.reason,
  }));
  return (<>
    <header>
      <div className="brand"><h1>SafeWalk Staffpanel</h1><span className={`pill ${isAdmin ? 'paid' : 'gift'}`}>{isAdmin ? 'Beheerder' : 'Staff'}</span></div>
      <nav>
        {staffTabs.map(([k, l]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>)}
        {isAdmin && adminTabs.map(([k, l]) => <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      <SignOut />
    </header>
    <main>
      <div className="notice">Staff en beheerders zien geen locaties, reizen, veiligheidscodes of dwangcodes.</div>
      {tab === 'people' && <UsersTab users={users?.map(asUser)} search={search} onSearch={setSearch} loading={users === undefined} isAdmin={isAdmin} onGrant={give} onSetStaff={(userId, enabled) => setStaff({ userId: userId as Id<'users'>, enabled }).then(() => undefined)} />}
      {tab === 'gifts' && <GiftsTab grants={mappedGrants} loading={grants === undefined} onExtend={(grantId, duration, customExpiresAt) => extend({ grantId: grantId as Id<'staffGrants'>, duration, customExpiresAt }).then(() => undefined)} onRevoke={(grantId) => revoke({ grantId: grantId as Id<'staffGrants'> }).then(() => undefined)} />}
      {tab === 'log' && <LogTab rows={mappedLog} loading={log === undefined} />}
      {tab === 'stats' && <Stats />}{tab === 'users' && <Users />}{tab === 'reports' && <Reports />}
      {tab === 'subs' && <Subs />}{tab === 'errors' && <Errors />}{tab === 'audit' && <Audit />}
    </main>
  </>);
}

function SignOut() {
  const { signOut } = useAuthActions();
  return <button style={{ marginLeft: 'auto' }} onClick={() => signOut()}>Uitloggen</button>;
}

export function App() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { signOut } = useAuthActions();
  const who = useQuery(api.staff.whoami, isAuthenticated ? {} : 'skip');
  if (isLoading || (isAuthenticated && who === undefined)) return <p style={{ padding: 24 }}>Laden…</p>;
  if (!isAuthenticated) return <Login />;
  if (!who?.staff) return <main><h2>Geen toegang</h2><p className="muted">Dit account is geen staff en geen beheerder.</p><button onClick={() => signOut()}>Uitloggen</button></main>;
  return <StaffWorkspace isAdmin={who.admin} />;
}

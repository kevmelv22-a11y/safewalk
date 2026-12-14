import { useState } from 'react';
import {
  DURATIONS, actionLabel, durationLabel, endLabel, fmt, planClass, planLabel, roleLabel, staffError,
  type DurationKey, type GrantRow, type LogRow, type StaffUserRow,
} from './model';

function Pill({ className, children }: { className: string; children: string }) {
  return <span className={`pill ${className}`}>{children}</span>;
}

export function UsersTab({
  users, search, onSearch, loading, isAdmin, onGrant, onSetStaff,
}: {
  users: StaffUserRow[] | undefined;
  search: string;
  onSearch: (value: string) => void;
  loading: boolean;
  isAdmin: boolean;
  onGrant: (userId: string, duration: DurationKey, customExpiresAt: number | undefined, note: string) => Promise<void>;
  onSetStaff: (userId: string, enabled: boolean) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [duration, setDuration] = useState<DurationKey>('1m');
  const [custom, setCustom] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const selected = users?.find((u) => u.userId === selectedId) ?? null;
  const customMs = custom ? new Date(custom).getTime() : NaN;
  const customOk = duration !== 'custom' || (Number.isFinite(customMs) && customMs > Date.now());

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(null); setDone(null);
    try { await fn(); }
    catch (e) { setError(staffError(e)); }
    finally { setBusy(false); }
  };

  return (
    <div className="split">
      <section>
        <label className="field">
          <span>Zoek op naam of e-mail</span>
          <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="bijv. noor@example.com" autoComplete="off" />
        </label>
        {loading && <p className="muted">Laden…</p>}
        {!loading && users && users.length === 0 && <p className="callout">Geen gebruikers gevonden. Probeer een andere naam of een ander e-mailadres.</p>}
        {users && users.length > 0 && (
          <div className="table-wrap">
            <table className="pick">
              <thead><tr><th>Naam</th><th>E-mail</th><th>Abonnement</th><th>Rol</th><th>Aangemaakt</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId} className={u.userId === selectedId ? 'selected' : ''} onClick={() => { setSelectedId(u.userId); setConfirming(false); setError(null); setDone(null); }}>
                    <td>{u.displayName || '—'}</td>
                    <td>{u.email ?? '—'}</td>
                    <td><Pill className={planClass(u)}>{planLabel(u)}</Pill></td>
                    <td>{roleLabel(u.role)}{u.restricted ? ' · beperkt' : ''}</td>
                    <td className="num">{fmt(u.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <aside className="panel">
        {!selected && <p className="muted">Kies een gebruiker om het abonnement te zien of Premium weg te geven.</p>}
        {selected && (
          <>
            <h2>{selected.displayName || 'Gebruiker'}</h2>
            <p className="muted">{selected.email ?? 'Geen e-mail'}</p>
            <dl className="facts">
              <div><dt>Rol</dt><dd>{roleLabel(selected.role)}</dd></div>
              <div><dt>Account</dt><dd className="num">{fmt(selected.createdAt)}</dd></div>
              <div><dt>Effectief</dt><dd>{selected.premium ? 'Premium' : 'Gratis'}</dd></div>
              <div><dt>Winkel</dt><dd>{selected.storeActive ? `Betaald${selected.storeExpiresAt ? ` tot ${fmt(selected.storeExpiresAt)}` : ''}` : 'Geen betaald abonnement'}</dd></div>
              <div><dt>Uitnodiging</dt><dd>{selected.referralUntil ? `Tot ${fmt(selected.referralUntil)}` : 'Geen'}</dd></div>
              <div><dt>Staff-gift</dt><dd>{selected.staffActive ? endLabel(selected.staffLifetime, selected.staffExpiresAt) : 'Geen'}{selected.staffNote ? ` · ${selected.staffNote}` : ''}</dd></div>
            </dl>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); if (customOk) setConfirming(true); }}>
              <label className="field">
                <span>Plan</span>
                <select value="premium" disabled>
                  <option value="premium">Premium</option>
                </select>
              </label>
              <p className="muted">SafeWalk heeft één betaald plan: Premium. Dit cadeau geeft dezelfde toegang als een abonnement in de App Store of Google Play.</p>
              <label className="field">
                <span>Duur</span>
                <select value={duration} onChange={(e) => { setDuration(e.target.value as DurationKey); setConfirming(false); }}>
                  {DURATIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
              </label>
              {duration === 'custom' && (
                <label className="field">
                  <span>Einddatum</span>
                  <input type="datetime-local" value={custom} onChange={(e) => { setCustom(e.target.value); setConfirming(false); }} required />
                </label>
              )}
              <label className="field">
                <span>Notitie (optioneel)</span>
                <input value={note} maxLength={300} onChange={(e) => { setNote(e.target.value); setConfirming(false); }} placeholder="Tester, cadeau, compensatie" />
              </label>
              {!confirming && <button className="primary" type="submit" disabled={!customOk || busy}>Controleren</button>}
              {confirming && (
                <div className="callout">
                  <p><b>Premium weggeven aan {selected.displayName || 'deze gebruiker'}?</b></p>
                  <p>Duur: {durationLabel(duration)}{duration === 'custom' && Number.isFinite(customMs) ? ` · tot ${fmt(customMs)}` : ''}.</p>
                  {note.trim() && <p>Notitie: {note.trim()}</p>}
                  {selected.staffActive && <p>Het lopende cadeau wordt vervangen.</p>}
                  <p className="muted">Een betaald abonnement blijft daarnaast bestaan. Het cadeau gaat meteen in.</p>
                  <div className="row-actions">
                    <button className="primary" type="button" disabled={busy} onClick={() => run(async () => {
                      await onGrant(selected.userId, duration, duration === 'custom' ? customMs : undefined, note.trim());
                      setConfirming(false); setNote(''); setDone('Premium is weggegeven.');
                    })}>{busy ? 'Bezig…' : 'Bevestig en geef weg'}</button>
                    <button type="button" onClick={() => setConfirming(false)}>Annuleren</button>
                  </div>
                </div>
              )}
            </form>
            {isAdmin && selected.role !== 'admin' && (
              <button type="button" disabled={busy} onClick={() => run(() => onSetStaff(selected.userId, selected.role !== 'staff'))}>
                {selected.role === 'staff' ? 'Staff-rol intrekken' : 'Maak staff'}
              </button>
            )}
            {selected.role === 'admin' && <p className="muted">Beheerder. Die rol wijst de CLI aan via admin:grantAdmin. Een beheerder is al staff.</p>}
            {error && <p className="error" role="alert">{error}</p>}
            {done && <p className="ok" role="status">{done}</p>}
          </>
        )}
      </aside>
    </div>
  );
}

export function GiftsTab({
  grants, loading, onExtend, onRevoke,
}: {
  grants: GrantRow[] | undefined;
  loading: boolean;
  onExtend: (grantId: string, duration: DurationKey, customExpiresAt: number | undefined) => Promise<void>;
  onRevoke: (grantId: string) => Promise<void>;
}) {
  const [onlyActive, setOnlyActive] = useState(true);
  const [openId, setOpenId] = useState<string | null>(null);
  const [mode, setMode] = useState<'extend' | 'revoke' | null>(null);
  const [duration, setDuration] = useState<DurationKey>('1m');
  const [custom, setCustom] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const rows = (grants ?? []).filter((g) => !onlyActive || g.active);
  const customMs = custom ? new Date(custom).getTime() : NaN;

  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true); setError(null); setDone(null);
    try { await fn(); setOpenId(null); setMode(null); setDone(ok); }
    catch (e) { setError(staffError(e)); }
    finally { setBusy(false); }
  };

  return (
    <section className="stack">
      <div className="row-actions">
        <button className={onlyActive ? 'active' : ''} type="button" onClick={() => setOnlyActive(true)}>Actief</button>
        <button className={!onlyActive ? 'active' : ''} type="button" onClick={() => setOnlyActive(false)}>Actief en recent</button>
      </div>
      {loading && <p className="muted">Laden…</p>}
      {!loading && rows.length === 0 && <p className="callout">{onlyActive ? 'Er is nu geen actief cadeau.' : 'Er zijn nog geen cadeaus.'}</p>}
      {rows.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Gebruiker</th><th>Plan</th><th>Einde</th><th>Gegeven door</th><th>Notitie</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((g) => (
                <tr key={g.id}>
                  <td>{g.displayName || '—'}<br /><span className="muted">{g.email ?? ''}</span></td>
                  <td>Premium</td>
                  <td className="num">{endLabel(g.lifetime, g.expiresAt)}</td>
                  <td>{g.grantedByName || '—'}<br /><span className="muted num">{fmt(g.grantedAt)}</span></td>
                  <td>{g.note ?? '—'}</td>
                  <td>{g.active ? 'Actief' : g.revokedAt ? 'Ingetrokken' : 'Verlopen'}</td>
                  <td>
                    {g.active && (
                      <div className="row-actions">
                        {!g.lifetime && <button type="button" onClick={() => { setOpenId(g.id); setMode('extend'); setError(null); }}>Verlengen</button>}
                        <button className="danger" type="button" onClick={() => { setOpenId(g.id); setMode('revoke'); setError(null); }}>Intrekken</button>
                      </div>
                    )}
                    {openId === g.id && mode === 'extend' && (
                      <form className="stack tight" onSubmit={(e) => {
                        e.preventDefault();
                        if (duration === 'custom' && !(customMs > Date.now())) return;
                        void run(() => onExtend(g.id, duration, duration === 'custom' ? customMs : undefined), 'Cadeau verlengd.');
                      }}>
                        <select value={duration} onChange={(e) => setDuration(e.target.value as DurationKey)}>
                          {DURATIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                        </select>
                        {duration === 'custom' && <input type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} required />}
                        <div className="row-actions">
                          <button className="primary" type="submit" disabled={busy}>Bevestig verlenging</button>
                          <button type="button" onClick={() => setOpenId(null)}>Annuleren</button>
                        </div>
                      </form>
                    )}
                    {openId === g.id && mode === 'revoke' && (
                      <div className="callout tight">
                        <p>Alleen dit cadeau stopt. Een betaald abonnement blijft actief.</p>
                        <div className="row-actions">
                          <button className="danger" type="button" disabled={busy} onClick={() => void run(() => onRevoke(g.id), 'Cadeau ingetrokken.')}>Ja, intrekken</button>
                          <button type="button" onClick={() => setOpenId(null)}>Annuleren</button>
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {done && <p className="ok" role="status">{done}</p>}
    </section>
  );
}

export function LogTab({ rows, loading }: { rows: LogRow[] | undefined; loading: boolean }) {
  if (loading) return <p className="muted">Laden…</p>;
  if (!rows?.length) return <p className="callout">Nog geen staff-acties.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead><tr><th>Tijd</th><th>Actie</th><th>Staff</th><th>Gebruiker</th><th>Plan</th><th>Duur / einde</th><th>Notitie</th></tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="num">{fmt(row.at)}</td>
              <td>{actionLabel(row)}</td>
              <td>{row.actorName || '—'}</td>
              <td>{row.targetName || '—'}</td>
              <td>Premium</td>
              <td>{durationLabel(row.duration)} · {endLabel(row.lifetime, row.expiresAt)}</td>
              <td>{row.note ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

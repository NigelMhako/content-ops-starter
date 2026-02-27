'use client';

import { useMemo, useState } from 'react';

import { adminApi } from '../../lib/api';
import type { AdminUser, AuditLog, CookDetail, CookListItem } from '../../lib/types';

type Tab = 'pending' | 'detail' | 'audit';

export function AdminApp() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>('pending');
  const [pendingCooks, setPendingCooks] = useState<CookListItem[]>([]);
  const [selectedCookId, setSelectedCookId] = useState<string>('');
  const [cookDetail, setCookDetail] = useState<CookDetail | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditFilters, setAuditFilters] = useState({ entityType: '', actorUserId: '', dateFrom: '', dateTo: '' });

  const canAdmin = useMemo(() => user?.roles.includes('admin') ?? false, [user]);

  const onLogin = async () => {
    try {
      setError(null);
      const loggedIn = await adminApi.login(email, password);
      if (!loggedIn.roles.includes('admin')) {
        setError('User is not an admin');
        return;
      }
      setUser(loggedIn);
      const cooks = await adminApi.getPendingCooks();
      setPendingCooks(cooks);
    } catch {
      setError('Login failed');
    }
  };

  const loadPending = async () => setPendingCooks(await adminApi.getPendingCooks());

  const loadDetail = async () => {
    if (!selectedCookId) return;
    const detail = await adminApi.getCookDetail(selectedCookId);
    setCookDetail(detail);
    setTab('detail');
  };

  const approve = async () => {
    if (!cookDetail) return;
    await adminApi.approveCook(cookDetail.userId);
    await loadPending();
    setCookDetail(await adminApi.getCookDetail(cookDetail.userId));
  };

  const reject = async () => {
    if (!cookDetail || !rejectReason.trim()) return;
    await adminApi.rejectCook(cookDetail.userId, rejectReason.trim());
    await loadPending();
    setCookDetail(await adminApi.getCookDetail(cookDetail.userId));
    setRejectReason('');
  };

  const loadAuditLogs = async () => {
    const logs = await adminApi.getAuditLogs(auditFilters);
    setAuditLogs(logs);
    setTab('audit');
  };

  if (!user) {
    return (
      <main style={{ maxWidth: 520, margin: '40px auto', display: 'grid', gap: 10 }}>
        <h1>Admin login</h1>
        <input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button onClick={onLogin}>Login</button>
        {error ? <p style={{ color: 'crimson' }}>{error}</p> : null}
      </main>
    );
  }

  if (!canAdmin) {
    return <main style={{ padding: 24 }}>Unauthorized: admin role required.</main>;
  }

  return (
    <main style={{ padding: 24, display: 'grid', gap: 16 }}>
      <h1>Content Ops Admin</h1>
      <section style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setTab('pending')}>Pending cooks</button>
        <button onClick={() => setTab('detail')}>Verification detail</button>
        <button onClick={() => setTab('audit')}>Audit logs</button>
      </section>

      {tab === 'pending' && (
        <section style={{ display: 'grid', gap: 10 }}>
          <h2>Pending cooks list</h2>
          <button onClick={loadPending}>Refresh</button>
          {pendingCooks.map((cook) => (
            <div key={cook.userId} style={{ border: '1px solid #ddd', padding: 8 }}>
              <strong>{cook.displayName}</strong> — {cook.user.email} ({cook.status})
              <div>
                <button onClick={() => setSelectedCookId(cook.userId)}>Select</button>{' '}
                <button onClick={loadDetail}>Open detail</button>
              </div>
            </div>
          ))}
        </section>
      )}

      {tab === 'detail' && (
        <section style={{ display: 'grid', gap: 10 }}>
          <h2>Cook verification detail</h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              placeholder="Cook userId"
              value={selectedCookId}
              onChange={(e) => setSelectedCookId(e.target.value)}
            />
            <button onClick={loadDetail}>Load</button>
          </div>
          {cookDetail ? (
            <>
              <p>
                <strong>{cookDetail.displayName}</strong> ({cookDetail.status})
              </p>
              <p>{cookDetail.bio}</p>
              <h3>Verification docs</h3>
              {cookDetail.verificationDocuments.map((doc) => (
                <div key={doc.id} style={{ border: '1px solid #ddd', padding: 8 }}>
                  <strong>{doc.type}</strong> — status: {doc.status}
                  <div>
                    <a href={doc.url} target="_blank" rel="noreferrer">
                      Open document URL
                    </a>
                  </div>
                </div>
              ))}
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={approve}>Approve cook</button>
                <input
                  placeholder="Reject reason"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                />
                <button onClick={reject}>Reject cook</button>
              </div>
            </>
          ) : null}
        </section>
      )}

      {tab === 'audit' && (
        <section style={{ display: 'grid', gap: 10 }}>
          <h2>Audit logs</h2>
          <div style={{ display: 'grid', gap: 6, maxWidth: 700 }}>
            <input
              placeholder="entityType"
              value={auditFilters.entityType}
              onChange={(e) => setAuditFilters((p) => ({ ...p, entityType: e.target.value }))}
            />
            <input
              placeholder="actorUserId"
              value={auditFilters.actorUserId}
              onChange={(e) => setAuditFilters((p) => ({ ...p, actorUserId: e.target.value }))}
            />
            <input
              placeholder="dateFrom (YYYY-MM-DD)"
              value={auditFilters.dateFrom}
              onChange={(e) => setAuditFilters((p) => ({ ...p, dateFrom: e.target.value }))}
            />
            <input
              placeholder="dateTo (YYYY-MM-DD)"
              value={auditFilters.dateTo}
              onChange={(e) => setAuditFilters((p) => ({ ...p, dateTo: e.target.value }))}
            />
            <button onClick={loadAuditLogs}>Apply filters</button>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th align="left">When</th>
                <th align="left">Actor</th>
                <th align="left">Action</th>
                <th align="left">Entity</th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td>{new Date(log.createdAt).toLocaleString()}</td>
                  <td>{log.actorUserId}</td>
                  <td>{log.action}</td>
                  <td>
                    {log.entityType}:{log.entityId}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}

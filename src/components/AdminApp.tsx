import { useState } from 'react';
import { AlertTriangle, Check, Lock, ShieldCheck, X } from 'lucide-react';
import type {
  AdminRoleName,
  ComplianceAuditLogRecord,
  KillSwitchKey,
  KillSwitchRecord,
  RbacRoleRecord,
} from '../../server/types';
import {
  AgentMemoryDesk,
  type MemorySnapshot,
  type SchedulerStatus,
} from './AgentMemoryDesk';

interface AdminAppProps {
  activeRole: AdminRoleName;
  roles: RbacRoleRecord[];
  killSwitches: KillSwitchRecord[];
  auditLogs: ComplianceAuditLogRecord[];
  memory: MemorySnapshot;
  scheduler: SchedulerStatus | null;
  onRefresh: () => Promise<void>;
}

export function AdminApp({
  activeRole,
  roles,
  killSwitches,
  auditLogs,
  memory,
  scheduler,
  onRefresh,
}: AdminAppProps) {
  const [togglingKey, setTogglingKey] = useState<KillSwitchKey | null>(null);
  const [rbacError, setRbacError] = useState<string | null>(null);

  const handleToggleKillSwitch = async (sw: KillSwitchRecord) => {
    setTogglingKey(sw.switchKey);
    setRbacError(null);
    try {
      const res = await fetch('/api/admin/kill-switches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRole: activeRole,
          switchKey: sw.switchKey,
          enabled: !sw.enabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRbacError(data.error || 'RBAC denied kill-switch update');
      }
      await onRefresh();
    } finally {
      setTogglingKey(null);
    }
  };

  return (
    <div data-surface="admin" className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-t-2 border-[var(--nyt-border-strong)] border-b border-b-[var(--nyt-border)] pt-6 pb-4">
        <div>
          <h1 className="font-editorial text-2xl font-bold text-[var(--nyt-ink-primary)]">
            বাংলার ভয়েস · Governance, 5-Role RBAC &amp; Compliance Console
          </h1>
          <p className="editorial-prose mt-1 text-sm text-[var(--nyt-ink-primary)]">
            High-density tabular administration · Separation of duties across 5 editorial roles · SQLite-backed emergency kill-switches &amp; immutable audit logs.
          </p>
        </div>

        <span className="font-mono-code border border-[var(--nyt-border-strong)] bg-[var(--nyt-well)] px-3 py-1.5 text-xs font-semibold tabular-nums text-[var(--nyt-ink-primary)]">
          Active Operator: {activeRole}
        </span>
      </div>

      {/* Kill-Switch Command Row */}
      <section aria-label="Emergency Kill-Switches" className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--nyt-border)] pb-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--nyt-signal-red-ink)]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-bold text-[var(--nyt-ink-primary)]">
              Broadcast Kill-Switches (Real-Time SQLite Enforcement)
            </h2>
          </div>
          <span className="font-mono-code text-xs text-[var(--nyt-ink-secondary)]">
            Requires Editor-in-Chief or Compliance Auditor
          </span>
        </div>

        {rbacError && (
          <div
            role="alert"
            data-testid="admin-rbac-error"
            className="border border-[var(--nyt-signal-red)] bg-[var(--nyt-well)] px-4 py-3 text-xs font-semibold text-[var(--nyt-signal-red-ink)]"
          >
            {rbacError}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {killSwitches.map((sw) => (
            <div
              key={sw.switchKey}
              className="flex items-start justify-between gap-4 border border-[var(--nyt-border)] bg-[var(--nyt-surface)] p-4"
            >
              <div className="space-y-1">
                <p className="font-editorial text-sm font-bold text-[var(--nyt-ink-primary)]">
                  {sw.label}
                </p>
                <p className="text-xs text-[var(--nyt-ink-secondary)]">{sw.description}</p>
                <p className="font-mono-code pt-1 text-[11px] tabular-nums text-[var(--nyt-ink-secondary)]">
                  Updated by {sw.updatedByRole} · {sw.updatedAtUtc.slice(0, 19).replace('T', ' ')}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={sw.enabled}
                aria-label={`Toggle ${sw.label}`}
                data-testid={`kill-switch-${sw.switchKey}`}
                disabled={togglingKey === sw.switchKey}
                onClick={() => handleToggleKillSwitch(sw)}
                className={`min-h-[40px] shrink-0 border px-4 py-2 font-mono-code text-xs font-bold transition-colors ${
                  sw.enabled
                    ? 'border-[var(--nyt-signal-red)] bg-[var(--nyt-signal-red)] text-white'
                    : 'border-[var(--nyt-border-strong)] bg-[var(--nyt-well)] text-[var(--nyt-ink-primary)]'
                }`}
              >
                {sw.enabled ? 'ACTIVE' : 'CLEAR'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* 5-Role RBAC Matrix Table */}
      <section aria-label="5-Role RBAC Matrix" className="space-y-4">
        <div className="flex items-center gap-2 border-b border-[var(--nyt-border)] pb-2">
          <Lock className="h-4 w-4 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
          <h2 className="font-editorial text-lg font-bold text-[var(--nyt-ink-primary)]">
            5-Role RBAC Capability Matrix
          </h2>
        </div>

        <div
          tabIndex={0}
          aria-label="5-Role RBAC capabilities table"
          className="overflow-x-auto border border-[var(--nyt-border)] bg-[var(--nyt-surface)]"
        >
          <table className="w-full border-collapse text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--nyt-border-strong)] bg-[var(--nyt-well)] text-[var(--nyt-ink-primary)]">
                <th className="px-4 py-3 font-bold">Role</th>
                <th className="px-4 py-3 font-bold">Field Submit</th>
                <th className="px-4 py-3 font-bold">Forensics Verify</th>
                <th className="px-4 py-3 font-bold">Studio Produce</th>
                <th className="px-4 py-3 font-bold">TV Playout</th>
                <th className="px-4 py-3 font-bold">Kill-Switches</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nyt-border)]">
              {roles.map((role) => {
                const isActive = role.roleName === activeRole;
                const cells = [
                  role.canSubmitField,
                  role.canVerifyForensics,
                  role.canProduceStudio,
                  role.canAirTv,
                  role.canToggleKillSwitch,
                ];
                return (
                  <tr
                    key={role.roleName}
                    className={isActive ? 'bg-[var(--nyt-well)] font-semibold' : ''}
                  >
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[var(--nyt-ink-primary)]">
                        {role.roleName} {isActive ? '(Active)' : ''}
                      </p>
                      <p className="font-bangla text-[11px] text-[var(--nyt-ink-secondary)]">
                        {role.labelBn}
                      </p>
                    </td>
                    {cells.map((ok, i) => (
                      <td key={i} className="px-4 py-3">
                        {ok ? (
                          <span className="inline-flex items-center gap-1 font-mono-code font-semibold text-[var(--nyt-editorial-blue-ink)]">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>YES</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-mono-code text-[var(--nyt-ink-secondary)]">
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>NO</span>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Immutable Compliance Audit Logs */}
      <section aria-label="Immutable Compliance Audit Logs" className="space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--nyt-border)] pb-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[var(--nyt-editorial-blue-ink)]" aria-hidden="true" />
            <h2 className="font-editorial text-lg font-bold text-[var(--nyt-ink-primary)]">
              Immutable Compliance Audit Ledger ({auditLogs.length})
            </h2>
          </div>
          <span className="font-mono-code text-xs tabular-nums text-[var(--nyt-ink-secondary)]">
            Append-Only SQLite
          </span>
        </div>

        <div
          tabIndex={0}
          aria-label="Compliance audit log table"
          className="max-h-72 overflow-auto border border-[var(--nyt-border)] bg-[var(--nyt-surface)]"
        >
          <table className="w-full border-collapse text-left text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[var(--nyt-border-strong)] bg-[var(--nyt-well)] text-[var(--nyt-ink-primary)]">
                <th className="px-4 py-2.5 font-bold">ID</th>
                <th className="px-4 py-2.5 font-bold">Timestamp (UTC)</th>
                <th className="px-4 py-2.5 font-bold">Actor Role</th>
                <th className="px-4 py-2.5 font-bold">Surface</th>
                <th className="px-4 py-2.5 font-bold">Action</th>
                <th className="px-4 py-2.5 font-bold">Outcome</th>
                <th className="px-4 py-2.5 font-bold">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--nyt-border)]">
              {auditLogs.map((log) => (
                <tr key={log.id} data-testid={`audit-row-${log.id}`}>
                  <td className="px-4 py-2 font-mono-code text-[var(--nyt-ink-secondary)]">
                    #{log.id}
                  </td>
                  <td className="px-4 py-2 font-mono-code whitespace-nowrap text-[var(--nyt-ink-secondary)]">
                    {log.createdAtUtc.slice(0, 19).replace('T', ' ')}
                  </td>
                  <td className="px-4 py-2 font-semibold text-[var(--nyt-ink-primary)]">
                    {log.actorRole}
                  </td>
                  <td className="px-4 py-2 font-mono-code uppercase text-[var(--nyt-ink-secondary)]">
                    {log.surface}
                  </td>
                  <td className="px-4 py-2 font-mono-code text-[var(--nyt-ink-primary)]">
                    {log.action}
                  </td>
                  <td
                    className={`px-4 py-2 font-mono-code font-bold ${
                      log.outcome === 'BLOCKED'
                        ? 'text-[var(--nyt-signal-red-ink)]'
                        : 'text-[var(--nyt-editorial-blue-ink)]'
                    }`}
                  >
                    {log.outcome}
                  </td>
                  <td className="px-4 py-2 text-[var(--nyt-ink-primary)]">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Agent Memory & 24/7 Scheduler Governance */}
      <AgentMemoryDesk memory={memory} scheduler={scheduler} onRefresh={onRefresh} />
    </div>
  );
}

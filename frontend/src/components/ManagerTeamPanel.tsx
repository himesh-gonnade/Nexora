import React, { useCallback, useEffect, useState } from 'react';
import { Users, CheckCircle2, XCircle, ClipboardCheck } from 'lucide-react';
import { platformApi } from '../api/platformApi';
import type { ManagerTeamMember, OnboardingTask } from '../types/platform';

interface Props {
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const ManagerTeamPanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const [team, setTeam] = useState<ManagerTeamMember[]>([]);
  const [approvals, setApprovals] = useState<OnboardingTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [notesByTask, setNotesByTask] = useState<Record<string, string>>({});
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [t, a] = await Promise.all([
        hasPerm('manager.team.view') ? platformApi.getManagerTeam() : Promise.resolve([]),
        hasPerm('manager.approvals.manage') ? platformApi.getManagerApprovals() : Promise.resolve([]),
      ]);
      setTeam(t);
      setApprovals(a);
    } catch {
      onNotify('error', 'Failed to load team members and approvals');
    } finally {
      setLoading(false);
    }
  }, [hasPerm, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDecision = async (taskId: string, approved: boolean) => {
    setBusyTaskId(taskId);
    try {
      await platformApi.decideManagerApproval(taskId, approved, notesByTask[taskId] || undefined);
      onNotify('success', approved ? 'Onboarding task approved' : 'Task returned for updates');
      await loadData();
    } catch {
      onNotify('error', 'Failed to submit approval decision');
    } finally {
      setBusyTaskId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
        Loading assigned team and approvals...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Direct Reports & Onboarding Progress */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-600" /> Assigned Team Members ({team.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Monitor your direct reports and their onboarding completion progress.
            </p>
          </div>
        </div>

        {team.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No direct reports are currently assigned to you.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department & Role</th>
                  <th className="px-4 py-3">Joining Date</th>
                  <th className="px-4 py-3">Onboarding Progress</th>
                  <th className="px-4 py-3">Tasks</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {team.map((m) => (
                  <tr key={m.membershipId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{m.fullName}</div>
                      <div className="text-slate-500 font-mono text-[11px]">
                        {m.employeeId || '—'} · {m.officialEmail}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{m.designation || '—'}</div>
                      <div className="text-slate-500">{m.departmentName || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{m.joiningDate || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-24 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-brand-600 rounded-full"
                            style={{ width: `${m.completionPercentage}%` }}
                          />
                        </div>
                        <span className="font-semibold text-slate-800">{m.completionPercentage}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {m.completedTasksCount} done · {m.pendingTasksCount} pending
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                        {m.onboardingStatus || m.employmentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pending Managerial Approvals */}
      {hasPerm('manager.approvals.manage') && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-brand-600" /> Onboarding Tasks Requiring Approval ({approvals.length})
            </h3>
          </div>
          {approvals.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No onboarding tasks currently require your approval.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {approvals.map((task) => (
                <div key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold text-slate-900">
                      {task.title} <span className="text-slate-400 font-normal">· {task.candidateName}</span>
                    </div>
                    {task.description && <p className="text-slate-600">{task.description}</p>}
                    <div className="text-[11px] text-slate-500">
                      Status: <strong>{task.status}</strong>
                      {task.managerApproved != null && (
                        <> · Decision: <strong>{task.managerApproved ? 'Approved' : 'Returned'}</strong></>
                      )}
                    </div>
                  </div>

                  {task.managerApproved !== true && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <input
                        value={notesByTask[task.id] || ''}
                        onChange={(e) => setNotesByTask((prev) => ({ ...prev, [task.id]: e.target.value }))}
                        placeholder="Approval notes (optional)..."
                        className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs w-48"
                      />
                      <button
                        type="button"
                        disabled={busyTaskId === task.id}
                        onClick={() => void handleDecision(task.id, true)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyTaskId === task.id}
                        onClick={() => void handleDecision(task.id, false)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 font-semibold disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Return
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Upload,
  Download,
  FileSignature,
  Laptop,
  Landmark,
  GraduationCap,
  Bell,
} from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { SelfServiceOnboarding } from '../../types/platform';
import { getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';

interface Props {
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const CandidateOnboardingPanel: React.FC<Props> = ({ onNotify }) => {
  const [items, setItems] = useState<SelfServiceOnboarding[]>([]);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<'overview' | 'documents' | 'agreements' | 'payroll' | 'assets' | 'orientation'>('overview');

  // Payroll form
  const [bankName, setBankName] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [pan, setPan] = useState('');
  const [pfUan, setPfUan] = useState('');
  const [taxRegime, setTaxRegime] = useState('NEW');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.getMyOnboardings();
      setItems(res);
      if (res[0]?.payroll) {
        const p = res[0].payroll;
        setBankName(p.bankName || '');
        setAccountHolderName(p.accountHolderName || '');
        setIfsc(p.ifscOrRoutingCode || '');
        setPan(p.panNumber || '');
        setPfUan(p.pfUanNumber || '');
        setTaxRegime(p.taxRegime || 'NEW');
      }
    } catch {
      onNotify('error', 'Failed to load your onboarding portal');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">Loading your onboarding portal...</div>;
  }

  if (items.length === 0) {
    return (
      <div className="bg-white p-6 rounded-xl border border-slate-200 text-sm text-slate-500">
        You do not have an active onboarding record yet. Once you accept an offer letter, your onboarding checklist, documents, and agreements will appear here.
      </div>
    );
  }

  const current = items[0];
  const rec = current.record;

  const handleUploadDoc = async (docId: string, file: File) => {
    try {
      await platformApi.uploadMyOnboardingDocument(rec.id, file, { documentId: docId });
      onNotify('success', 'Document uploaded for HR verification');
      await load();
    } catch {
      onNotify('error', 'Failed to upload document');
    }
  };

  const handleSignAgreement = async (sigId: string) => {
    try {
      await platformApi.signMyAgreement(sigId, 'Self-service authenticated acceptance');
      onNotify('success', 'Agreement signed successfully');
      await load();
    } catch {
      onNotify('error', 'Failed to sign agreement');
    }
  };

  const handleSubmitPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.updateMyPayroll(rec.id, {
        bankName,
        accountHolderName,
        accountNumber: accountNumber || undefined,
        ifscOrRoutingCode: ifsc,
        panNumber: pan,
        pfUanNumber: pfUan,
        taxRegime,
      });
      setAccountNumber('');
      onNotify('success', 'Bank & tax details submitted for Finance verification');
      await load();
    } catch {
      onNotify('error', 'Failed to submit bank details');
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white p-5 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">{rec.positionTitle}</h2>
          <p className="text-xs text-slate-500">
            Joining Date: {rec.startDate} · Stage: {rec.lifecycleStage} · Activation: {rec.activationStatus}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-slate-500">Overall Progress</div>
            <div className="text-sm font-bold text-slate-900">{rec.progressPercent}% ({rec.completedTaskCount}/{rec.totalTaskCount})</div>
          </div>
          <span className={`px-2.5 py-1 rounded text-xs font-semibold ${getStatusBadgeClass(rec.status)}`}>{rec.status}</span>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: 'overview', label: 'Tasks & Alerts' },
          { id: 'documents', label: `Documents (${current.documents.length})` },
          { id: 'agreements', label: `Agreements (${current.agreements.length})` },
          { id: 'payroll', label: 'Bank & Tax Info' },
          { id: 'assets', label: `IT & Assets (${current.assets.length})` },
          { id: 'orientation', label: `Orientation (${current.orientationSessions.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border ${
              subTab === t.id ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Your Onboarding Tasks</h3>
            {current.tasks.map((t) => (
              <div key={t.id} className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                <div>
                  <div className="font-medium text-slate-900">{t.title}</div>
                  <div className="text-slate-500">{t.assignedDepartment} · Due: {t.dueDate || '—'}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(t.status)}`}>{t.status}</span>
                  {t.assignedDepartment === 'EMPLOYEE' && t.status !== 'COMPLETED' && (
                    <button
                      onClick={() => void platformApi.updateMyOnboardingTaskStatus(t.id, 'COMPLETED').then(load)}
                      className="px-2 py-0.5 rounded bg-emerald-600 text-white"
                    >
                      Mark Done
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Bell className="h-4 w-4 text-brand-600" /> Notifications
            </h3>
            {current.notifications.length === 0 ? (
              <p className="text-xs text-slate-500">No notifications yet.</p>
            ) : (
              current.notifications.map((n) => (
                <div key={n.id} className={`p-3 rounded-lg border text-xs ${n.read ? 'bg-slate-50 border-slate-200' : 'bg-brand-50/40 border-brand-200'}`}>
                  <div className="flex justify-between">
                    <span className="font-semibold text-slate-900">{n.title}</span>
                    {!n.read && (
                      <button onClick={() => void platformApi.markOnboardingNotificationRead(n.id).then(load)} className="text-brand-600 hover:underline">
                        Mark read
                      </button>
                    )}
                  </div>
                  <p className="text-slate-600 mt-1">{n.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'documents' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Required Verification Documents</h3>
          {current.documents.map((doc) => (
            <div key={doc.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
              <div>
                <div className="font-medium text-slate-900">{doc.documentName}</div>
                <div className="text-slate-500">{doc.category.replace(/_/g, ' ')} {doc.fileName ? `· ${doc.fileName}` : ''}</div>
                {doc.rejectionReason && <div className="text-rose-600 mt-0.5">Action required: {doc.rejectionReason}</div>}
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(doc.status)}`}>{doc.status}</span>
                {doc.hasFile && (
                  <button
                    onClick={() => void platformApi.downloadMyOnboardingDocument(doc.id).then((b) => triggerBlobDownload(b, doc.fileName || 'document'))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300"
                  >
                    <Download className="h-3 w-3" />
                  </button>
                )}
                {doc.status !== 'APPROVED' && (
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-600 text-white cursor-pointer">
                    <Upload className="h-3 w-3" /> {doc.hasFile ? 'Re-upload' : 'Upload'}
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadDoc(doc.id, f);
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'agreements' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <FileSignature className="h-4 w-4 text-brand-600" /> Employment Agreements & Policies
          </h3>
          {current.agreements.length === 0 ? (
            <p className="text-xs text-slate-500">No agreements assigned yet.</p>
          ) : (
            current.agreements.map((s) => (
              <div key={s.id} className="p-4 rounded-lg border border-slate-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900 text-sm">{s.agreementTitle} (v{s.agreementVersion})</div>
                    <div className="text-slate-500">Provider: {s.providerName} · Envelope: {s.externalEnvelopeId || 'Pending'}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(s.status)}`}>{s.status}</span>
                </div>
                {s.agreementContentText && <p className="text-slate-600 bg-slate-50 p-2.5 rounded">{s.agreementContentText}</p>}
                <div className="flex gap-2">
                  <button
                    onClick={() => void platformApi.downloadMyAgreement(s.id).then((b) => triggerBlobDownload(b, s.signedFileName || `${s.agreementTitle}.txt`))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300"
                  >
                    <Download className="h-3 w-3" /> Preview / Download
                  </button>
                  {s.status !== 'SIGNED' && (
                    <button onClick={() => void handleSignAgreement(s.id)} className="inline-flex items-center gap-1 px-3 py-1 rounded bg-emerald-600 text-white font-medium">
                      <CheckCircle2 className="h-3 w-3" /> Accept & E-Sign
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'payroll' && (
        <form onSubmit={(e) => void handleSubmitPayroll(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3 max-w-2xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Landmark className="h-4 w-4 text-brand-600" /> Bank & Tax Details
            </h3>
            {current.payroll && (
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(current.payroll.status)}`}>{current.payroll.status}</span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <input required value={bankName} onChange={(e) => setBankName(e.target.value)} placeholder="Bank Name" className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input required value={accountHolderName} onChange={(e) => setAccountHolderName(e.target.value)} placeholder="Account Holder Name" className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value)} placeholder={`Account Number (${current.payroll?.accountNumberMasked || 'required'})`} className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input required value={ifsc} onChange={(e) => setIfsc(e.target.value)} placeholder="IFSC / Routing Code" className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input required value={pan} onChange={(e) => setPan(e.target.value)} placeholder="PAN Number" className="rounded-lg border border-slate-300 px-3 py-1.5" />
            <input value={pfUan} onChange={(e) => setPfUan(e.target.value)} placeholder="PF / UAN Number (optional)" className="rounded-lg border border-slate-300 px-3 py-1.5" />
          </div>
          <select value={taxRegime} onChange={(e) => setTaxRegime(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
            <option value="NEW">New Tax Regime</option>
            <option value="OLD">Old Tax Regime</option>
          </select>
          <div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              Submit Bank & Tax Details
            </button>
          </div>
        </form>
      )}

      {subTab === 'assets' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Laptop className="h-4 w-4 text-brand-600" /> IT Accounts & Allocated Assets
          </h3>
          {current.itProvisioning && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>Corporate Email: <strong>{current.itProvisioning.corporateEmail || 'Pending'}</strong> ({current.itProvisioning.emailStatus})</div>
              <div>SSO Account: <strong>{current.itProvisioning.ssoAccountId || 'Pending'}</strong> ({current.itProvisioning.ssoStatus})</div>
              <div>ID Card: <strong>{current.itProvisioning.idCardNumber || 'Pending'}</strong> ({current.itProvisioning.idCardStatus})</div>
            </div>
          )}
          {current.assets.map((a) => (
            <div key={a.id} className="flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
              <div>
                <div className="font-medium text-slate-900">{a.assetType} — {a.assetName}</div>
                <div className="text-slate-500">Tag: {a.assetTag || '—'} · Serial: {a.serialNumber || '—'}</div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(a.status)}`}>{a.status}</span>
                {a.status === 'ALLOCATED' && (
                  <button onClick={() => void platformApi.acknowledgeMyAsset(a.id).then(load)} className="px-2.5 py-1 rounded bg-emerald-600 text-white">
                    Acknowledge Receipt
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'orientation' && (
        <div className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <GraduationCap className="h-4 w-4 text-brand-600" /> Orientation & Training
          </h3>
          {current.orientationSessions.map((s) => (
            <div key={s.id} className="border-t border-slate-100 pt-2.5 text-xs flex justify-between items-center">
              <div>
                <div className="font-medium text-slate-900">{s.title} ({s.sessionType.replace(/_/g, ' ')})</div>
                <div className="text-slate-500">{s.scheduledAt ? new Date(s.scheduledAt).toLocaleString() : 'TBD'} · {s.meetingLink || s.location || 'Virtual'}</div>
              </div>
              <span className={`px-2 py-0.5 rounded font-medium ${getStatusBadgeClass(s.status)}`}>{s.status}</span>
            </div>
          ))}
          {current.trainings.map((t) => (
            <div key={t.id} className="border-t border-slate-100 pt-2.5 text-xs flex justify-between items-center">
              <div>
                <div className="font-medium text-slate-900">{t.title}</div>
                <div className="text-slate-500">Due: {t.dueDate || '—'}</div>
              </div>
              {t.status !== 'COMPLETED' ? (
                <button onClick={() => void platformApi.completeMyTraining(t.id).then(load)} className="px-2.5 py-1 rounded bg-brand-600 text-white">
                  Complete Training
                </button>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-medium">COMPLETED</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

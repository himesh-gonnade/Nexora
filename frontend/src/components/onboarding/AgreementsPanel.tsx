import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Download, Send, Trash2 } from 'lucide-react';
import { platformApi } from '../../api/platformApi';
import type { Agreement, AgreementSignature, AgreementType, OnboardingRecord } from '../../types/platform';
import { getStatusBadgeClass, triggerBlobDownload } from './onboardingUtils';

interface Props {
  onboards: OnboardingRecord[];
  hasPerm: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const AgreementsPanel: React.FC<Props> = ({ onboards, hasPerm, onNotify }) => {
  const [agreements, setAgreements] = useState<Agreement[]>([]);
  const [signatures, setSignatures] = useState<AgreementSignature[]>([]);
  const [title, setTitle] = useState('');
  const [agreementType, setAgreementType] = useState<AgreementType>('EMPLOYMENT_AGREEMENT');
  const [version, setVersion] = useState('1.0');
  const [contentText, setContentText] = useState('');
  const [mandatory, setMandatory] = useState(true);

  const [assignHireId, setAssignHireId] = useState('');
  const [assignAgrId, setAssignAgrId] = useState('');
  const [providerName, setProviderName] = useState('INTERNAL_ESIGN_READY');

  const load = useCallback(async () => {
    try {
      const [agrs, sigs] = await Promise.all([
        platformApi.listAgreements(),
        platformApi.listAgreementSignatures(),
      ]);
      setAgreements(agrs);
      setSignatures(sigs);
      if (agrs.length > 0 && !assignAgrId) setAssignAgrId(agrs[0].id);
      if (onboards.length > 0 && !assignHireId) setAssignHireId(onboards[0].id);
    } catch {
      onNotify('error', 'Failed to load agreements');
    }
  }, [assignAgrId, assignHireId, onboards, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await platformApi.createAgreement({ title, agreementType, version, contentText, mandatory });
      setTitle('');
      setContentText('');
      onNotify('success', 'Agreement template created');
      await load();
    } catch {
      onNotify('error', 'Failed to create agreement');
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignHireId || !assignAgrId) return;
    try {
      await platformApi.assignAgreement(assignHireId, assignAgrId, providerName);
      onNotify('success', 'Agreement assigned for e-signature');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to assign agreement');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {hasPerm('onboarding.agreements.create') && (
          <form onSubmit={(e) => void handleCreate(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Create Agreement Template</h3>
            <div className="grid grid-cols-2 gap-3">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Agreement Title" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <select value={agreementType} onChange={(e) => setAgreementType(e.target.value as AgreementType)} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
                <option value="EMPLOYMENT_AGREEMENT">Employment Agreement</option>
                <option value="NDA">NDA</option>
                <option value="EMPLOYEE_HANDBOOK">Employee Handbook</option>
                <option value="CODE_OF_CONDUCT">Code of Conduct</option>
                <option value="COMPANY_POLICY">Company Policy</option>
                <option value="CUSTOM">Custom Agreement</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3 items-center">
              <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="Version (e.g. 1.0)" className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} />
                Mandatory for new hires
              </label>
            </div>
            <textarea value={contentText} onChange={(e) => setContentText(e.target.value)} rows={3} placeholder="Agreement terms / body text..." className="w-full rounded-lg border border-slate-300 p-2.5 text-sm" />
            <button type="submit" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Plus className="h-3.5 w-3.5" /> Save Agreement
            </button>
          </form>
        )}

        {hasPerm('onboarding.agreements.assign') && (
          <form onSubmit={(e) => void handleAssign(e)} className="bg-white p-5 rounded-xl border border-slate-200 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Assign Agreement to New Hire (E-Signature Ready)</h3>
            <select value={assignHireId} onChange={(e) => setAssignHireId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              <option value="">Select New Hire</option>
              {onboards.map((o) => <option key={o.id} value={o.id}>{o.candidateName} ({o.positionTitle})</option>)}
            </select>
            <select value={assignAgrId} onChange={(e) => setAssignAgrId(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              <option value="">Select Agreement Template</option>
              {agreements.map((a) => <option key={a.id} value={a.id}>{a.title} (v{a.version})</option>)}
            </select>
            <select value={providerName} onChange={(e) => setProviderName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white">
              <option value="INTERNAL_ESIGN_READY">Nexora E-Sign Ready Adapter</option>
              <option value="DOCUSIGN_ADAPTER">DocuSign Integration Adapter</option>
              <option value="ADOBE_SIGN_ADAPTER">Adobe Sign Integration Adapter</option>
            </select>
            <button type="submit" className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-medium hover:bg-brand-700">
              <Send className="h-3.5 w-3.5" /> Send for Signature
            </button>
          </form>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">Agreement Templates</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Version</th>
              <th className="px-4 py-2.5">Mandatory</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {agreements.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-6 text-center text-slate-500">No agreement templates created yet.</td></tr>
            ) : (
              agreements.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{a.title}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{a.agreementType.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">v{a.version}</td>
                  <td className="px-4 py-2.5 text-xs">{a.mandatory ? 'Yes' : 'Optional'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {hasPerm('onboarding.agreements.delete') && (
                      <button onClick={() => void platformApi.deleteAgreement(a.id).then(load)} className="text-rose-600 hover:text-rose-800 p-1">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-slate-200 font-semibold text-sm text-slate-900">Assigned Agreements & Signature Tracking</div>
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2.5">New Hire</th>
              <th className="px-4 py-2.5">Agreement</th>
              <th className="px-4 py-2.5">E-Sign Provider / Envelope</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Signed Date</th>
              <th className="px-4 py-2.5 text-right">Download</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {signatures.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-slate-500">No agreements assigned yet.</td></tr>
            ) : (
              signatures.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">{s.candidateName}</td>
                  <td className="px-4 py-2.5">
                    <div>{s.agreementTitle}</div>
                    <div className="text-xs text-slate-500">v{s.agreementVersion}</div>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">
                    <div>{s.providerName}</div>
                    <div className="text-slate-400">{s.externalEnvelopeId || '—'}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-medium ${getStatusBadgeClass(s.status)}`}>{s.status}</span>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600">{s.signedAt ? new Date(s.signedAt).toLocaleString() : '—'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      onClick={() => void platformApi.downloadSignedAgreement(s.id).then((b) => triggerBlobDownload(b, s.signedFileName || `${s.agreementTitle}.txt`))}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 text-xs hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

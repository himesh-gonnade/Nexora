import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  UserCheck,
  UserPlus,
  Briefcase,
  Mail,
  Shield,
  Users,
  CheckCircle2,
  ArrowLeft,
  Copy,
  RefreshCw,
  FileText,
  Download,
  AlertCircle,
  X,
} from 'lucide-react';
import { platformApi } from '../api/platformApi';
import { ScrollableTableWrapper } from './common/ScrollableTableWrapper';
import { triggerBlobDownload } from './onboarding/onboardingUtils';
import type {
  CompanyUser,
  ConversionCandidateSummary,
  ConvertCandidateResult,
  Department,
  EligibleCandidateForConversion,
  Permission,
  Role,
} from '../types/platform';

interface Props {
  hasPerm: (code: string) => boolean;
  onRefreshHiring: () => Promise<void>;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

const CONVERSION_BADGE: Record<string, string> = {
  PENDING_ACCOUNT_CREATION: 'bg-amber-50 text-amber-800 border-amber-200',
  EMPLOYEE_ACCOUNT_CREATED: 'bg-blue-50 text-blue-700 border-blue-200',
  ACCOUNT_ACTIVATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

const CONVERSION_LABEL: Record<string, string> = {
  PENDING_ACCOUNT_CREATION: 'Pending Employee Account Creation',
  EMPLOYEE_ACCOUNT_CREATED: 'Account Created · Pending Activation',
  ACCOUNT_ACTIVATED: 'Account Activated',
};

export const EmployeeConversionPanel: React.FC<Props> = ({
  hasPerm,
  onRefreshHiring,
  onNotify,
}) => {
  const [candidates, setCandidates] = useState<ConversionCandidateSummary[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [companyUsers, setCompanyUsers] = useState<CompanyUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [selected, setSelected] = useState<ConversionCandidateSummary | null>(null);
  const [directCandidateId, setDirectCandidateId] = useState<string | null>(null);
  const [conversionResult, setConversionResult] = useState<ConvertCandidateResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add Selected Candidate Modal
  const [addCandidateModalOpen, setAddCandidateModalOpen] = useState(false);
  const [eligibleCandidates, setEligibleCandidates] = useState<EligibleCandidateForConversion[]>([]);
  const [loadingEligible, setLoadingEligible] = useState(false);
  const [eligibleSearch, setEligibleSearch] = useState('');

  // Conversion Form State
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [officialEmail, setOfficialEmail] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [designation, setDesignation] = useState('');
  const [employmentType, setEmploymentType] = useState('FULL_TIME');
  const [joiningDate, setJoiningDate] = useState('');
  const [workLocation, setWorkLocation] = useState('');
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [extraPermissionIds, setExtraPermissionIds] = useState<string[]>([]);
  const [reportingManagerId, setReportingManagerId] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [convList, options] = await Promise.all([
        platformApi.listConversionCandidates(),
        platformApi.getConversionOptions(),
      ]);
      setCandidates(convList);
      setDepartments(options.departments || []);
      setRoles(options.roles || []);
      setPermissions(options.permissions || []);
      setCompanyUsers(options.managers || []);
    } catch {
      onNotify('error', 'Failed to load accepted candidates for employee conversion');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openConversionForm = (item: ConversionCandidateSummary) => {
    setSelected(item);
    setConversionResult(null);
    setFullName(item.fullName || '');
    setPhone(item.phone || '');
    setAddress(item.address || '');
    const emailSlug = (item.fullName || 'employee')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '');
    setOfficialEmail(item.officialEmail || `${emailSlug}@company.com`);
    setEmployeeId(item.employeeId || item.suggestedEmployeeId || '');
    setDepartmentId(item.departmentId || '');
    setDesignation(item.offeredDesignation || '');
    setEmploymentType('FULL_TIME');
    setJoiningDate(item.joiningDate || '');
    setWorkLocation(item.address || '');
    const defaultEmpRole = roles.find((r) => r.code === 'EMPLOYEE');
    setSelectedRoleIds(defaultEmpRole ? [defaultEmpRole.id] : roles.length > 0 ? [roles[0].id] : []);
    setExtraPermissionIds([]);
    setReportingManagerId(item.reportingManagerId || '');
  };

  const rolePermissionsSet = useMemo(() => {
    const codes = new Set<string>();
    roles
      .filter((r) => selectedRoleIds.includes(r.id))
      .forEach((r) => r.permissions?.forEach((p) => codes.add(p.code)));
    return codes;
  }, [roles, selectedRoleIds]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      if (statusFilter !== 'ALL' && c.conversionStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.personalEmail.toLowerCase().includes(q) ||
        (c.officialEmail || '').toLowerCase().includes(q) ||
        c.offeredDesignation.toLowerCase().includes(q) ||
        (c.employeeId || '').toLowerCase().includes(q)
      );
    });
  }, [candidates, search, statusFilter]);

  const openAddCandidateModal = async () => {
    setAddCandidateModalOpen(true);
    setLoadingEligible(true);
    setEligibleSearch('');
    try {
      const list = await platformApi.listEligibleCandidatesForConversion();
      setEligibleCandidates(list);
    } catch {
      onNotify('error', 'Failed to load eligible candidates from Candidate Module');
    } finally {
      setLoadingEligible(false);
    }
  };

  const selectDirectCandidate = (cand: EligibleCandidateForConversion) => {
    if (cand.alreadyConverted) {
      onNotify('error', 'This candidate has already been converted to an employee.');
      return;
    }
    if (!cand.offerAccepted) {
      onNotify('error', 'Candidate must be Selected / Offer Accepted before conversion.');
      return;
    }
    setDirectCandidateId(cand.offerId ? null : cand.candidateId);
    const summary: ConversionCandidateSummary = {
      offerId: cand.offerId || '',
      applicationId: cand.applicationId || '',
      jobId: '',
      jobTitle: cand.appliedPosition || '',
      candidateUserId: '',
      candidateRecordId: cand.candidateId,
      fullName: cand.fullName,
      personalEmail: cand.email,
      phone: cand.phone,
      address: cand.location,
      skills: cand.skills,
      experienceYears: cand.experienceYears,
      highestEducation: cand.highestEducation,
      linkedinUrl: cand.linkedinUrl,
      hasResume: false,
      offeredDesignation: cand.appliedPosition || 'Employee',
      offeredCtc: 'As per offer',
      joiningDate: new Date().toISOString().slice(0, 10),
      offerSentAt: new Date().toISOString(),
      suggestedEmployeeId: cand.suggestedEmployeeId || 'Auto-generated',
      conversionStatus: 'PENDING_ACCOUNT_CREATION',
      recruitmentStatus: cand.recruitmentStatus || 'Selected',
      accountActivationStatus: 'NOT_CREATED',
      onboardingStatus: 'NOT_STARTED',
      employmentStatus: 'CANDIDATE',
      departmentId: cand.departmentId,
      departmentName: cand.departmentName,
    };
    setAddCandidateModalOpen(false);
    openConversionForm(summary);
  };

  const handleConfirmConvert = async () => {
    if (!selected) return;
    setSubmitting(true);
    try {
      const payload = {
        fullName: fullName.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        officialEmail: officialEmail.trim(),
        departmentId: departmentId || undefined,
        designation: designation.trim(),
        employmentType: employmentType || undefined,
        joiningDate: joiningDate || undefined,
        workLocation: workLocation.trim() || undefined,
        roleIds: selectedRoleIds,
        extraPermissionIds: extraPermissionIds.length > 0 ? extraPermissionIds : undefined,
        reportingManagerId: reportingManagerId || undefined,
      };
      const res = directCandidateId
        ? await platformApi.convertDirectCandidate(directCandidateId, payload)
        : await platformApi.convertCandidateToEmployee(selected.offerId, payload);
      setConversionResult(res);
      setConfirmOpen(false);
      setDirectCandidateId(null);
      onNotify('success', `Employee account ${res.employeeId} created and activation link sent!`);
      await Promise.all([loadData(), onRefreshHiring()]);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to create employee account');
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendActivation = async (offerId: string) => {
    try {
      const res = await platformApi.resendEmployeeActivation(offerId);
      setConversionResult(res);
      onNotify('success', `Activation link resent to ${res.personalEmail}`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to resend activation link');
    }
  };

  const copyActivationUrl = (path: string) => {
    const fullUrl = `${window.location.origin}${path}`;
    void navigator.clipboard.writeText(fullUrl);
    onNotify('success', 'Activation link copied to clipboard');
  };

  // Detail / Conversion Form View
  if (selected) {
    const selectedDeptName = departments.find((d) => d.id === departmentId)?.name || 'Not assigned';
    const selectedMgr = companyUsers.find((u) => u.userId === reportingManagerId);
    const selectedRoleNames = roles
      .filter((r) => selectedRoleIds.includes(r.id))
      .map((r) => r.name)
      .join(', ');

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSelected(null);
                setDirectCandidateId(null);
                setConversionResult(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Conversion Queue
            </button>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Convert to Employee: {selected.fullName}
              </h2>
              <p className="text-xs text-slate-500">
                Accepted Offer for {selected.offeredDesignation} · {selected.offeredCtc}
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
              CONVERSION_BADGE[selected.conversionStatus] || 'bg-slate-100 text-slate-700'
            }`}
          >
            {CONVERSION_LABEL[selected.conversionStatus] || selected.conversionStatus}
          </span>
        </div>

        {/* Post-conversion Activation Card */}
        {conversionResult && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1 flex-1">
                <div className="text-sm font-bold text-emerald-900">
                  Official Employee Account Created ({conversionResult.employeeId})
                </div>
                <p className="text-xs text-emerald-800">
                  An account activation notification has been dispatched to{' '}
                  <strong>{conversionResult.personalEmail}</strong>. The employee will set their own password
                  and log in using <strong>{conversionResult.officialEmail}</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <code className="px-2.5 py-1.5 rounded bg-white border border-emerald-200 text-xs font-mono text-slate-800 break-all">
                    {window.location.origin}{conversionResult.activationLink}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyActivationUrl(conversionResult.activationLink)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Activation Link
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Already Converted Read-Only Summary */}
        {selected.conversionStatus !== 'PENDING_ACCOUNT_CREATION' && !conversionResult && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Employee Account Details</h3>
                <p className="text-xs text-slate-500">
                  Original candidate record preserved and linked to official employee account.
                </p>
              </div>
              {selected.conversionStatus === 'EMPLOYEE_ACCOUNT_CREATED' && hasPerm('hiring.conversion.manage') && (
                <button
                  type="button"
                  onClick={() => void handleResendActivation(selected.offerId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Resend Activation Link
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <div className="text-slate-400 font-medium">Employee ID</div>
                <div className="font-mono font-bold text-slate-900 mt-0.5">{selected.employeeId}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Official Email</div>
                <div className="font-medium text-slate-900 mt-0.5">{selected.officialEmail}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Personal Contact Email</div>
                <div className="text-slate-700 mt-0.5">{selected.personalEmail}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Activation Status</div>
                <div className="font-semibold text-slate-900 mt-0.5">{selected.accountActivationStatus}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Department</div>
                <div className="text-slate-800 mt-0.5">{selected.departmentName || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Reporting Manager</div>
                <div className="text-slate-800 mt-0.5">{selected.reportingManagerName || '—'}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Onboarding Status</div>
                <div className="text-slate-800 mt-0.5">{selected.onboardingStatus}</div>
              </div>
              <div>
                <div className="text-slate-400 font-medium">Employment Status</div>
                <div className="text-slate-800 mt-0.5">{selected.employmentStatus}</div>
              </div>
            </div>
          </div>
        )}

        {/* Conversion Form (only if pending creation) */}
        {selected.conversionStatus === 'PENDING_ACCOUNT_CREATION' && !conversionResult && (
          <div className="space-y-5">
            {/* Section 1: Candidate Information */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-brand-600" /> 1. Candidate Information
                </h3>
                {selected.hasResume && (
                  <button
                    type="button"
                    onClick={() =>
                      void platformApi
                        .downloadApplicationResume(selected.applicationId)
                        .then((b) => triggerBlobDownload(b, selected.resumeFilename || 'resume.pdf'))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Download Resume
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Personal Email (Contact)</label>
                  <input
                    disabled
                    value={selected.personalEmail}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block font-semibold text-slate-700 mb-1">Address / Location</label>
                  <input
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Residential address or city"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80 text-xs">
                <div>
                  <div className="text-slate-400">Applied Position</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selected.jobTitle}</div>
                </div>
                <div>
                  <div className="text-slate-400">Offered Designation</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selected.offeredDesignation}</div>
                </div>
                <div>
                  <div className="text-slate-400">Offered CTC</div>
                  <div className="font-semibold text-slate-900 mt-0.5">{selected.offeredCtc}</div>
                </div>
                <div>
                  <div className="text-slate-400">Offer Accepted On</div>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {selected.offerAcceptedAt ? new Date(selected.offerAcceptedAt).toLocaleDateString() : '—'}
                  </div>
                </div>
                {selected.skills && (
                  <div className="col-span-2">
                    <div className="text-slate-400">Skills</div>
                    <div className="text-slate-700 mt-0.5">{selected.skills}</div>
                  </div>
                )}
                {selected.highestEducation && (
                  <div className="col-span-2">
                    <div className="text-slate-400">Education</div>
                    <div className="text-slate-700 mt-0.5">{selected.highestEducation}</div>
                  </div>
                )}
                {selected.offerTerms && (
                  <div className="col-span-2 sm:col-span-4 pt-2 border-t border-slate-200">
                    <div className="text-slate-400 flex items-center gap-1">
                      <FileText className="h-3 w-3" /> Offer Letter Terms
                    </div>
                    <div className="text-slate-700 mt-0.5 whitespace-pre-line">{selected.offerTerms}</div>
                  </div>
                )}
              </div>
            </div>

            {/* Section 2: Employment Details */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Briefcase className="h-4 w-4 text-brand-600" /> 2. Employment Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">-- Select Department --</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Designation *</label>
                  <input
                    required
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employment Type</label>
                  <select
                    value={employmentType}
                    onChange={(e) => setEmploymentType(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="FULL_TIME">Full-Time</option>
                    <option value="PART_TIME">Part-Time</option>
                    <option value="CONTRACT">Contract</option>
                    <option value="INTERN">Intern</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Joining Date</label>
                  <input
                    type="date"
                    value={joiningDate}
                    onChange={(e) => setJoiningDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Work Location</label>
                  <input
                    value={workLocation}
                    onChange={(e) => setWorkLocation(e.target.value)}
                    placeholder="e.g. Bengaluru HQ / Remote"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>

            {/* Section 3: Official Account Details */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Mail className="h-4 w-4 text-brand-600" /> 3. Official Account Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Official Company Email ID *</label>
                  <input
                    type="email"
                    required
                    value={officialEmail}
                    onChange={(e) => setOfficialEmail(e.target.value)}
                    placeholder="employee@company.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Primary login identity for the employee portal. Personal email remains as contact email.
                  </p>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Employee ID (Auto-Generated)</label>
                  <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono text-slate-700 flex items-center justify-between">
                    <span>{selected.suggestedEmployeeId || 'Auto-generated on conversion'}</span>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                      System Generated
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Automatically generated and locked to prevent duplicates across the company.
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-800">
                <strong>Secure Activation:</strong> No plaintext password will be generated or emailed. A secure,
                72-hour activation link will be sent to <strong>{selected.personalEmail}</strong> so the employee
                can set their own password.
              </div>
            </div>

            {/* Section 4: Role & Permissions */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Shield className="h-4 w-4 text-brand-600" /> 4. Role & Access Assignment
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Assign Role(s) *</label>
                  <div className="flex flex-wrap gap-2">
                    {roles.map((r) => {
                      const checked = selectedRoleIds.includes(r.id);
                      return (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() =>
                            setSelectedRoleIds((prev) =>
                              checked ? prev.filter((id) => id !== r.id) : [...prev, r.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                            checked
                              ? 'bg-brand-600 text-white border-brand-600'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {r.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="font-semibold text-slate-700 mb-1.5">
                    Permissions Included via Selected Role(s) ({rolePermissionsSet.size})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {rolePermissionsSet.size === 0 ? (
                      <span className="text-slate-400">Select a role to view included permissions</span>
                    ) : (
                      Array.from(rolePermissionsSet).map((code) => (
                        <span key={code} className="px-2 py-0.5 rounded bg-white border border-slate-200 font-mono text-[11px] text-slate-700">
                          {code}
                        </span>
                      ))
                    )}
                  </div>
                </div>

                {permissions.length > 0 && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Additional Employee Permissions (Optional)
                    </label>
                    <div className="max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2.5 rounded-lg border border-slate-200 bg-slate-50/50">
                      {permissions
                        .filter((p) => !rolePermissionsSet.has(p.code))
                        .map((p) => (
                          <label key={p.id} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={extraPermissionIds.includes(p.id)}
                              onChange={(e) =>
                                setExtraPermissionIds((prev) =>
                                  e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                                )
                              }
                            />
                            <span>{p.name}</span>
                          </label>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Section 5: Reporting Manager */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
                <Users className="h-4 w-4 text-brand-600" /> 5. Reporting Manager Assignment
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Select Reporting Manager</label>
                  <select
                    value={reportingManagerId}
                    onChange={(e) => setReportingManagerId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">-- No Reporting Manager --</option>
                    {companyUsers
                      .filter((u) =>
                        (u.roles || []).some((r) =>
                          ['HR_MANAGER', 'MANAGER', 'COMPANY_ADMIN'].includes(r.toUpperCase())
                        )
                      )
                      .map((u) => (
                        <option key={u.userId} value={u.userId}>
                          {u.fullName} ({u.designation || u.roles.join(', ')}) — {u.email}
                        </option>
                      ))}
                  </select>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-semibold uppercase text-slate-500">Reporting Hierarchy Preview</div>
                  <div className="mt-1.5 text-xs text-slate-800">
                    {selectedMgr ? (
                      <>
                        <strong>{selectedMgr.fullName}</strong> ({selectedMgr.designation || selectedMgr.roles.join(', ')})
                        <span className="mx-2 text-slate-400">→</span>
                        <span className="font-semibold text-brand-700">{fullName || selected.fullName}</span> ({designation})
                      </>
                    ) : (
                      <span className="text-slate-400">Top-level / no reporting manager assigned yet</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Section 6: Final Review & Create Employee */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                6. Final Review & Create Employee
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div>
                  <div className="text-slate-400">Employee Name</div>
                  <div className="font-semibold text-slate-900">{fullName}</div>
                </div>
                <div>
                  <div className="text-slate-400">Official Email</div>
                  <div className="font-mono font-semibold text-slate-900">{officialEmail}</div>
                </div>
                <div>
                  <div className="text-slate-400">Employee ID</div>
                  <div className="font-mono font-semibold text-slate-900">{employeeId || selected.suggestedEmployeeId}</div>
                </div>
                <div>
                  <div className="text-slate-400">Department</div>
                  <div className="font-semibold text-slate-900">{selectedDeptName}</div>
                </div>
                <div>
                  <div className="text-slate-400">Designation</div>
                  <div className="font-semibold text-slate-900">{designation}</div>
                </div>
                <div>
                  <div className="text-slate-400">Role(s)</div>
                  <div className="font-semibold text-slate-900">{selectedRoleNames || 'None selected'}</div>
                </div>
                <div>
                  <div className="text-slate-400">Reporting Manager</div>
                  <div className="font-semibold text-slate-900">{selectedMgr?.fullName || 'None'}</div>
                </div>
                <div>
                  <div className="text-slate-400">Joining Date</div>
                  <div className="font-semibold text-slate-900">{joiningDate || '—'}</div>
                </div>
              </div>

              {hasPerm('hiring.conversion.manage') && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!officialEmail.trim() || !designation.trim() || selectedRoleIds.length === 0 || submitting}
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50 transition shadow-sm"
                  >
                    <UserCheck className="h-4 w-4" /> Create Employee Account
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Confirmation Dialog */}
        {confirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-full bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-slate-900">Confirm Employee Account Creation</h4>
                  <p className="text-xs text-slate-600 mt-1">
                    Create official account <strong>{officialEmail}</strong> ({employeeId || selected.suggestedEmployeeId}) for{' '}
                    <strong>{fullName}</strong> and send the activation link to <strong>{selected.personalEmail}</strong>?
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setConfirmOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleConfirmConvert()}
                  className="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  {submitting ? 'Creating Account...' : 'Confirm & Create Employee'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Queue Listing View
  return (
    <div className="space-y-4">
      <div className="bg-white p-4 sm:px-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Employee Conversion</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Convert candidates who accepted their offer letter into official company employees.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs bg-white"
          >
            <option value="ALL">All Statuses ({candidates.length})</option>
            <option value="PENDING_ACCOUNT_CREATION">Pending Conversion</option>
            <option value="EMPLOYEE_ACCOUNT_CREATED">Pending Activation</option>
            <option value="ACCOUNT_ACTIVATED">Activated</option>
          </select>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search candidate, email, ID..."
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs w-56"
          />
          {hasPerm('hiring.conversion.manage') && (
            <button
              type="button"
              onClick={() => void openAddCandidateModal()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700"
            >
              <UserPlus className="h-3.5 w-3.5" /> Add Selected Candidate
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-500">
          Loading accepted offer candidates...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center space-y-2">
          <UserCheck className="h-8 w-8 text-slate-300 mx-auto" />
          <div className="text-sm font-semibold text-slate-900">No candidates ready for conversion</div>
          <p className="text-xs text-slate-500">
            Candidates appear here automatically once they accept an offer letter.
          </p>
        </div>
      ) : (
        <ScrollableTableWrapper className="bg-white rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Offered Role & CTC</th>
                <th className="px-4 py-3">Joining Date</th>
                <th className="px-4 py-3">Official Account</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => (
                <tr key={item.offerId} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 text-sm">{item.fullName}</div>
                    <div className="text-slate-500">{item.personalEmail}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-800">{item.offeredDesignation}</div>
                    <div className="text-slate-500">{item.offeredCtc}</div>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{item.joiningDate}</td>
                  <td className="px-4 py-3">
                    {item.employeeId ? (
                      <div>
                        <span className="font-mono font-semibold text-slate-900">{item.employeeId}</span>
                        <div className="text-slate-500">{item.officialEmail}</div>
                      </div>
                    ) : (
                      <span className="text-slate-400 italic">Not created yet</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                        CONVERSION_BADGE[item.conversionStatus] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {CONVERSION_LABEL[item.conversionStatus] || item.conversionStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openConversionForm(item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        item.conversionStatus === 'PENDING_ACCOUNT_CREATION'
                          ? 'bg-brand-600 hover:bg-brand-700 text-white'
                          : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {item.conversionStatus === 'PENDING_ACCOUNT_CREATION' ? 'Convert to Employee' : 'View Details'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollableTableWrapper>
      )}

      {/* Add Selected Candidate from Candidate Module Modal */}
      {addCandidateModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" onClick={() => setAddCandidateModalOpen(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[85vh] flex flex-col shadow-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Add Selected Candidate from Candidate Module</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select an eligible candidate (Selected / Offer Accepted) to initiate employee conversion and onboarding.
                </p>
              </div>
              <button type="button" onClick={() => setAddCandidateModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4 border-b border-slate-100 bg-slate-50">
              <input
                value={eligibleSearch}
                onChange={(e) => setEligibleSearch(e.target.value)}
                placeholder="Search by candidate name, email, position, or department..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {loadingEligible ? (
                <div className="py-10 text-center text-xs text-slate-500">Loading eligible candidates...</div>
              ) : (
                (() => {
                  const q = eligibleSearch.trim().toLowerCase();
                  const filteredEligible = eligibleCandidates.filter((c) => {
                    if (!q) return true;
                    return (
                      c.fullName.toLowerCase().includes(q) ||
                      c.email.toLowerCase().includes(q) ||
                      (c.appliedPosition || '').toLowerCase().includes(q) ||
                      (c.departmentName || '').toLowerCase().includes(q)
                    );
                  });
                  if (filteredEligible.length === 0) {
                    return (
                      <div className="py-10 text-center text-xs text-slate-500">
                        No eligible selected candidates found in the Candidate Module. Mark a candidate&apos;s recruitment status as &ldquo;Selected&rdquo; or &ldquo;Offer Accepted&rdquo; first.
                      </div>
                    );
                  }
                  return filteredEligible.map((cand) => (
                    <div key={cand.candidateId} className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900">{cand.fullName}</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                            {cand.recruitmentStatus || 'Selected'}
                          </span>
                          {cand.alreadyConverted && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                              Already Converted
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{cand.email}{cand.phone ? ` · ${cand.phone}` : ''}</div>
                        <div className="text-xs text-slate-600">
                          Position: <strong>{cand.appliedPosition || 'Not specified'}</strong>
                          {cand.departmentName ? ` · Dept: ${cand.departmentName}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={cand.alreadyConverted}
                        onClick={() => selectDirectCandidate(cand)}
                        className="shrink-0 px-3.5 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        {cand.alreadyConverted ? 'Converted' : 'Select & Convert'}
                      </button>
                    </div>
                  ));
                })()
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

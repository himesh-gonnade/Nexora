import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  GraduationCap,
  IdCard,
  KeyRound,
  Lock,
  Mail,
  Pencil,
  Save,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { authApi } from '../../api/authApi';
import { platformApi } from '../../api/platformApi';
import { ChangePasswordCard } from '../common/ChangePasswordCard';
import { useAuth } from '../../context/AuthContext';
import type {
  OnboardingFormFieldResponse,
  SelfServiceOnboarding,
} from '../../types/platform';
import { formatStatusLabel, getStatusBadgeClass } from '../onboarding/onboardingUtils';

interface Props {
  hasPerm?: (code: string) => boolean;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export const PROFILE_SECTION_NAMES = new Set([
  'personal information',
  'address details',
  'emergency contact',
  'educational details',
  'previous employment details',
]);

export function isProfileSection(sectionName?: string): boolean {
  return Boolean(sectionName && PROFILE_SECTION_NAMES.has(sectionName.trim().toLowerCase()));
}

const PERSONAL_SECTIONS = new Set([
  'personal information',
  'address details',
  'emergency contact',
]);

export const EmployeeProfilePanel: React.FC<Props> = ({ hasPerm, onNotify }) => {
  const { user, refreshProfile } = useAuth();
  const [items, setItems] = useState<SelfServiceOnboarding[]>([]);
  const [formResponses, setFormResponses] = useState<OnboardingFormFieldResponse[]>([]);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [savedSnapshot, setSavedSnapshot] = useState<Record<string, string>>({});
  const [basicInfo, setBasicInfo] = useState({ fullName: '', phone: '' });
  const [savedBasicInfo, setSavedBasicInfo] = useState({ fullName: '', phone: '' });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.getMyOnboardings().catch(() => [] as SelfServiceOnboarding[]);
      setItems(res);
      const initialBasic = {
        fullName: user?.fullName || '',
        phone: user?.phone || '',
      };
      setBasicInfo(initialBasic);
      setSavedBasicInfo(initialBasic);

      if (res[0]) {
        const responses = await platformApi.getOnboardingFormResponses(res[0].record.id).catch(() => []);
        setFormResponses(responses);
        const valMap: Record<string, string> = {};
        responses.forEach((r) => {
          valMap[r.fieldKey] = r.value || '';
        });

        // Backfill from existing profile record if form response is empty
        const prof = res[0].profile;
        if (prof) {
          if (!valMap['full_name'] && res[0].record.candidateName) valMap['full_name'] = res[0].record.candidateName;
          if (!valMap['contact_number'] && prof.phone) valMap['contact_number'] = prof.phone;
          if (!valMap['personal_email'] && prof.personalEmail) valMap['personal_email'] = prof.personalEmail;
          if (!valMap['date_of_birth'] && prof.dateOfBirth) valMap['date_of_birth'] = prof.dateOfBirth;
          if (!valMap['blood_group'] && prof.bloodGroup) valMap['blood_group'] = prof.bloodGroup;
          if (!valMap['current_address'] && prof.address) valMap['current_address'] = prof.address;
          if (!valMap['emergency_contact_name'] && prof.emergencyContactName) valMap['emergency_contact_name'] = prof.emergencyContactName;
          if (!valMap['emergency_contact_phone'] && prof.emergencyContactPhone) valMap['emergency_contact_phone'] = prof.emergencyContactPhone;
        }
        setFormValues(valMap);
        setSavedSnapshot(valMap);
      } else {
        setFormResponses([]);
        setFormValues({});
        setSavedSnapshot({});
      }
    } catch {
      onNotify('error', 'Failed to load your profile');
    } finally {
      setLoading(false);
    }
  }, [onNotify, user?.fullName, user?.phone]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = items[0];
  const rec = current?.record;
  const prof = current?.profile;

  const canHrEdit = Boolean(hasPerm?.('onboarding.hires.edit') || hasPerm?.('company.users.manage'));
  const isHrLocked = Boolean(
    rec && (rec.status === 'COMPLETED' || rec.status === 'CANCELLED') && !canHrEdit
  );

  // Fields remain locked until the user explicitly clicks "Edit Profile"
  const fieldsDisabled = isHrLocked || !isEditing;

  const personalSections = useMemo(() => {
    const grouped = new Map<string, OnboardingFormFieldResponse[]>();
    formResponses
      .filter((f) => PERSONAL_SECTIONS.has(f.sectionName.trim().toLowerCase()))
      .forEach((f) => {
        const list = grouped.get(f.sectionName) || [];
        list.push(f);
        grouped.set(f.sectionName, list);
      });
    return Array.from(grouped.entries());
  }, [formResponses]);

  const educationalFields = useMemo(
    () => formResponses.filter((f) => f.sectionName.trim().toLowerCase() === 'educational details'),
    [formResponses]
  );

  const previousEmploymentFields = useMemo(
    () => formResponses.filter((f) => f.sectionName.trim().toLowerCase() === 'previous employment details'),
    [formResponses]
  );

  const setFieldValue = (fieldKey: string, val: string) => {
    setFormValues((prev) => ({ ...prev, [fieldKey]: val }));
    setFormErrors((prev) => {
      if (!prev[fieldKey]) return prev;
      const next = { ...prev };
      delete next[fieldKey];
      return next;
    });
  };

  const handleCancelEdit = () => {
    setFormValues(savedSnapshot);
    setBasicInfo(savedBasicInfo);
    setFormErrors({});
    setIsEditing(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fieldsDisabled) return;

    if (rec && formResponses.length > 0) {
      const allProfileFields = [
        ...personalSections.flatMap(([, f]) => f),
        ...educationalFields,
        ...previousEmploymentFields,
      ];
      const errors: Record<string, string> = {};
      allProfileFields.forEach((f) => {
        const rawVal = (formValues[f.fieldKey] || '').trim();
        if (f.mandatory && !rawVal) {
          errors[f.fieldKey] = `${f.fieldLabel} is required`;
        } else if (rawVal && (f.fieldType === 'DATE' || f.fieldKey === 'date_of_birth')) {
          const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(rawVal);
          const year = match ? Number(match[1]) : 0;
          const parsed = match ? new Date(`${rawVal}T00:00:00Z`) : null;
          if (!match || year < 1900 || year > 2100 || !parsed || Number.isNaN(parsed.getTime())) {
            errors[f.fieldKey] = `${f.fieldLabel} must be a valid date (YYYY-MM-DD)`;
          }
        }
      });
      if (Object.keys(errors).length > 0) {
        setFormErrors(errors);
        onNotify('error', Object.values(errors)[0] || 'Please fill in all required profile fields');
        return;
      }

      const rawDob = (formValues['date_of_birth'] || prof?.dateOfBirth || '').trim();
      const validDob = /^\d{4}-\d{2}-\d{2}$/.test(rawDob) ? rawDob : undefined;

      setSaving(true);
      try {
        const payload = allProfileFields.map((f) => ({
          fieldKey: f.fieldKey,
          value: formValues[f.fieldKey] ?? '',
        }));
        await platformApi.saveOnboardingFormResponses(rec.id, payload);
        await platformApi.updateMyOnboardingProfile(rec.id, {
          phone: formValues['contact_number'] || prof?.phone || undefined,
          personalEmail: formValues['personal_email'] || prof?.personalEmail || undefined,
          dateOfBirth: validDob,
          address: formValues['current_address'] || prof?.address || undefined,
          emergencyContactName: formValues['emergency_contact_name'] || prof?.emergencyContactName || undefined,
          emergencyContactPhone: formValues['emergency_contact_phone'] || prof?.emergencyContactPhone || undefined,
          bloodGroup: formValues['blood_group'] || prof?.bloodGroup || undefined,
        });
        if (formValues['full_name']?.trim() || formValues['contact_number'] !== undefined) {
          await authApi.updateMe({
            fullName: formValues['full_name']?.trim() || undefined,
            phone: formValues['contact_number'] ?? undefined,
          }).catch(() => {});
          await refreshProfile().catch(() => {});
        }
        setSavedSnapshot({ ...formValues });
        setIsEditing(false);
        onNotify('success', 'Profile updated and locked');
        await load();
      } catch (err: unknown) {
        const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
        onNotify('error', msg || 'Failed to save profile information');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Fallback for HR / Company Users without an onboarding record
    if (!basicInfo.fullName.trim()) {
      onNotify('error', 'Full Name is required');
      return;
    }
    setSaving(true);
    try {
      const updated = await authApi.updateMe({
        fullName: basicInfo.fullName.trim(),
        phone: basicInfo.phone.trim(),
      });
      await refreshProfile().catch(() => {});
      const nextBasic = { fullName: updated.fullName, phone: updated.phone || '' };
      setBasicInfo(nextBasic);
      setSavedBasicInfo(nextBasic);
      setIsEditing(false);
      onNotify('success', 'Profile updated and locked');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      onNotify('error', msg || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const renderField = (f: OnboardingFormFieldResponse) => {
    const val = formValues[f.fieldKey] || '';
    const isSameAddrChecked = formValues['same_as_current_address'] === 'true';
    const isPermAddrDisabled = f.fieldKey === 'permanent_address' && isSameAddrChecked;
    const disabled = fieldsDisabled || isPermAddrDisabled;
    const err = formErrors[f.fieldKey];
    const inputErrClass = err ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-300';

    return (
      <div key={f.fieldKey} className={f.fieldType === 'TEXTAREA' || f.fieldType === 'CHECKBOX' ? 'md:col-span-2' : ''}>
        <label htmlFor={`profile-field-${f.fieldKey}`} className="block font-semibold text-slate-700 mb-1.5">
          {f.fieldLabel}{' '}
          {f.mandatory ? (
            <span className="text-rose-500">*</span>
          ) : (
            <span className="text-slate-400 font-normal">(Optional)</span>
          )}
        </label>
        {f.fieldType === 'TEXTAREA' ? (
          <textarea
            id={`profile-field-${f.fieldKey}`}
            rows={2}
            disabled={disabled}
            value={isPermAddrDisabled ? formValues['current_address'] || '' : val}
            placeholder={f.placeholder || `Enter ${f.fieldLabel.toLowerCase()}`}
            onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-700 ${inputErrClass}`}
          />
        ) : f.fieldType === 'DROPDOWN' ? (
          <select
            id={`profile-field-${f.fieldKey}`}
            disabled={disabled}
            value={val}
            onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
            className={`w-full rounded-lg border px-3 py-2 text-xs bg-white disabled:bg-slate-100 disabled:text-slate-700 ${inputErrClass}`}
          >
            <option value="">-- Select {f.fieldLabel} --</option>
            {f.options.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        ) : f.fieldType === 'CHECKBOX' ? (
          <label className="inline-flex items-center gap-2 text-xs pt-1 cursor-pointer">
            <input
              id={`profile-field-${f.fieldKey}`}
              type="checkbox"
              disabled={fieldsDisabled}
              checked={val === 'true'}
              onChange={(e) => {
                const checked = e.target.checked;
                setFormValues((p) => {
                  const next = { ...p, [f.fieldKey]: String(checked) };
                  if (f.fieldKey === 'same_as_current_address' && checked) {
                    next['permanent_address'] = p['current_address'] || '';
                  }
                  return next;
                });
              }}
            />
            <span className="text-slate-700">{f.placeholder || f.fieldLabel}</span>
          </label>
        ) : (
          <input
            id={`profile-field-${f.fieldKey}`}
            type={
              f.fieldType === 'DATE'
                ? 'date'
                : f.fieldType === 'NUMBER'
                  ? 'number'
                  : f.fieldType === 'EMAIL'
                    ? 'email'
                    : f.fieldType === 'PHONE'
                      ? 'tel'
                      : 'text'
            }
            disabled={disabled}
            min={f.fieldType === 'DATE' ? '1900-01-01' : undefined}
            max={f.fieldType === 'DATE' ? '2100-12-31' : undefined}
            value={val}
            placeholder={f.placeholder || `Enter ${f.fieldLabel.toLowerCase()}`}
            onChange={(e) => setFieldValue(f.fieldKey, e.target.value)}
            className={`w-full rounded-lg border bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-700 ${inputErrClass}`}
          />
        )}
        {err && <p className="mt-1 text-[11px] font-medium text-rose-600">{err}</p>}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Loading your profile...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 sm:p-7 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-xl font-bold shrink-0">
            {(rec?.candidateName || user?.fullName || 'E').charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold">{rec?.candidateName || user?.fullName || 'Employee Profile'}</h2>
              {rec?.status && (
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${getStatusBadgeClass(rec.status)}`}>
                  {formatStatusLabel(rec.status)}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300 mt-1">
              <span className="inline-flex items-center gap-1">
                <Mail className="h-3.5 w-3.5 text-indigo-300" />
                {rec?.candidateEmail || user?.email}
              </span>
              {rec?.employeeId && (
                <span className="inline-flex items-center gap-1 font-mono bg-white/10 px-2 py-0.5 rounded">
                  <IdCard className="h-3.5 w-3.5 text-indigo-300" />
                  {rec.employeeId}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          {isHrLocked ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-100 font-medium">
              <Lock className="h-3.5 w-3.5" /> HR Verified · Locked
            </span>
          ) : !isEditing ? (
            <>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/15 text-slate-200 font-medium">
                <Lock className="h-3.5 w-3.5" /> Locked
              </span>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold shadow-sm"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit Profile
              </button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-emerald-100 font-medium">
              <CheckCircle2 className="h-3.5 w-3.5" /> Editing Mode
            </span>
          )}
          <button
            type="button"
            onClick={() => setChangePasswordOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold shadow-sm"
          >
            <KeyRound className="h-3.5 w-3.5" /> Change Password
          </button>
        </div>
      </div>

      {/* Section 1: Employee Information (Official Details) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Building2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Employee Information</h3>
              <p className="text-[11px] text-slate-500">Official organization &amp; employment details managed by HR</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" /> Official Record
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Full Name</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.candidateName || user?.fullName || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Official Email</div>
            <div className="font-semibold text-slate-900 mt-0.5 truncate">{rec?.candidateEmail || user?.email || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Employee ID</div>
            <div className="font-semibold font-mono text-slate-900 mt-0.5">{rec?.employeeId || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Department</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.departmentName || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Designation / Role</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.positionTitle || user?.roles?.join(', ') || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Status</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.status ? formatStatusLabel(rec.status) : 'Active'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500 flex items-center gap-1"><Calendar className="h-3 w-3" /> Joining Date</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.startDate || '—'}</div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3">
            <div className="text-slate-500">Reporting Manager</div>
            <div className="font-semibold text-slate-900 mt-0.5">{rec?.reportingManagerName || '—'}</div>
          </div>
        </div>
      </div>

      {/* Sections 2, 3, 4: Personal, Educational, Previous Employment */}
      <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-6">
        {isHrLocked && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-800 flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            <span>
              Your profile details have been verified and locked following onboarding completion. Contact HR if you need any updates approved.
            </span>
          </div>
        )}

        {rec && personalSections.length > 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Personal Information</h3>
                  <p className="text-[11px] text-slate-500">Contact details, residential addresses, and emergency contact</p>
                </div>
              </div>
              {!isEditing && !isHrLocked && (
                <span className="text-[11px] text-slate-500">Click &ldquo;Edit Profile&rdquo; above to modify</span>
              )}
            </div>

            <div className="space-y-5">
              {personalSections.map(([sectionName, fields]) => (
                <div key={sectionName} className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-700 border-b border-slate-200 pb-2">
                    {sectionName}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {fields.map(renderField)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                  <User className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Personal Information</h3>
                  <p className="text-[11px] text-slate-500">Manage your personal name and contact number</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  required
                  disabled={fieldsDisabled}
                  value={basicInfo.fullName}
                  onChange={(e) => setBasicInfo((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-700"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Contact Number</label>
                <input
                  type="tel"
                  disabled={fieldsDisabled}
                  value={basicInfo.phone}
                  onChange={(e) => setBasicInfo((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Enter contact number"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs disabled:bg-slate-100 disabled:text-slate-700"
                />
              </div>
            </div>
          </div>
        )}

        {educationalFields.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="h-8 w-8 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Educational Details</h3>
                <p className="text-[11px] text-slate-500">Academic qualifications and institution details</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {educationalFields.map(renderField)}
            </div>
          </div>
        )}

        {previousEmploymentFields.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Briefcase className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Previous Employment Details</h3>
                <p className="text-[11px] text-slate-500">Prior work experience and employment history</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              {previousEmploymentFields.map(renderField)}
            </div>
          </div>
        )}

        {isEditing && !isHrLocked && (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleCancelEdit}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
            >
              <X className="h-3.5 w-3.5" /> Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving Profile...' : 'Save Profile Changes'}
            </button>
          </div>
        )}
      </form>

      {/* Account Security Section inside Profile */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">Account Security</h3>
            <p className="text-xs text-slate-500">Keep your Nexora account secure by updating your password regularly.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setChangePasswordOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm shrink-0"
        >
          <KeyRound className="h-3.5 w-3.5" /> Change Password
        </button>
      </div>

      {changePasswordOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setChangePasswordOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Change Password</h3>
                <p className="text-xs text-slate-500">{rec?.candidateEmail || user?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setChangePasswordOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ChangePasswordCard
              compact
              onCancel={() => setChangePasswordOpen(false)}
              onSuccess={(msg) => {
                setChangePasswordOpen(false);
                onNotify('success', msg);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

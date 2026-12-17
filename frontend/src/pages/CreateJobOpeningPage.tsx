import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Briefcase, ListChecks, Plus, X, Send, Save, ChevronDown, ChevronUp, GitBranch } from 'lucide-react';
import { AppShell, type NavItem, type ToastMessage } from '../components/AppShell';
import { RichTextEditor } from '../components/common/RichTextEditor';
import { NumericInput } from '../components/common/NumericInput';
import { JobFormBuilder } from '../components/JobFormBuilder';
import { DEFAULT_PIPELINE_STAGES, PipelineBuilder } from '../components/PipelineBuilder';
import { platformApi } from '../api/platformApi';
import { useAuth } from '../context/AuthContext';
import { formatSalaryRangeDisplay, getCurrencySymbol, isRichTextEmpty, type SalaryFrequency } from '../utils/currency';
import { buildHrNavItems } from '../utils/hrNavigation';
import type {
  ApplicationFormField,
  CompanyModule,
  Department,
  EmploymentType,
  JobStatus,
  PipelineStageConfig,
} from '../types/platform';

const DEFAULT_APPLICATION_FIELDS: ApplicationFormField[] = [
  {
    key: 'full_name',
    label: 'Full Name',
    type: 'text',
    required: true,
    placeholder: 'Enter your full legal name',
  },
  {
    key: 'email',
    label: 'Email Address',
    type: 'email',
    required: true,
    placeholder: 'you@example.com',
  },
  {
    key: 'phone',
    label: 'Phone Number',
    type: 'text',
    required: true,
    placeholder: '+1 (555) 000-0000',
  },
  {
    key: 'resume',
    label: 'Resume Upload',
    type: 'file',
    required: true,
    description: 'PDF, DOC, or DOCX resume document',
  },
  {
    key: 'education',
    label: 'Educational Details',
    type: 'textarea',
    required: true,
    placeholder: 'Degree, Institution, Graduation Year, GPA/Grade',
  },
  {
    key: 'skills',
    label: 'Technical Skills',
    type: 'text',
    required: true,
    placeholder: 'e.g. Java, Spring Boot, React, PostgreSQL',
  },
  {
    key: 'previous_role',
    label: 'Previous Role / Designation',
    type: 'text',
    required: false,
    placeholder: 'e.g. Software Engineer II at Acme Corp',
  },
  {
    key: 'current_ctc',
    label: 'Current CTC',
    type: 'text',
    required: false,
    placeholder: 'e.g. 12 LPA / $110,000 per annum',
  },
  {
    key: 'expected_ctc',
    label: 'Expected CTC',
    type: 'text',
    required: true,
    placeholder: 'e.g. 16 LPA / $135,000 per annum',
  },
  {
    key: 'notice_period',
    label: 'Notice Period / Availability',
    type: 'text',
    required: true,
    placeholder: 'e.g. Immediate, 15 days, 30 days, 60 days',
  },
];

export const CreateJobOpeningPage: React.FC = () => {
  const { jobId } = useParams<{ jobId: string }>();
  const isEditMode = Boolean(jobId);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [companyModules, setCompanyModules] = useState<CompanyModule[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);

  // Section A: Job Information
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('Remote');
  const [employmentType, setEmploymentType] = useState<EmploymentType>('FULL_TIME');
  const [departmentId, setDepartmentId] = useState('');
  const [salaryRange, setSalaryRange] = useState('');
  const [salaryMin, setSalaryMin] = useState('');
  const [salaryMax, setSalaryMax] = useState('');
  const [salaryCurrency, setSalaryCurrency] = useState('INR');
  const [salaryFrequency, setSalaryFrequency] = useState<SalaryFrequency>('YEARLY');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [educationalQualifications, setEducationalQualifications] = useState('');
  const [experienceRequirements, setExperienceRequirements] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [requirements, setRequirements] = useState('');
  const [applicationDeadline, setApplicationDeadline] = useState('');
  const [vacancies, setVacancies] = useState<number>(1);

  // Validation errors
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Section B: Candidate Application Form Configuration
  const [showApplicationFormConfig, setShowApplicationFormConfig] = useState(false);
  const [applicationFormFields, setApplicationFormFields] = useState<ApplicationFormField[]>(
    DEFAULT_APPLICATION_FIELDS
  );

  // Selection Process Pipeline
  const [showPipelineConfig, setShowPipelineConfig] = useState(false);
  const [pipelineStages, setPipelineStages] = useState<PipelineStageConfig[]>(
    DEFAULT_PIPELINE_STAGES
  );

  const perms = useMemo(() => new Set(user?.permissions || []), [user]);
  const hasPerm = useCallback((code: string) => perms.has(code), [perms]);

  const enabledModules = useMemo(() => {
    const map = new Map<string, CompanyModule>();
    companyModules.filter((m) => m.enabled).forEach((m) => map.set(m.moduleCode, m));
    return map;
  }, [companyModules]);

  const navItems: NavItem[] = useMemo(
    () => buildHrNavItems(enabledModules, hasPerm),
    [enabledModules, hasPerm]
  );

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const mods = await platformApi.listOwnCompanyModules();
        setCompanyModules(mods);
      } catch {
        // ignore
      }
      try {
        const depts = await platformApi.listDepartments();
        setDepartments(depts.filter((d) => d.active));
      } catch {
        // user may not have department view permission
      }
      if (jobId) {
        setLoadingInitial(true);
        try {
          const existing = await platformApi.getCompanyJob(jobId);
          setTitle(existing.title || '');
          setDescription(existing.description || '');
          setLocation(existing.location || '');
          setEmploymentType(existing.employmentType);
          setDepartmentId(existing.departmentId || '');
          setSalaryRange(existing.salaryRange || '');
          setSalaryMin(existing.salaryMin != null ? String(existing.salaryMin) : '');
          setSalaryMax(existing.salaryMax != null ? String(existing.salaryMax) : '');
          setSalaryCurrency(existing.salaryCurrency || 'INR');
          setSalaryFrequency(existing.salaryFrequency || 'YEARLY');
          setSkills(
            existing.requiredSkills
              ? existing.requiredSkills.split(',').map((s) => s.trim()).filter(Boolean)
              : []
          );
          setEducationalQualifications(existing.educationalQualifications || '');
          setExperienceRequirements(existing.experienceRequirements || '');
          setResponsibilities(existing.responsibilities || '');
          setRequirements(existing.requirements || '');
          setApplicationDeadline(existing.applicationDeadline || '');
          setVacancies(existing.vacancies ?? 1);
          setApplicationFormFields(existing.applicationFormFields || []);
          setPipelineStages(
            existing.pipelineStages && existing.pipelineStages.length > 0
              ? existing.pipelineStages
              : DEFAULT_PIPELINE_STAGES
          );
        } catch {
          setToast({ type: 'error', text: 'Failed to load job opening for editing.' });
        } finally {
          setLoadingInitial(false);
        }
      }
    };
    void loadMeta();
  }, [jobId]);

  const handleNavChange = (tabId: string) => {
    if (tabId === 'dashboard') {
      navigate('/dashboard/hr');
    } else {
      navigate(`/dashboard/hr?tab=${encodeURIComponent(tabId)}`);
    }
  };

  const addSkillsFromInput = () => {
    const raw = skillInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (raw.length === 0) return;
    const next = [...skills];
    for (const item of raw) {
      if (!next.some((existing) => existing.toLowerCase() === item.toLowerCase())) {
        next.push(item);
      }
    }
    setSkills(next);
    setSkillInput('');
  };

  const removeSkill = (skillToRemove: string) => {
    setSkills(skills.filter((s) => s !== skillToRemove));
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (!title.trim()) nextErrors.title = 'Job title is required.';
    if (isRichTextEmpty(description)) nextErrors.description = 'Job description is required.';
    if (!location.trim()) nextErrors.location = 'Job location is required.';
    if (vacancies < 1 || Number.isNaN(vacancies)) {
      nextErrors.vacancies = 'Number of vacancies must be at least 1.';
    }
    const minNum = salaryMin.trim() ? Number(salaryMin) : undefined;
    const maxNum = salaryMax.trim() ? Number(salaryMax) : undefined;
    if (minNum != null && (Number.isNaN(minNum) || minNum < 0)) {
      nextErrors.salary = 'Minimum salary must be a valid non-negative number.';
    } else if (maxNum != null && (Number.isNaN(maxNum) || maxNum < 0)) {
      nextErrors.salary = 'Maximum salary must be a valid non-negative number.';
    } else if (minNum != null && maxNum != null && minNum > maxNum) {
      nextErrors.salary = 'Minimum salary cannot exceed maximum salary.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitJob = async (targetStatus: JobStatus) => {
    if (!validate()) {
      setToast({ type: 'error', text: 'Please fill in all required job information fields.' });
      return;
    }

    // Include any un-committed text in skillInput
    const finalSkills = [...skills];
    if (skillInput.trim()) {
      for (const s of skillInput.split(',').map((x) => x.trim()).filter(Boolean)) {
        if (!finalSkills.some((e) => e.toLowerCase() === s.toLowerCase())) {
          finalSkills.push(s);
        }
      }
    }

    const minNum = salaryMin.trim() ? Number(salaryMin) : undefined;
    const maxNum = salaryMax.trim() ? Number(salaryMax) : undefined;

    setSubmitting(true);
    setToast(null);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        employmentType,
        departmentId: departmentId || undefined,
        salaryRange: salaryRange.trim() || undefined,
        salaryMin: minNum,
        salaryMax: maxNum,
        salaryCurrency,
        salaryFrequency,
        requiredSkills: finalSkills.length > 0 ? finalSkills.join(', ') : undefined,
        educationalQualifications: educationalQualifications.trim() || undefined,
        experienceRequirements: experienceRequirements.trim() || undefined,
        responsibilities: responsibilities.trim() || undefined,
        requirements: requirements.trim() || undefined,
        applicationDeadline: applicationDeadline || undefined,
        vacancies,
        applicationFormFields,
        pipelineStages,
      };

      if (isEditMode && jobId) {
        await platformApi.updateJob(jobId, payload);
        navigate(`/dashboard/hr/jobs/${jobId}`, { replace: true });
      } else {
        await platformApi.createJob({
          ...payload,
          status: targetStatus,
        });
        navigate('/dashboard/hr?tab=hiring.jobs', {
          replace: true,
        });
      }
    } catch {
      setToast({
        type: 'error',
        text: isEditMode
          ? 'Failed to update job opening. Please verify your inputs and permissions.'
          : 'Failed to create job opening. Please verify your inputs and permissions.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const backTarget = isEditMode && jobId ? `/dashboard/hr/jobs/${jobId}` : '/dashboard/hr?tab=hiring.jobs';

  return (
    <AppShell
      title={isEditMode ? 'Update Job Opening' : 'Create Job Opening'}
      subtitle={`Role: ${user?.roles.join(', ') || 'Member'} · Hiring & Recruitment`}
      navItems={navItems}
      activeTab="hiring.jobs"
      onTabChange={handleNavChange}
      toast={toast}
      onDismissToast={() => setToast(null)}
    >
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Back Navigation */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate(backTarget)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-lg px-3 py-2 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isEditMode ? 'Back to Job Details' : 'Back to Job Openings'}
          </button>
        </div>

        {loadingInitial ? (
          <div className="bg-white rounded-xl border border-slate-200 p-8 space-y-4 animate-pulse">
            <div className="h-6 w-48 bg-slate-200 rounded" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="h-10 bg-slate-100 rounded-lg" />
              <div className="h-10 bg-slate-100 rounded-lg" />
              <div className="h-10 bg-slate-100 rounded-lg" />
              <div className="h-10 bg-slate-100 rounded-lg" />
            </div>
            <div className="h-28 bg-slate-100 rounded-lg" />
          </div>
        ) : (
          <>

        {/* Section A: Job Information */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-brand-600" /> Section A: Job Information
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Define role details, compensation, qualifications, and posting timeline.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Job Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (errors.title) setErrors({ ...errors, title: '' });
                }}
                placeholder="e.g. Senior Backend Engineer"
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  errors.title ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {errors.title && <p className="text-xs text-red-600 mt-1">{errors.title}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Job Location <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  if (errors.location) setErrors({ ...errors, location: '' });
                }}
                placeholder="e.g. Remote, Bengaluru, New York (Hybrid)"
                className={`w-full rounded-lg border px-3 py-2 text-sm ${
                  errors.location ? 'border-red-400' : 'border-slate-300'
                }`}
              />
              {errors.location && <p className="text-xs text-red-600 mt-1">{errors.location}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Employment Type <span className="text-red-500">*</span>
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as EmploymentType)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="FULL_TIME">Full-time</option>
                <option value="PART_TIME">Part-time</option>
                <option value="CONTRACT">Contract</option>
                <option value="INTERNSHIP">Internship</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Salary / Compensation ({getCurrencySymbol(salaryCurrency)} {salaryCurrency})
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                    {getCurrencySymbol(salaryCurrency)}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={salaryMin}
                    onChange={(e) => {
                      setSalaryMin(e.target.value);
                      if (errors.salary) setErrors({ ...errors, salary: '' });
                    }}
                    placeholder="Min (e.g. 25000)"
                    className={`w-full rounded-lg border pl-7 pr-3 py-2 text-sm ${errors.salary ? 'border-red-400' : 'border-slate-300'}`}
                  />
                </div>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                    {getCurrencySymbol(salaryCurrency)}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={salaryMax}
                    onChange={(e) => {
                      setSalaryMax(e.target.value);
                      if (errors.salary) setErrors({ ...errors, salary: '' });
                    }}
                    placeholder="Max (e.g. 30000)"
                    className={`w-full rounded-lg border pl-7 pr-3 py-2 text-sm ${errors.salary ? 'border-red-400' : 'border-slate-300'}`}
                  />
                </div>
                <select
                  value={salaryFrequency}
                  onChange={(e) => setSalaryFrequency(e.target.value as SalaryFrequency)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="HOURLY">Hourly</option>
                  <option value="DAILY">Daily</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                </select>
                <select
                  value={salaryCurrency}
                  onChange={(e) => setSalaryCurrency(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              {(salaryMin || salaryMax) && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Display preview:{' '}
                  <strong className="text-slate-700">
                    {formatSalaryRangeDisplay({
                      salaryMin: salaryMin ? Number(salaryMin) : undefined,
                      salaryMax: salaryMax ? Number(salaryMax) : undefined,
                      salaryCurrency,
                      salaryFrequency,
                    })}
                  </strong>
                </p>
              )}
              {!salaryMin && !salaryMax && salaryRange && (
                <p className="text-[11px] text-amber-700 mt-1">
                  Legacy salary text: <strong>{salaryRange}</strong> (enter numeric Min/Max above to convert to structured {salaryCurrency})
                </p>
              )}
              {errors.salary && <p className="text-xs text-red-600 mt-1">{errors.salary}</p>}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Minimum Experience
              </label>
              <input
                type="text"
                value={experienceRequirements}
                onChange={(e) => setExperienceRequirements(e.target.value)}
                placeholder="e.g. 3-5 years of experience"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Educational Qualifications
              </label>
              <input
                type="text"
                value={educationalQualifications}
                onChange={(e) => setEducationalQualifications(e.target.value)}
                placeholder="e.g. Bachelor's degree in Computer Science or related field"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Application Deadline
              </label>
              <input
                type="date"
                value={applicationDeadline}
                onChange={(e) => setApplicationDeadline(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Number of Vacancies
                </label>
                <NumericInput
                  min={1}
                  value={vacancies}
                  onChangeValue={(num) => setVacancies(num ?? 1)}
                  placeholder="1"
                  className={`w-full rounded-lg border px-3 py-2 text-sm ${
                    errors.vacancies ? 'border-red-400' : 'border-slate-300'
                  }`}
                />
                {errors.vacancies && <p className="text-xs text-red-600 mt-1">{errors.vacancies}</p>}
              </div>

              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Department</label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="">Select Department</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Required Skills Multi-Tag Input */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Required Skills</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSkillsFromInput();
                  }
                }}
                placeholder="Type skill(s) separated by commas and press Enter or Add (e.g. React, TypeScript, Java)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={addSkillsFromInput}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
            {skills.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-brand-50 text-brand-700 border border-brand-200 text-xs font-medium"
                  >
                    {skill}
                    <button
                      type="button"
                      onClick={() => removeSkill(skill)}
                      className="text-brand-500 hover:text-brand-800"
                      title={`Remove ${skill}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Rich Text Editors: Description, Responsibilities, Additional Requirements */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Job Description <span className="text-red-500">*</span>
            </label>
            <RichTextEditor
              value={description}
              onChange={(html) => {
                setDescription(html);
                if (errors.description) setErrors({ ...errors, description: '' });
              }}
              placeholder="Provide a comprehensive overview of the role, team, and mission..."
              error={Boolean(errors.description)}
            />
            {errors.description && <p className="text-xs text-red-600 mt-1">{errors.description}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Job Responsibilities
            </label>
            <RichTextEditor
              value={responsibilities}
              onChange={setResponsibilities}
              placeholder="List the core day-to-day responsibilities and deliverables..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Additional Requirements (optional)
            </label>
            <RichTextEditor
              value={requirements}
              onChange={setRequirements}
              placeholder="Any other preferred qualifications, certifications, or work authorization notes..."
            />
          </div>
        </section>

        {/* Section B: Candidate Application Form Configuration */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className={`flex flex-wrap items-center justify-between gap-3 ${showApplicationFormConfig ? 'border-b border-slate-100 pb-3' : ''}`}>
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-brand-600" /> Section B: Candidate Application Form Configuration
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Customize the fields and questions candidates must submit ({applicationFormFields.length} fields configured).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowApplicationFormConfig((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              {showApplicationFormConfig ? (
                <>
                  <ChevronUp className="h-4 w-4" /> Hide Application Form
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" /> Configure Application Form
                </>
              )}
            </button>
          </div>

          {showApplicationFormConfig && (
            <JobFormBuilder fields={applicationFormFields} onChange={setApplicationFormFields} />
          )}
        </section>

        {/* Section C: Selection Process Pipeline */}
        <section className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
          <div className={`flex flex-wrap items-center justify-between gap-3 ${showPipelineConfig ? 'border-b border-slate-100 pb-3' : ''}`}>
            <div>
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-brand-600" /> Selection Process Pipeline
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure interview rounds and hiring stages ({pipelineStages.length} stages configured).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPipelineConfig((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              {showPipelineConfig ? (
                <>
                  <ChevronUp className="h-4 w-4" /> Hide Selection Pipeline
                </>
              ) : (
                <>
                  <ChevronDown className="h-4 w-4" /> Configure Selection Pipeline
                </>
              )}
            </button>
          </div>

          {showPipelineConfig && (
            <PipelineBuilder stages={pipelineStages} onChange={setPipelineStages} />
          )}
        </section>

        {/* Form Actions */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => navigate(backTarget)}
            className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
          >
            Cancel / Back
          </button>

          {isEditMode ? (
            <button
              type="button"
              disabled={submitting}
              onClick={() => void submitJob('PUBLISHED')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition"
            >
              <Save className="h-3.5 w-3.5" />
              {submitting ? 'Updating...' : 'Update Job Opening'}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitJob('DRAFT')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 disabled:opacity-50 transition"
              >
                <Save className="h-3.5 w-3.5" />
                Save as Draft
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitJob('PUBLISHED')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition"
              >
                <Send className="h-3.5 w-3.5" />
                {submitting ? 'Publishing...' : 'Create / Publish Job Opening'}
              </button>
            </div>
          )}
        </div>
          </>
        )}
      </div>
    </AppShell>
  );
};

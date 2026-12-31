import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, resolveDashboardRoute, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';

const RegisterCandidatePage = lazy(() =>
  import('./pages/RegisterCandidatePage').then((m) => ({ default: m.RegisterCandidatePage }))
);
const CompanySelectPage = lazy(() =>
  import('./pages/CompanySelectPage').then((m) => ({ default: m.CompanySelectPage }))
);
const SuperAdminDashboard = lazy(() =>
  import('./pages/SuperAdminDashboard').then((m) => ({ default: m.SuperAdminDashboard }))
);
const CompanyAdminDashboard = lazy(() =>
  import('./pages/CompanyAdminDashboard').then((m) => ({ default: m.CompanyAdminDashboard }))
);
const HrDashboard = lazy(() =>
  import('./pages/HrDashboard').then((m) => ({ default: m.HrDashboard }))
);
const JobDetailsPage = lazy(() =>
  import('./pages/JobDetailsPage').then((m) => ({ default: m.JobDetailsPage }))
);
const CreateJobOpeningPage = lazy(() =>
  import('./pages/CreateJobOpeningPage').then((m) => ({ default: m.CreateJobOpeningPage }))
);
const CandidateDetailsPage = lazy(() =>
  import('./pages/CandidateDetailsPage').then((m) => ({ default: m.CandidateDetailsPage }))
);
const CandidateProfilePage = lazy(() =>
  import('./pages/CandidateProfilePage').then((m) => ({ default: m.CandidateProfilePage }))
);
const InterviewDetailsPage = lazy(() =>
  import('./pages/InterviewDetailsPage').then((m) => ({ default: m.InterviewDetailsPage }))
);
const GenerateOfferLetterPage = lazy(() =>
  import('./pages/GenerateOfferLetterPage').then((m) => ({ default: m.GenerateOfferLetterPage }))
);
const OnboardingEmployeeProfilePage = lazy(() =>
  import('./pages/OnboardingEmployeeProfilePage').then((m) => ({ default: m.OnboardingEmployeeProfilePage }))
);
const EmployeeCompensationProfilePage = lazy(() =>
  import('./pages/EmployeeCompensationProfilePage').then((m) => ({ default: m.EmployeeCompensationProfilePage }))
);
const PayrollPeriodDetailsPage = lazy(() =>
  import('./pages/PayrollPeriodDetailsPage').then((m) => ({ default: m.PayrollPeriodDetailsPage }))
);
const ProjectDetailsPage = lazy(() =>
  import('./pages/ProjectDetailsPage').then((m) => ({ default: m.ProjectDetailsPage }))
);
const HolidayManagementPage = lazy(() =>
  import('./pages/HolidayManagementPage').then((m) => ({ default: m.HolidayManagementPage }))
);
const LeaveManagementPage = lazy(() =>
  import('./pages/LeaveManagementPage').then((m) => ({ default: m.LeaveManagementPage }))
);
const CandidateDashboard = lazy(() =>
  import('./pages/CandidateDashboard').then((m) => ({ default: m.CandidateDashboard }))
);
const ActivateAccountPage = lazy(() =>
  import('./pages/ActivateAccountPage').then((m) => ({ default: m.ActivateAccountPage }))
);

const RouteFallback: React.FC = () => (
  <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
    Loading workspace...
  </div>
);

const DashboardRedirect: React.FC = () => {
  const { user, requiresCompanySelection } = useAuth();
  return <Navigate to={resolveDashboardRoute(user, requiresCompanySelection)} replace />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register/candidate" element={<RegisterCandidatePage />} />
          <Route path="/activate-account" element={<ActivateAccountPage />} />
          <Route path="/select-company" element={<CompanySelectPage />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardRedirect />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/super-admin"
            element={
              <ProtectedRoute allowedUserTypes={['SUPER_ADMIN']}>
                <SuperAdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/company-admin"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <CompanyAdminDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <HrDashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/jobs/new"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <CreateJobOpeningPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/jobs/:jobId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <JobDetailsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/jobs/:jobId/edit"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <CreateJobOpeningPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/candidates/:candidateId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <CandidateProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/applications/:applicationId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <CandidateDetailsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/interviews/:interviewId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <InterviewDetailsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/offers/new"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <GenerateOfferLetterPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/onboarding/employees/:onboardingId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <OnboardingEmployeeProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/workforce/projects/:projectId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <ProjectDetailsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/workforce/compensation/:membershipId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <EmployeeCompensationProfilePage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/workforce/payroll/periods/:periodId"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <PayrollPeriodDetailsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/workforce/holidays"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <HolidayManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/hr/workforce/leaves"
            element={
              <ProtectedRoute allowedUserTypes={['COMPANY_USER']}>
                <LeaveManagementPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dashboard/candidate"
            element={
              <ProtectedRoute allowedUserTypes={['CANDIDATE']}>
                <CandidateDashboard />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

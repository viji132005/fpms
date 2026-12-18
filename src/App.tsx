import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { LandingPage } from './views/LandingPage.tsx';
import { LoginPage } from './views/LoginPage.tsx';
const AdminDashboard = React.lazy(() => import('./views/AdminDashboard.tsx').then(module => ({ default: module.AdminDashboard })));
const FacultyDashboard = React.lazy(() => import('./views/FacultyDashboard.tsx').then(module => ({ default: module.FacultyDashboard })));
const StaffManagement = React.lazy(() => import('./views/StaffManagement.tsx').then(module => ({ default: module.StaffManagement })));
const DepartmentManagement = React.lazy(() => import('./views/DepartmentManagement.tsx').then(module => ({ default: module.DepartmentManagement })));
const StudentManagement = React.lazy(() => import('./views/StudentManagement.tsx').then(module => ({ default: module.StudentManagement })));
const MentorAllocationView = React.lazy(() => import('./views/MentorAllocationView.tsx').then(module => ({ default: module.MentorAllocationView })));
const TimetableManagement = React.lazy(() => import('./views/TimetableManagement.tsx').then(module => ({ default: module.TimetableManagement })));
const FacultyPortfolioView = React.lazy(() => import('./views/FacultyPortfolioView.tsx').then(module => ({ default: module.FacultyPortfolioView })));
const MentorStudentsView = React.lazy(() => import('./views/MentorStudentsView.tsx').then(module => ({ default: module.MentorStudentsView })));
const AcademicFeedView = React.lazy(() => import('./views/AcademicFeedView.tsx').then(module => ({ default: module.AcademicFeedView })));
const NotificationsView = React.lazy(() => import('./views/NotificationsView.tsx').then(module => ({ default: module.NotificationsView })));
const InstitutionSettingsView = React.lazy(() => import('./views/InstitutionSettingsView.tsx').then(module => ({ default: module.InstitutionSettingsView })));
const AuditLogsView = React.lazy(() => import('./views/AuditLogsView.tsx').then(module => ({ default: module.AuditLogsView })));
const AccountSecurityView = React.lazy(() => import('./views/AccountSecurityView.tsx').then(module => ({ default: module.AccountSecurityView })));
const FacultyProfileView = React.lazy(() => import('./views/FacultyProfileView.tsx').then(module => ({ default: module.FacultyProfileView })));
const MasterAdminAcademicYearView = React.lazy(() => import('./views/MasterAdminAcademicYearView.tsx').then(module => ({ default: module.MasterAdminAcademicYearView })));
const StudentSectionAllocationView = React.lazy(() => import('./views/StudentSectionAllocationView.tsx').then(module => ({ default: module.StudentSectionAllocationView })));

function MainApp() {
  const { user, profile, activeTab, isLoading, isMasterAdmin } = useAuth();
  React.useEffect(() => {
    window.scrollTo(0, 0);
    document.title = user ? 'FPMS · ' + activeTab.replaceAll('-', ' ') : 'FPMS | MIT Mysore';
  }, [activeTab, user]);
  const [showLogin, setShowLogin] = useState<boolean>(window.location.pathname === '/login');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-xs text-slate-400">
        Initializing FPMS Institutional Environment...
      </div>
    );
  }

  // Unauthenticated Flow
  if (!user) {
    if (showLogin) {
      return <LoginPage onBackToHome={() => setShowLogin(false)} />;
    }
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar onSignInClick={() => setShowLogin(true)} />
        <LandingPage onSignInClick={() => setShowLogin(true)} />
      </div>
    );
  }

  if (user.mustChangePassword) {
    return <main className="mx-auto max-w-xl p-5">
      <AccountSecurityView />
    </main>;
  }

  // Master Admin Dedicated Portal Flow
  if (isMasterAdmin) {
    const renderMasterAdminContent = () => {
      switch (activeTab) {
        case 'academic-year':
          return <MasterAdminAcademicYearView />;
        case 'security':
        case 'account-security':
          return <AccountSecurityView />;
        case 'notifications':
          return <NotificationsView />;
        case 'audit-logs':
          return <AuditLogsView />;
        case 'settings':
          return <InstitutionSettingsView />;
        case 'departments':
        case 'master-departments':
        default:
          return <DepartmentManagement />;
      }
    };

    return (
      <div className="min-h-screen flex flex-col bg-slate-100 font-sans antialiased text-slate-900">
        <Navbar />
        <div className="flex-1 flex flex-col lg:flex-row min-w-0">
          <Sidebar />
          <main className="flex-1 min-w-0 overflow-x-auto p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto">{renderMasterAdminContent()}</div>
          </main>
        </div>
      </div>
    );
  }

  // Authenticated Portal Flow for Admin, HOD, Faculty, Non-Teaching
  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return user.role === 'FACULTY' || user.role === 'NON_TEACHING' ? <FacultyDashboard /> : <AdminDashboard />;
      case 'staff':
        return <StaffManagement />;
      case 'students':
        return <StudentManagement />;
      case 'section-allocation':
        return user.role === 'ADMIN' ? <StudentSectionAllocationView /> : <AdminDashboard />;
      case 'mentor-allocation':
        return <MentorAllocationView />;
      case 'timetables':
        return <TimetableManagement />;
      case 'portfolio':
      case 'department-portfolio':
        return <FacultyPortfolioView />;
      case 'mentees':
        return user.role === 'NON_TEACHING' || (profile && profile.isTeachingFaculty === false) ? (
          <FacultyDashboard />
        ) : (
          <MentorStudentsView />
        );
      case 'feed':
        return <AcademicFeedView />;
      case 'notifications':
        return <NotificationsView />;
      case 'audit-logs':
        return <AuditLogsView />;
      case 'security':
        return <AccountSecurityView />;
      case 'profile':
        return <FacultyProfileView />;
      default:
        return user.role === 'FACULTY' || user.role === 'NON_TEACHING' ? <FacultyDashboard /> : <AdminDashboard />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 font-sans antialiased text-slate-900">
      <Navbar />
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        <Sidebar />
        <main className="flex-1 min-w-0 overflow-x-auto p-4 sm:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">{renderContent()}</div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <React.Suspense fallback={<p className="p-8 text-center text-slate-600" role="status">Loading page…</p>}>
        <MainApp />
      </React.Suspense>
    </AuthProvider>
  );
}

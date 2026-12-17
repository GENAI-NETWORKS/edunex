import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import AppShell from './components/layout/AppShell';
import PrivateRoute from './routes/PrivateRoute';
import LoginPage from './pages/auth/LoginPage';
import DashboardPage from './pages/dashboard/DashboardPage';
import EnquiriesPage from './pages/enquiries/EnquiriesPage';
import PublicEnquiryPage from './pages/enquiries/PublicEnquiryPage';
import FollowUpsPage from './pages/followups/FollowUpsPage';
import StudentsPage from './pages/students/StudentsPage';
import StudentProfilePage from './pages/students/StudentProfilePage';
import CoursesPage from './pages/courses/CoursesPage';
import BatchesPage from './pages/batches/BatchesPage';
import AttendancePage from './pages/attendance/AttendancePage';
import QrCheckinPage from './pages/attendance/QrCheckinPage';
import FeesPage from './pages/fees/FeesPage';
import ReportsPage from './pages/reports/ReportsPage';
import SettingsPage from './pages/settings/SettingsPage';
import UsersPage from './pages/users/UsersPage';

export default function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      <Route path="/enquiry" element={<PublicEnquiryPage />} />
      <Route path="/attendance/checkin/:token" element={<QrCheckinPage />} />

      {/* Protected routes */}
      <Route element={<PrivateRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/enquiries" element={<EnquiriesPage />} />
          <Route path="/follow-ups" element={<FollowUpsPage />} />
          <Route path="/students" element={<StudentsPage />} />
          <Route path="/students/:id" element={<StudentProfilePage />} />
          <Route element={<PrivateRoute allowedRoles={['ADMIN', 'COUNSELOR', 'ACCOUNTS']} />}>
            <Route path="/courses" element={<CoursesPage />} />
          </Route>
          <Route path="/batches" element={<BatchesPage />} />
          <Route path="/attendance" element={<AttendancePage />} />
          <Route path="/fees" element={<FeesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/users" element={<PrivateRoute allowedRoles={['ADMIN']} />}>
            <Route index element={<UsersPage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

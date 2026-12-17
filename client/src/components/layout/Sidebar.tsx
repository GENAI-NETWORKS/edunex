import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Users, GraduationCap, BookOpen, Layers, CalendarCheck,
  CreditCard, BarChart3, Settings, UserCheck, ChevronLeft, ChevronRight,
  LogOut, Bell, Phone,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../lib/utils';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';
import { studentList } from '../../lib/studentList';
import { queryClient } from '../../lib/queryClient';

interface SidebarProps {
  open: boolean;
  collapsed: boolean;
  onClose: () => void;
  onToggleCollapse: () => void;
}

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard', roles: ['ADMIN', 'COUNSELOR', 'TRAINER', 'ACCOUNTS'] },
  { to: '/enquiries', icon: Phone, label: 'Enquiries', roles: ['ADMIN', 'COUNSELOR', 'ACCOUNTS'] },
  { to: '/follow-ups', icon: CalendarCheck, label: 'Follow-ups', roles: ['ADMIN', 'COUNSELOR'] },
  { to: '/students', icon: GraduationCap, label: 'Students', roles: ['ADMIN', 'COUNSELOR', 'TRAINER', 'ACCOUNTS'] },
  { to: '/courses', icon: BookOpen, label: 'Courses', roles: ['ADMIN', 'COUNSELOR', 'TRAINER'] },
  { to: '/batches', icon: Layers, label: 'Batches', roles: ['ADMIN', 'COUNSELOR', 'TRAINER'] },
  { to: '/attendance', icon: UserCheck, label: 'Attendance', roles: ['ADMIN', 'TRAINER'] },
  { to: '/fees', icon: CreditCard, label: 'Fees', roles: ['ADMIN', 'ACCOUNTS'] },
  { to: '/reports', icon: BarChart3, label: 'Reports', roles: ['ADMIN'] },
  { to: '/users', icon: Users, label: 'Users', roles: ['ADMIN'] },
  { to: '/settings', icon: Settings, label: 'Settings', roles: ['ADMIN'] },
];

export default function Sidebar({ open, collapsed, onClose, onToggleCollapse }: SidebarProps) {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const preloadStudents = () => void queryClient.prefetchQuery(studentList(user?.id));

  const { data: overdueData } = useQuery({
    queryKey: ['followups-overdue-count'],
    queryFn: () => api.get('/followups/overdue-count').then((r) => r.data.data),
    refetchInterval: 60000,
    enabled: ['ADMIN', 'COUNSELOR'].includes(user?.role || ''),
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const filteredNav = navItems.filter((n) => n.roles.includes(user?.role || ''));

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-30 flex flex-col bg-brand-950 text-white transition-all duration-300 lg:static lg:translate-x-0',
        open ? 'translate-x-0' : '-translate-x-full',
        collapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Logo */}
      <div className={cn('flex items-center gap-3 px-4 py-5 border-b border-brand-800', collapsed && 'justify-center px-2')}>
        <img src="/ngn-logo.png" alt="Neural Gen-AI Networks" className="shrink-0 w-10 h-10 object-contain" />
        {!collapsed && (
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight truncate">Neural Gen-AI</div>
            <div className="text-xs text-brand-300 truncate">Networks CRM</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5">
        {filteredNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onMouseEnter={item.to === '/students' ? preloadStudents : undefined}
            onFocus={item.to === '/students' ? preloadStudents : undefined}
            onClick={onClose}
            title={collapsed ? item.label : undefined}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all',
                isActive
                  ? 'bg-brand-600 text-white shadow-sm'
                  : 'text-brand-200 hover:bg-brand-800 hover:text-white',
                collapsed && 'justify-center px-2'
              )
            }
          >
            <item.icon className="w-4.5 h-4.5 flex-shrink-0" size={18} />
            {!collapsed && (
              <span className="flex-1">{item.label}</span>
            )}
            {!collapsed && item.to === '/follow-ups' && overdueData?.count > 0 && (
              <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                {overdueData.count}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User + Logout */}
      <div className="border-t border-brand-800 p-3">
        {!collapsed && (
          <div className="flex items-center gap-3 px-2 py-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-xs font-bold flex-shrink-0">
              {user?.name?.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">{user?.name}</div>
              <div className="text-xs text-brand-400 truncate">{user?.role}</div>
            </div>
          </div>
        )}
        <button
          onClick={handleLogout}
          title="Logout"
          className={cn('flex items-center gap-3 w-full rounded-lg px-3 py-2 text-sm text-brand-300 hover:bg-brand-800 hover:text-white transition-all', collapsed && 'justify-center px-2')}
        >
          <LogOut size={16} />
          {!collapsed && 'Logout'}
        </button>
      </div>

      {/* Collapse toggle (desktop only) */}
      <button
        onClick={onToggleCollapse}
        className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 bg-brand-700 border-2 border-brand-900 rounded-full items-center justify-center text-white hover:bg-brand-600 transition-colors"
      >
        {collapsed ? <ChevronRight size={12} /> : <ChevronLeft size={12} />}
      </button>
    </aside>
  );
}

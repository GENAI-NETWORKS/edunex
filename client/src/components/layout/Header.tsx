import { Menu, Bell, Sun, Moon, Search, CheckCheck } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import api from '../../lib/api';
import { useState, useRef, useEffect } from 'react';
import { formatDateTime } from '../../lib/utils';

interface HeaderProps { onMenuClick: () => void; }

export default function Header({ onMenuClick }: HeaderProps) {
  const { user, toggleDarkMode, darkMode } = useAuthStore();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: () => api.get('/notifications/count').then((r) => r.data.data),
    refetchInterval: 30000,
  });

  const { data: notifications = [] } = useQuery<any[]>({
    queryKey: ['notifications-list'],
    queryFn: () => api.get('/notifications').then((r) => r.data.data),
    enabled: notifOpen,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['global-search', search],
    queryFn: async () => {
      const [studentsRes, enquiriesRes] = await Promise.all([
        api.get('/students', { params: { search, limit: 5 } }).then((r) => r.data.data).catch(() => []),
        api.get('/enquiries', { params: { search, limit: 5 } }).then((r) => r.data.data).catch(() => []),
      ]);
      return { students: studentsRes || [], enquiries: enquiriesRes || [] };
    },
    enabled: search.trim().length >= 2,
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.patch('/notifications/mark-all-read'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-count'] });
      queryClient.invalidateQueries({ queryKey: ['notifications-list'] });
    },
  });

  return (
    <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900 px-4 md:px-6">
      <button onClick={onMenuClick} className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500">
        <Menu size={20} />
      </button>

      {/* Global Search */}
      <div className="flex-1 max-w-md relative" ref={searchRef}>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search students, enquiries by name/phone/ID..."
            value={search}
            onFocus={() => setSearchOpen(true)}
            onChange={(e) => { setSearch(e.target.value); setSearchOpen(true); }}
            className="w-full pl-9 pr-4 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-1 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>
        {searchOpen && search.trim().length >= 2 && searchResults && (
          <div className="absolute left-0 right-0 mt-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 max-h-80 overflow-y-auto p-2 space-y-2">
            {searchResults.students.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-bold uppercase text-gray-400">Students</div>
                {searchResults.students.map((s: any) => (
                  <button
                    key={s.id}
                    onClick={() => { navigate(`/students/${s.id}`); setSearchOpen(false); setSearch(''); }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-xs flex justify-between"
                  >
                    <span className="font-medium">{s.name}</span>
                    <span className="text-brand-600 font-mono">{s.studentCode}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.enquiries.length > 0 && (
              <div>
                <div className="px-2 py-1 text-[10px] font-bold uppercase text-gray-400">Enquiries</div>
                {searchResults.enquiries.map((e: any) => (
                  <button
                    key={e.id}
                    onClick={() => { navigate('/enquiries'); setSearchOpen(false); setSearch(''); }}
                    className="w-full text-left px-2.5 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-xs flex justify-between"
                  >
                    <span className="font-medium">{e.name}</span>
                    <span className="text-gray-500">{e.phone}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.students.length === 0 && searchResults.enquiries.length === 0 && (
              <div className="p-3 text-center text-xs text-gray-400">No matches found</div>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex items-center gap-1">
        <button onClick={toggleDarkMode} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400" title="Toggle Dark Mode">
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button onClick={() => setNotifOpen((v) => !v)} className="relative p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 dark:text-gray-400" title="Notifications">
            <Bell size={18} />
            {notifData?.count > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 rounded-full text-white text-[10px] flex items-center justify-center font-bold">
                {notifData.count > 9 ? '9+' : notifData.count}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
                <span className="text-sm font-semibold">Notifications</span>
                <button onClick={() => markAllMutation.mutate()} className="text-xs text-brand-600 hover:underline flex items-center gap-1">
                  <CheckCheck size={13} /> Mark all read
                </button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-800">
                {notifications.length === 0 ? (
                  <div className="p-4 text-center text-xs text-gray-400">No notifications</div>
                ) : (
                  notifications.map((n) => (
                    <div key={n.id} className={`p-3 text-xs ${!n.isRead ? 'bg-brand-50/40 dark:bg-brand-950/20' : ''}`}>
                      <div className="font-semibold text-gray-900 dark:text-white">{n.title}</div>
                      <div className="text-gray-600 dark:text-gray-400 mt-0.5">{n.message}</div>
                      <div className="text-[10px] text-gray-400 mt-1">{formatDateTime(n.createdAt)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="ml-2 w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold">
          {user?.name?.slice(0, 2).toUpperCase()}
        </div>
      </div>
    </header>
  );
}

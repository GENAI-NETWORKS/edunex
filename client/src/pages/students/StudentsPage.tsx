import { useEffect, useState } from 'react';
import { studentList } from '../../lib/studentList';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Search, Download, GraduationCap } from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatDate } from '../../lib/utils';
import { EnrollmentModal } from './EnrollmentModal';

export default function StudentsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const canEnroll = ['ADMIN', 'COUNSELOR'].includes(user?.role || '');

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [enrollOpen, setEnrollOpen] = useState(false);

  const [term, setTerm] = useState('');
  useEffect(() => {
    if (term === search.trim()) return;
    const timer = setTimeout(() => {
      setPage(1);
      setTerm(search.trim());
    }, search.trim() ? 250 : 0);
    return () => clearTimeout(timer);
  }, [search, term]);

  const { data: res, isLoading } = useQuery(studentList(user?.id, page, term, statusFilter));

  const handleExport = async () => {
    try {
      const r = await api.get('/students/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'students.csv';
      a.click();
    } catch {
      toast.error('Export failed');
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, 'success' | 'brand' | 'danger' | 'warning'> = {
      ACTIVE: 'success',
      COMPLETED: 'brand',
      DROPPED: 'danger',
      ON_HOLD: 'warning',
    };
    return <Badge variant={map[status] || 'default'}>{status}</Badge>;
  };

  const columns: Column<any>[] = [
    {
      key: 'studentCode',
      header: 'Student ID',
      render: (s) => <span className="font-mono text-xs font-semibold text-brand-600 dark:text-brand-400">{s.studentCode}</span>,
    },
    {
      key: 'name',
      header: 'Student',
      render: (s) => (
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 flex items-center justify-center text-xs font-bold flex-shrink-0">
            {s.name?.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className="font-semibold text-gray-900 dark:text-white">{s.name}</div>
            <div className="text-xs text-gray-500">{s.phone}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'course',
      header: 'Course & Batch',
      render: (s) => {
        const en = s.enrollments?.[0];
        return en ? (
          <div>
            <div className="text-xs font-medium text-gray-800 dark:text-gray-200">{en.course?.name}</div>
            <div className="text-[11px] text-gray-500">{en.batch?.batchName}</div>
          </div>
        ) : <span className="text-xs text-gray-400">Not enrolled</span>;
      },
    },
    { key: 'city', header: 'City', render: (s) => <span className="text-xs">{s.city || '-'}</span> },
    { key: 'status', header: 'Status', render: (s) => statusBadge(s.status) },
    { key: 'createdAt', header: 'Joined', render: (s) => <span className="text-xs text-gray-500">{formatDate(s.createdAt)}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="text-brand-600" /> Students
          </h1>
          <p className="text-sm text-gray-500">View enrolled students, profiles, attendance, and fee status</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={handleExport}><Download size={14} /> Export CSV</Button>
          {canEnroll && (
            <Button onClick={() => setEnrollOpen(true)}><Plus size={16} /> Direct Admission</Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search by student ID, name, phone, email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-9"
          />
        </div>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input sm:w-48">
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="COMPLETED">Completed</option>
          <option value="DROPPED">Dropped</option>
          <option value="ON_HOLD">On Hold</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={res?.data || []}
        loading={isLoading}
        keyExtractor={(s) => s.id}
        onRowClick={(s) => navigate(`/students/${s.id}`)}
        pagination={
          res?.pagination
            ? {
                page: res.pagination.page,
                totalPages: res.pagination.totalPages,
                total: res.pagination.total,
                limit: res.pagination.limit,
                onPageChange: setPage,
              }
            : undefined
        }
      />

      {canEnroll && <EnrollmentModal open={enrollOpen} onClose={() => setEnrollOpen(false)} />}
    </div>
  );
}

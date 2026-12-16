import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Plus, Search, LayoutGrid, List, Download, Upload, Phone, MessageSquare, ExternalLink } from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { LEAD_STATUS_COLORS, LEAD_STATUS_LABELS, SCORE_COLORS, cn, formatDate, getWaLink } from '../../lib/utils';
import { EnquiryFormModal } from './EnquiryFormModal';
import { EnquiryKanban } from './EnquiryKanban';
import { EnquiryDetailDrawer } from './EnquiryDetailDrawer';
import { EnrollmentModal } from '../students/EnrollmentModal';

export default function EnquiriesPage() {
  const { user } = useAuthStore();
  const canEdit = ['ADMIN', 'COUNSELOR'].includes(user?.role || '');
  const queryClient = useQueryClient();

  const [view, setView] = useState<'table' | 'kanban'>('table');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [counselorFilter, setCounselorFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [convertEnquiry, setConvertEnquiry] = useState<any>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvFile, setCsvFile] = useState<File | null>(null);

  const { data: listRes, isLoading: loadingTable } = useQuery({
    queryKey: ['enquiries', page, search, statusFilter, sourceFilter, counselorFilter, fromDate, toDate],
    queryFn: () =>
      api.get('/enquiries', {
        params: {
          page,
          limit: 15,
          ...(search && { search }),
          ...(statusFilter && { status: statusFilter }),
          ...(sourceFilter && { source: sourceFilter }),
          ...(counselorFilter && { counselorId: counselorFilter }),
          ...(fromDate && { from: fromDate }),
          ...(toDate && { to: toDate }),
        },
      }).then((r) => r.data),
    enabled: view === 'table',
  });

  const { data: kanbanBoard = {}, isLoading: loadingKanban } = useQuery({
    queryKey: ['enquiries-kanban'],
    queryFn: () => api.get('/enquiries/kanban').then((r) => r.data.data),
    enabled: view === 'kanban',
  });

  const { data: counselors = [] } = useQuery<any[]>({
    queryKey: ['users-counselors'],
    queryFn: () => api.get('/users/options', { params: { role: 'COUNSELOR' } }).then((r) => r.data.data),
  });

  const importMutation = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return api.post('/enquiries/import', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
    },
    onSuccess: (res) => {
      const { imported, skipped } = res.data.data;
      toast.success(`Imported ${imported} enquiries (${skipped} skipped)`);
      queryClient.invalidateQueries({ queryKey: ['enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries-kanban'] });
      setImportOpen(false);
      setCsvFile(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Import failed'),
  });

  const handleExport = async () => {
    try {
      const res = await api.get('/enquiries/export', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'enquiries.csv';
      a.click();
    } catch {
      toast.error('Export failed');
    }
  };

  const columns: Column<any>[] = [
    {
      key: 'name',
      header: 'Lead',
      render: (e) => (
        <div>
          <div className="font-semibold text-gray-900 dark:text-white">{e.name}</div>
          <div className="text-xs text-gray-500">{e.phone} {e.city ? `• ${e.city}` : ''}</div>
        </div>
      ),
    },
    {
      key: 'coursesInterested',
      header: 'Courses',
      render: (e) => (
        <div className="flex flex-wrap gap-1 max-w-[200px]">
          {Array.isArray(e.coursesInterested) && e.coursesInterested.slice(0, 2).map((c: string) => (
            <span key={c} className="text-[11px] px-2 py-0.5 rounded bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300">
              {c}
            </span>
          ))}
        </div>
      ),
    },
    { key: 'source', header: 'Source', render: (e) => <span className="text-xs">{e.source.replace('_', ' ')}</span> },
    {
      key: 'leadStatus',
      header: 'Status',
      render: (e) => (
        <span className={cn('badge', LEAD_STATUS_COLORS[e.leadStatus])}>
          {LEAD_STATUS_LABELS[e.leadStatus]}
        </span>
      ),
    },
    {
      key: 'leadScore',
      header: 'Score',
      render: (e) => <span className={cn('badge', SCORE_COLORS[e.leadScore])}>{e.leadScore}</span>,
    },
    { key: 'counselor', header: 'Counselor', render: (e) => <span className="text-xs">{e.counselor?.name || 'Unassigned'}</span> },
    { key: 'createdAt', header: 'Date', render: (e) => <span className="text-xs text-gray-500">{formatDate(e.createdAt)}</span> },
    {
      key: 'actions',
      header: '',
      render: (e) => (
        <div className="flex items-center gap-1" onClick={(ev) => ev.stopPropagation()}>
          <a href={`tel:${e.phone}`} className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-brand-600" title="Call">
            <Phone size={14} />
          </a>
          <a href={getWaLink(e.whatsapp || e.phone)} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-teal-600" title="WhatsApp">
            <MessageSquare size={14} />
          </a>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Enquiries</h1>
          <p className="text-sm text-gray-500">Manage leads across walk-ins, website, and social channels</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href="/enquiry" target="_blank" rel="noreferrer" className="btn-secondary text-xs">
            <ExternalLink size={14} /> Public Form
          </a>
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download size={14} /> Export
          </Button>
          {canEdit && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
                <Upload size={14} /> Import CSV
              </Button>
              <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
                <Plus size={16} /> Add Enquiry
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Filters & View Toggle */}
      <div className="card p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search by name, phone, email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="input pl-9"
            />
          </div>

          <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }} className="input w-auto">
            <option value="">All Statuses</option>
            {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>

          <select value={sourceFilter} onChange={(e) => { setSourceFilter(e.target.value); setPage(1); }} className="input w-auto">
            <option value="">All Sources</option>
            {['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'COLLEGE_VISIT', 'OTHER'].map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>

          {user?.role === 'ADMIN' && (
            <select value={counselorFilter} onChange={(e) => { setCounselorFilter(e.target.value); setPage(1); }} className="input w-auto">
              <option value="">All Counselors</option>
              {counselors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          )}

          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="input w-auto" title="From date" />
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="input w-auto" title="To date" />

          <div className="ml-auto flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
            <button
              onClick={() => setView('table')}
              className={cn('px-3 py-1.5 text-xs font-medium flex items-center gap-1', view === 'table' ? 'bg-brand-600 text-white' : 'bg-white dark:bg-gray-800 text-gray-600')}
            >
              <List size={14} /> Table
            </button>
            <button
              onClick={() => setView('kanban')}
              className={cn('px-3 py-1.5 text-xs font-medium flex items-center gap-1', view === 'kanban' ? 'bg-brand-600 text-white' : 'bg-white dark:bg-gray-800 text-gray-600')}
            >
              <LayoutGrid size={14} /> Kanban
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      {view === 'table' ? (
        <DataTable
          columns={columns}
          data={listRes?.data || []}
          loading={loadingTable}
          keyExtractor={(e) => e.id}
          onRowClick={(e) => setSelectedId(e.id)}
          pagination={
            listRes?.pagination
              ? {
                  page: listRes.pagination.page,
                  totalPages: listRes.pagination.totalPages,
                  total: listRes.pagination.total,
                  limit: listRes.pagination.limit,
                  onPageChange: setPage,
                }
              : undefined
          }
        />
      ) : loadingKanban ? (
        <div className="card p-8 text-center text-sm text-gray-500">Loading Kanban board...</div>
      ) : (
        <EnquiryKanban board={kanbanBoard} onSelect={(e) => setSelectedId(e.id)} />
      )}

      {/* Modals & Drawers */}
      <EnquiryFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      <EnquiryDetailDrawer
        enquiryId={selectedId}
        onClose={() => setSelectedId(null)}
        onEdit={(e) => { setSelectedId(null); setEditing(e); setFormOpen(true); }}
        onConvert={(e) => { setSelectedId(null); setConvertEnquiry(e); }}
      />
      <EnrollmentModal
        open={!!convertEnquiry}
        onClose={() => setConvertEnquiry(null)}
        enquiry={convertEnquiry}
      />

      {/* Import CSV Modal */}
      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import Enquiries from CSV" size="sm">
        <div className="space-y-4">
          <p className="text-xs text-gray-500">
            Upload a CSV with columns: <strong>Name, Phone, Email, City, Source, Course, Notes</strong>. Multiple courses can be separated by semicolons (`;`).
          </p>
          <input
            type="file"
            accept=".csv"
            onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
            <Button disabled={!csvFile} loading={importMutation.isPending} onClick={() => csvFile && importMutation.mutate(csvFile)}>
              Upload & Import
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

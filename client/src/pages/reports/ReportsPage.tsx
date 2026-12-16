import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { formatDate, formatDateTime, formatINR, cn } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';

type ReportType = 'enquiry' | 'followups' | 'fees' | 'dues' | 'lost-leads' | 'audit';

export default function ReportsPage() {
  const [reportType, setReportType] = useState<ReportType>('enquiry');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data: rows = [], isLoading } = useQuery<any[]>({
    queryKey: ['report', reportType, from, to],
    queryFn: () =>
      api.get(`/reports/${reportType}`, { params: { ...(from && { from }), ...(to && { to }) } }).then((r) => r.data.data),
  });

  const exportCsv = async () => {
    if (['enquiry', 'fees'].includes(reportType)) {
      try {
        const res = await api.get(`/reports/${reportType}`, {
          params: { ...(from && { from }), ...(to && { to }), format: 'csv' },
          responseType: 'blob',
        });
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const a = document.createElement('a');
        a.href = url;
        a.download = `${reportType}-report.csv`;
        a.click();
      } catch {
        toast.error('Export failed');
      }
      return;
    }

    if (!rows.length) return;
    const keys = Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object');
    const csv = [keys, ...rows.map((r) => keys.map((k) => `"${r[k] ?? ''}"`))].map((r) => r.join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `${reportType}-report.csv`;
    a.click();
  };

  const tabs: { key: ReportType; label: string }[] = [
    { key: 'enquiry', label: 'Enquiry Report' },
    { key: 'followups', label: 'Follow-up Report' },
    { key: 'fees', label: 'Fee Collection' },
    { key: 'dues', label: 'Dues Report' },
    { key: 'lost-leads', label: 'Lost-Lead Analysis' },
    { key: 'audit', label: 'Audit Log' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="text-brand-600" /> Reports & Audit Log
          </h1>
          <p className="text-sm text-gray-500">Filter by date range and export CSV reports</p>
        </div>
        <Button variant="secondary" onClick={exportCsv}>
          <Download size={15} /> Export CSV
        </Button>
      </div>

      {/* Report Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setReportType(t.key)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors',
              reportType === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Date Filter */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-medium text-gray-500">Date Range:</span>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="input w-auto" />
        <span className="text-xs text-gray-400">to</span>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="input w-auto" />
        {(from || to) && (
          <Button size="sm" variant="ghost" onClick={() => { setFrom(''); setTo(''); }}>Clear</Button>
        )}
        <span className="ml-auto text-xs text-gray-500">{rows.length} records</span>
      </div>

      {/* Table */}
      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
              {reportType === 'enquiry' && <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Counselor</th><th className="px-4 py-3">Date</th></tr>}
              {reportType === 'followups' && <tr><th className="px-4 py-3">Lead</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Outcome</th><th className="px-4 py-3">Scheduled</th><th className="px-4 py-3">By</th></tr>}
              {reportType === 'fees' && <tr><th className="px-4 py-3">Receipt</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Course</th><th className="px-4 py-3">Mode</th><th className="px-4 py-3 text-right">Amount</th><th className="px-4 py-3">Date</th></tr>}
              {reportType === 'dues' && <tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Course</th><th className="px-4 py-3 text-right">Total</th><th className="px-4 py-3 text-right">Paid</th><th className="px-4 py-3 text-right">Due</th></tr>}
              {reportType === 'lost-leads' && <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Source</th><th className="px-4 py-3">Lost Reason</th><th className="px-4 py-3">Counselor</th></tr>}
              {reportType === 'audit' && <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Action</th><th className="px-4 py-3">Entity</th><th className="px-4 py-3">Timestamp</th></tr>}
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map((r: any) => (
                <tr key={r.id}>
                  {reportType === 'enquiry' && (
                    <><td className="px-4 py-2.5 font-medium">{r.name}</td><td className="px-4 py-2.5">{r.phone}</td><td className="px-4 py-2.5 text-xs">{r.source}</td><td className="px-4 py-2.5"><Badge>{r.leadStatus}</Badge></td><td className="px-4 py-2.5 text-xs">{r.counselor?.name || '-'}</td><td className="px-4 py-2.5 text-xs">{formatDate(r.createdAt)}</td></>
                  )}
                  {reportType === 'followups' && (
                    <><td className="px-4 py-2.5 font-medium">{r.enquiry?.name}</td><td className="px-4 py-2.5"><Badge>{r.type}</Badge></td><td className="px-4 py-2.5 text-xs">{r.outcome}</td><td className="px-4 py-2.5 text-xs">{formatDateTime(r.scheduledAt)}</td><td className="px-4 py-2.5 text-xs">{r.createdBy?.name}</td></>
                  )}
                  {reportType === 'fees' && (
                    <><td className="px-4 py-2.5 font-mono text-xs">{r.receipt?.receiptNumber || '-'}</td><td className="px-4 py-2.5 font-medium">{r.feePlan?.student?.name}</td><td className="px-4 py-2.5 text-xs">{r.feePlan?.enrollment?.course?.name}</td><td className="px-4 py-2.5"><Badge>{r.mode}</Badge></td><td className="px-4 py-2.5 text-right font-semibold text-green-600">{formatINR(Number(r.amount))}</td><td className="px-4 py-2.5 text-xs">{formatDate(r.paidAt)}</td></>
                  )}
                  {reportType === 'dues' && (
                    <><td className="px-4 py-2.5 font-medium">{r.student?.name} ({r.student?.studentCode})</td><td className="px-4 py-2.5 text-xs">{r.enrollment?.course?.name}</td><td className="px-4 py-2.5 text-right">{formatINR(Number(r.totalAmount))}</td><td className="px-4 py-2.5 text-right text-green-600">{formatINR(Number(r.paidAmount))}</td><td className="px-4 py-2.5 text-right font-bold text-red-600">{formatINR(Number(r.dueAmount))}</td></>
                  )}
                  {reportType === 'lost-leads' && (
                    <><td className="px-4 py-2.5 font-medium">{r.name} ({r.phone})</td><td className="px-4 py-2.5 text-xs">{r.source}</td><td className="px-4 py-2.5 text-red-600 text-xs">{r.lostReason || 'Not specified'}</td><td className="px-4 py-2.5 text-xs">{r.counselor?.name || '-'}</td></>
                  )}
                  {reportType === 'audit' && (
                    <><td className="px-4 py-2.5 font-medium">{r.user?.name || 'System'}</td><td className="px-4 py-2.5"><Badge variant="brand">{r.action}</Badge></td><td className="px-4 py-2.5 text-xs">{r.entity} ({r.entityId.slice(0, 8)}...)</td><td className="px-4 py-2.5 text-xs">{formatDateTime(r.createdAt)}</td></>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

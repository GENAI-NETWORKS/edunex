import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import {
  UserCheck, QrCode, Calendar, Download, MessageSquare, AlertTriangle, Save, Ban,
} from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { cn, formatDate, getWaLink } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

type AttTab = 'mark' | 'register' | 'absentees';
type AttStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export default function AttendancePage() {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<AttTab>('mark');
  const [batchId, setBatchId] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [month, setMonth] = useState(format(new Date(), 'yyyy-MM'));
  const [records, setRecords] = useState<Record<string, AttStatus>>({});
  const [qrModal, setQrModal] = useState<{ qrDataUrl: string; checkinUrl: string; expiresAt: string } | null>(null);

  const { data: batches = [] } = useQuery<any[]>({
    queryKey: ['batches-attendance'],
    queryFn: () =>
      api.get('/batches', {
        params: user?.role === 'TRAINER' ? { trainerId: user.id } : undefined,
      }).then((r) => r.data.data),
  });

  useEffect(() => {
    if (!batchId && batches.length > 0) {
      const running = batches.find((b) => b.status === 'RUNNING') || batches[0];
      setBatchId(running.id);
    }
  }, [batches, batchId]);

  const { data: session, isLoading: loadingSession } = useQuery({
    queryKey: ['attendance-session', batchId, date],
    queryFn: () => api.get('/attendance/sessions/lookup', { params: { batchId, date } }).then((r) => r.data.data),
    enabled: !!batchId && !!date && tab === 'mark',
  });

  useEffect(() => {
    if (session?.attendances) {
      const map: Record<string, AttStatus> = {};
      session.attendances.forEach((a: any) => { map[a.studentId] = a.status; });
      setRecords(map);
    } else {
      setRecords({});
    }
  }, [session]);

  const { data: registerData, isLoading: loadingRegister } = useQuery({
    queryKey: ['attendance-register', batchId, month],
    queryFn: () => api.get(`/attendance/batch/${batchId}/register`, { params: { month } }).then((r) => r.data.data),
    enabled: !!batchId && tab === 'register',
  });

  const { data: absenteesData = [], isLoading: loadingAbsentees } = useQuery<any[]>({
    queryKey: ['attendance-absentees', batchId, date],
    queryFn: () => api.get('/attendance/absentees', { params: { ...(batchId && { batchId }), date } }).then((r) => r.data.data),
    enabled: tab === 'absentees',
  });

  const createSessionMutation = useMutation({
    mutationFn: (sessionType: 'CLASS' | 'HOLIDAY' | 'CANCELLED' = 'CLASS') =>
      api.post('/attendance/sessions', { batchId, date, sessionType }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-session', batchId, date] });
      toast.success('Attendance session started');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to start session'),
  });

  const saveAttendanceMutation = useMutation({
    mutationFn: () =>
      api.post(`/attendance/sessions/${session.id}/mark`, {
        records: Object.entries(records).map(([studentId, status]) => ({ studentId, status })),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-session', batchId, date] });
      queryClient.invalidateQueries({ queryKey: ['attendance-absentees'] });
      toast.success('Attendance saved!');
    },
    onError: () => toast.error('Failed to save attendance'),
  });

  const updateSessionTypeMutation = useMutation({
    mutationFn: (sessionType: 'CLASS' | 'HOLIDAY' | 'CANCELLED') =>
      api.patch(`/attendance/sessions/${session.id}/type`, { sessionType }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-session', batchId, date] });
      toast.success('Session status updated');
    },
  });

  const generateQrMutation = useMutation({
    mutationFn: () => api.post(`/attendance/sessions/${session.id}/generate-qr`),
    onSuccess: (res) => setQrModal(res.data.data),
    onError: () => toast.error('Failed to generate QR'),
  });

  const exportRegisterCsv = () => {
    if (!registerData?.register?.length) return;
    const dates = registerData.sessions.map((s: any) => s.date.slice(0, 10));
    const headers = ['Student ID', 'Name', ...dates, 'Attendance %'];
    const rows = registerData.register.map((r: any) => [
      r.student.studentCode,
      r.student.name,
      ...dates.map((d: string) => r.attendance[d]?.[0] || '-'),
      `${r.percentage}%`,
    ]);
    const csv = [headers, ...rows].map((row) => row.map((v: string) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `attendance-${month}.csv`;
    a.click();
  };

  const statusButtons: { key: AttStatus; label: string; short: string; activeCls: string }[] = [
    { key: 'PRESENT', label: 'Present', short: 'P', activeCls: 'bg-green-600 text-white border-green-600' },
    { key: 'ABSENT', label: 'Absent', short: 'A', activeCls: 'bg-red-600 text-white border-red-600' },
    { key: 'LATE', label: 'Late', short: 'L', activeCls: 'bg-amber-500 text-white border-amber-500' },
    { key: 'EXCUSED', label: 'Excused', short: 'E', activeCls: 'bg-blue-600 text-white border-blue-600' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <UserCheck className="text-brand-600" /> Attendance
          </h1>
          <p className="text-sm text-gray-500">One-tap attendance marking, monthly register, and QR check-in</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1">
        {[
          { key: 'mark', label: 'Mark Attendance' },
          { key: 'register', label: 'Monthly Register' },
          { key: 'absentees', label: 'Absentees & Alerts' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as AttTab)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              tab === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <select value={batchId} onChange={(e) => setBatchId(e.target.value)} className="input w-auto min-w-[220px]">
          {batches.map((b) => (
            <option key={b.id} value={b.id}>{b.batchName} — {b.course?.name}</option>
          ))}
        </select>

        {tab !== 'register' ? (
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input w-auto" />
        ) : (
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="input w-auto" />
        )}

        {tab === 'mark' && session && (
          <div className="ml-auto flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => generateQrMutation.mutate()} loading={generateQrMutation.isPending}>
              <QrCode size={15} /> Daily QR
            </Button>
            {session.sessionType === 'CLASS' ? (
              <Button size="sm" variant="secondary" onClick={() => updateSessionTypeMutation.mutate('HOLIDAY')}>
                <Ban size={14} /> Mark Holiday
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => updateSessionTypeMutation.mutate('CLASS')}>
                Resume Class
              </Button>
            )}
            <Button onClick={() => saveAttendanceMutation.mutate()} loading={saveAttendanceMutation.isPending}>
              <Save size={15} /> Save Attendance
            </Button>
          </div>
        )}

        {tab === 'register' && registerData?.register?.length > 0 && (
          <Button size="sm" variant="secondary" className="ml-auto" onClick={exportRegisterCsv}>
            <Download size={14} /> Export CSV
          </Button>
        )}
      </div>

      {/* TAB 1: MARK ATTENDANCE */}
      {tab === 'mark' && (
        loadingSession ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !session ? (
          <div className="card p-8 text-center space-y-4">
            <Calendar className="w-12 h-12 text-brand-500 mx-auto" />
            <h3 className="text-lg font-semibold">No session recorded for {formatDate(date)}</h3>
            <p className="text-sm text-gray-500 max-w-md mx-auto">
              Start a class session to mark attendance (all enrolled students default to Present), or mark this date as a Holiday.
            </p>
            <div className="flex justify-center gap-3">
              <Button onClick={() => createSessionMutation.mutate('CLASS')} loading={createSessionMutation.isPending}>
                Start Class Session
              </Button>
              <Button variant="secondary" onClick={() => createSessionMutation.mutate('HOLIDAY')}>
                Mark Holiday
              </Button>
            </div>
          </div>
        ) : session.sessionType !== 'CLASS' ? (
          <div className="card p-8 text-center">
            <Badge variant="warning" className="text-sm px-4 py-1">{session.sessionType}</Badge>
            <p className="text-sm text-gray-500 mt-3">This session is marked as {session.sessionType}. Click "Resume Class" above to mark attendance.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {session.attendances?.map((a: any) => {
              const current = records[a.studentId] || a.status;
              return (
                <div key={a.id} className="card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">{a.student?.name}</div>
                    <div className="text-xs text-gray-500">{a.student?.studentCode} • {a.student?.phone}</div>
                  </div>
                  <div className="grid grid-cols-4 gap-2 sm:flex">
                    {statusButtons.map((btn) => (
                      <button
                        key={btn.key}
                        type="button"
                        onClick={() => setRecords((prev) => ({ ...prev, [a.studentId]: btn.key }))}
                        className={cn(
                          'py-2.5 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-all touch-manipulation',
                          current === btn.key
                            ? btn.activeCls
                            : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-50'
                        )}
                      >
                        <span className="sm:hidden">{btn.short}</span>
                        <span className="hidden sm:inline">{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: MONTHLY REGISTER */}
      {tab === 'register' && (
        loadingRegister ? (
          <Skeleton className="h-64" />
        ) : !registerData?.register?.length ? (
          <div className="card p-8"><EmptyState title="No attendance data for this month" /></div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 dark:bg-gray-800 text-gray-500 uppercase">
                <tr>
                  <th className="px-4 py-3 sticky left-0 bg-gray-50 dark:bg-gray-800">Student</th>
                  {registerData.sessions.map((s: any) => (
                    <th key={s.id} className="px-2 py-3 text-center whitespace-nowrap">{s.date.slice(8, 10)}</th>
                  ))}
                  <th className="px-4 py-3 text-right">%</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {registerData.register.map((row: any) => (
                  <tr key={row.student.id}>
                    <td className="px-4 py-2.5 font-medium sticky left-0 bg-white dark:bg-gray-900 whitespace-nowrap">
                      <div>{row.student.name}</div>
                      <div className="text-[10px] text-gray-400">{row.student.studentCode}</div>
                    </td>
                    {registerData.sessions.map((s: any) => {
                      const dKey = s.date.slice(0, 10);
                      const st = row.attendance[dKey];
                      const letter = st === 'PRESENT' ? 'P' : st === 'ABSENT' ? 'A' : st === 'LATE' ? 'L' : st === 'EXCUSED' ? 'E' : '-';
                      const cls = st === 'PRESENT' ? 'text-green-600 font-bold' : st === 'ABSENT' ? 'text-red-600 font-bold' : st === 'LATE' ? 'text-amber-600' : 'text-gray-400';
                      return <td key={s.id} className={cn('px-2 py-2.5 text-center', cls)}>{letter}</td>;
                    })}
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <Badge variant={row.percentage < 75 ? 'danger' : 'success'}>
                        {row.percentage < 75 && <AlertTriangle size={11} />}
                        {row.percentage}%
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* TAB 3: ABSENTEES */}
      {tab === 'absentees' && (
        loadingAbsentees ? (
          <Skeleton className="h-40" />
        ) : (
          <div className="space-y-3">
            {absenteesData.flatMap((s: any) =>
              s.attendances.map((a: any) => ({ ...a, batchName: s.batch?.batchName }))
            ).length === 0 ? (
              <div className="card p-8"><EmptyState title="No absentees recorded" description="Everyone present or attendance not yet marked for this date." /></div>
            ) : (
              absenteesData.flatMap((s: any) =>
                s.attendances.map((a: any) => (
                  <div key={a.id} className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-gray-900 dark:text-white">{a.student?.name}</div>
                      <div className="text-xs text-gray-500">
                        Batch: {s.batch?.batchName} • Phone: {a.student?.phone}
                        {a.student?.guardianPhone ? ` • Guardian: ${a.student.guardianPhone}` : ''}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={getWaLink(a.student?.whatsapp || a.student?.phone, `Hi ${a.student?.name}, we noticed you were absent for today's ${s.batch?.batchName} class at Neural Gen-AI Networks. Please attend regularly.`)}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary px-3 py-1.5 text-xs text-teal-600"
                      >
                        <MessageSquare size={13} /> WhatsApp Student
                      </a>
                      {a.student?.guardianPhone && (
                        <a
                          href={getWaLink(a.student.guardianPhone, `Dear Parent, ${a.student?.name} was absent for today's class (${s.batch?.batchName}) at Neural Gen-AI Networks.`)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn-secondary px-3 py-1.5 text-xs text-amber-600"
                        >
                          <MessageSquare size={13} /> WhatsApp Guardian
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        )
      )}

      {/* QR Code Modal */}
      <Modal open={!!qrModal} onClose={() => setQrModal(null)} title="Daily Attendance QR Check-in" size="sm">
        {qrModal && (
          <div className="text-center space-y-4">
            <img src={qrModal.qrDataUrl} alt="Attendance QR Code" className="mx-auto rounded-xl border p-2 bg-white" />
            <p className="text-xs text-gray-500">Students can scan this QR code and enter their Student ID (e.g. NGN-2026-0001) to mark themselves present. Valid for 30 minutes.</p>
            <div className="p-2 rounded bg-gray-100 dark:bg-gray-800 text-xs font-mono break-all select-all">
              {qrModal.checkinUrl}
            </div>
            <Button variant="secondary" onClick={() => { navigator.clipboard.writeText(qrModal.checkinUrl); toast.success('Link copied'); }}>
              Copy Check-in Link
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

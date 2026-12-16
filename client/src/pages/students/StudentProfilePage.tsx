import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Printer, ArrowRightLeft, Phone, Mail, MapPin, Upload, Award, AlertTriangle, FileText,
} from 'lucide-react';
import api from '../../lib/api';
import { formatDate, formatDateTime, formatINR, cn, ATTENDANCE_COLORS } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';

type ProfileTab = 'overview' | 'attendance' | 'fees' | 'history' | 'documents' | 'certificates';

export default function StudentProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [transferModal, setTransferModal] = useState<any>(null);
  const [newBatchId, setNewBatchId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  const { data: student, isLoading } = useQuery({
    queryKey: ['student', id],
    queryFn: () => api.get(`/students/${id}`).then((r) => r.data.data),
    enabled: !!id,
  });

  const { data: attSummary } = useQuery({
    queryKey: ['student-att-summary', id],
    queryFn: () => api.get(`/students/${id}/attendance-summary`).then((r) => r.data.data),
    enabled: !!id,
  });

  const { data: batches = [] } = useQuery<any[]>({
    queryKey: ['batches'],
    queryFn: () => api.get('/batches').then((r) => r.data.data),
    enabled: !!transferModal,
  });

  const statusMutation = useMutation({
    mutationFn: (status: string) => api.patch(`/students/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', id] });
      toast.success('Student status updated');
    },
  });

  const transferMutation = useMutation({
    mutationFn: () => api.post(`/students/enrollments/${transferModal.id}/transfer`, { newBatchId, reason: transferReason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['student', id] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      toast.success('Student moved to new batch');
      setTransferModal(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Transfer failed'),
  });

  const handleUpload = async (type: 'photo' | 'documents', file: File) => {
    const fd = new FormData();
    fd.append(type === 'photo' ? 'photo' : 'document', file);
    try {
      await api.post(`/students/${id}/${type}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      queryClient.invalidateQueries({ queryKey: ['student', id] });
      toast.success('File uploaded');
    } catch {
      toast.error('Upload failed');
    }
  };

  const downloadAdmissionPdf = async () => {
    try {
      const res = await api.get(`/students/${id}/admission-pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      toast.error('Failed to generate PDF');
    }
  };

  const downloadReceipt = async (paymentId: string) => {
    try {
      const res = await api.get(`/fees/payments/${paymentId}/receipt`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      toast.error('Failed to open receipt');
    }
  };

  if (isLoading) return <div className="space-y-4"><Skeleton className="h-32" /><Skeleton className="h-64" /></div>;
  if (!student) return <div className="card p-6">Student not found</div>;

  const tabs: { key: ProfileTab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'attendance', label: 'Attendance' },
    { key: 'fees', label: 'Fees & Receipts' },
    { key: 'history', label: 'Follow-up / Notes' },
    { key: 'documents', label: 'Documents' },
    { key: 'certificates', label: 'Certificates' },
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/students')}>
          <ArrowLeft size={16} /> Back to Students
        </Button>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={downloadAdmissionPdf}>
            <Printer size={14} /> Admission Form PDF
          </Button>
          <select
            value={student.status}
            onChange={(e) => statusMutation.mutate(e.target.value)}
            className="input w-auto text-xs font-semibold"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="DROPPED">DROPPED</option>
            <option value="ON_HOLD">ON HOLD</option>
          </select>
        </div>
      </div>

      {/* Header Card */}
      <div className="card p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="w-16 h-16 rounded-2xl bg-brand-600 text-white flex items-center justify-center text-xl font-bold flex-shrink-0 overflow-hidden">
          {student.photo ? (
            <img src={`/${student.photo}`} alt={student.name} className="w-full h-full object-cover" />
          ) : (
            student.name.slice(0, 2).toUpperCase()
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{student.name}</h1>
            <Badge variant="brand">{student.studentCode}</Badge>
            <Badge variant={student.status === 'ACTIVE' ? 'success' : 'warning'}>{student.status}</Badge>
          </div>
          <div className="mt-2 flex flex-wrap gap-4 text-xs text-gray-500">
            <span className="flex items-center gap-1"><Phone size={13} /> {student.phone}</span>
            {student.email && <span className="flex items-center gap-1"><Mail size={13} /> {student.email}</span>}
            {student.city && <span className="flex items-center gap-1"><MapPin size={13} /> {student.city}</span>}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors',
              tab === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card p-5 space-y-3">
            <h3 className="font-semibold text-gray-900 dark:text-white border-b pb-2">Personal & Guardian Info</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="text-xs text-gray-500 block">Qualification</span>{student.qualification || '-'}</div>
              <div><span className="text-xs text-gray-500 block">Current Status</span>{student.currentStatus || '-'}</div>
              <div><span className="text-xs text-gray-500 block">Guardian</span>{student.guardianName || '-'}</div>
              <div><span className="text-xs text-gray-500 block">Guardian Phone</span>{student.guardianPhone || '-'}</div>
              <div className="col-span-2"><span className="text-xs text-gray-500 block">Address</span>{student.address || '-'}</div>
            </div>
          </div>

          <div className="card p-5 space-y-3">
            <h3 className="font-semibold text-gray-900 dark:text-white border-b pb-2">Enrollments</h3>
            {student.enrollments?.map((en: any) => (
              <div key={en.id} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/60 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{en.course?.name}</div>
                  <div className="text-xs text-gray-500">
                    Batch: <strong>{en.batch?.batchName}</strong> ({en.mode}) • Joined {formatDate(en.joiningDate)}
                  </div>
                </div>
                <Button size="sm" variant="secondary" onClick={() => { setTransferModal(en); setNewBatchId(''); setTransferReason(''); }}>
                  <ArrowRightLeft size={13} /> Move Batch
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="card p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500 uppercase font-semibold">Overall Attendance</p>
              <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{attSummary?.percentage ?? 0}%</p>
              <p className="text-xs text-gray-500 mt-1">{attSummary?.present ?? 0} present out of {attSummary?.total ?? 0} classes</p>
            </div>
            {(attSummary?.percentage ?? 100) < 75 && (attSummary?.total ?? 0) > 0 && (
              <Badge variant="danger"><AlertTriangle size={14} /> Low Attendance (&lt;75%)</Badge>
            )}
          </div>
          <div className="card overflow-hidden">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
                <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Batch</th><th className="px-4 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {student.attendances?.map((a: any) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5">{formatDate(a.session?.date)}</td>
                    <td className="px-4 py-2.5">{a.session?.batch?.batchName}</td>
                    <td className="px-4 py-2.5"><span className={cn('badge', ATTENDANCE_COLORS[a.status])}>{a.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'fees' && (
        <div className="space-y-4">
          {student.enrollments?.map((en: any) => {
            const fp = en.feePlan;
            if (!fp) return null;
            return (
              <div key={en.id} className="card p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
                  <div>
                    <h3 className="font-semibold">{en.course?.name}</h3>
                    <p className="text-xs text-gray-500">Batch: {en.batch?.batchName}</p>
                  </div>
                  <div className="flex gap-4 text-sm">
                    <div><span className="text-xs text-gray-500 block">Total</span><strong>{formatINR(Number(fp.totalAmount))}</strong></div>
                    <div><span className="text-xs text-gray-500 block">Paid</span><strong className="text-green-600">{formatINR(Number(fp.paidAmount))}</strong></div>
                    <div><span className="text-xs text-gray-500 block">Due</span><strong className="text-red-600">{formatINR(Number(fp.dueAmount))}</strong></div>
                  </div>
                </div>

                <div>
                  <h4 className="text-xs font-bold uppercase text-gray-500 mb-2">Payments & Receipts</h4>
                  {fp.payments?.length === 0 ? <p className="text-xs text-gray-400">No payments recorded yet.</p> : (
                    <div className="space-y-2">
                      {fp.payments?.map((p: any) => (
                        <div key={p.id} className="flex items-center justify-between text-sm p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800">
                          <div>
                            <span className="font-semibold">{formatINR(Number(p.amount))}</span> via <Badge>{p.mode}</Badge>
                            <span className="text-xs text-gray-500 ml-2">{formatDate(p.paidAt)}</span>
                          </div>
                          {p.receipt && (
                            <Button size="sm" variant="ghost" onClick={() => downloadReceipt(p.id)}>
                              <FileText size={13} /> {p.receipt.receiptNumber}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'history' && (
        <div className="card p-5">
          <h3 className="font-semibold mb-4">Enquiry & Follow-up History</h3>
          {student.interactions?.length ? (
            <div className="space-y-3 border-l-2 border-gray-200 dark:border-gray-700 pl-4">
              {student.interactions.map((item: any) => (
                <div key={item.id}>
                  <p className="text-sm">{item.content}</p>
                  <span className="text-xs text-gray-400">{formatDateTime(item.createdAt)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">Direct admission — no prior enquiry history.</p>
          )}
        </div>
      )}

      {tab === 'documents' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="card p-5 space-y-3">
            <h4 className="font-semibold text-sm">Student Photo</h4>
            {student.photo && <img src={`/${student.photo}`} alt="Student" className="w-32 h-32 rounded-xl object-cover border" />}
            <label className="btn-secondary cursor-pointer inline-flex">
              <Upload size={14} /> Upload Photo
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('photo', e.target.files[0])} />
            </label>
          </div>
          <div className="card p-5 space-y-3">
            <h4 className="font-semibold text-sm">ID Proof Document</h4>
            {student.idProof && (
              <a href={`/${student.idProof}`} target="_blank" rel="noreferrer" className="text-xs text-brand-600 underline block">
                View Uploaded ID Proof
              </a>
            )}
            <label className="btn-secondary cursor-pointer inline-flex">
              <Upload size={14} /> Upload ID Proof
              <input type="file" accept=".pdf,image/*" className="hidden" onChange={(e) => e.target.files?.[0] && handleUpload('documents', e.target.files[0])} />
            </label>
          </div>
        </div>
      )}

      {tab === 'certificates' && (
        <div className="card p-6 flex items-center gap-4">
          <Award size={36} className="text-brand-600" />
          <div>
            <h4 className="font-semibold">Course Completion Certificate</h4>
            <p className="text-sm text-gray-500">
              {student.status === 'COMPLETED'
                ? 'Eligible for certificate issuance.'
                : 'Certificate will be unlocked once the student completes the course and clears all dues.'}
            </p>
          </div>
        </div>
      )}

      {/* Batch Transfer Modal */}
      <Modal open={!!transferModal} onClose={() => setTransferModal(null)} title="Move Student to Another Batch" size="sm">
        <div className="space-y-4">
          <Select
            label="Target Batch"
            placeholder="Select new batch"
            value={newBatchId}
            onChange={(e) => setNewBatchId(e.target.value)}
            options={batches
              .filter((b) => b.id !== transferModal?.batchId)
              .map((b) => ({ value: b.id, label: `${b.batchName} (${b.enrolledCount}/${b.capacity})` }))}
          />
          <div>
            <label className="label">Reason for Transfer</label>
            <input className="input" placeholder="e.g. Timing change" value={transferReason} onChange={(e) => setTransferReason(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTransferModal(null)}>Cancel</Button>
            <Button disabled={!newBatchId} loading={transferMutation.isPending} onClick={() => transferMutation.mutate()}>
              Transfer Batch
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

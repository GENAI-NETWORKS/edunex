import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Eye, CreditCard, IndianRupee, AlertCircle, FileText, Search, MessageSquare, Plus, Calendar,
} from 'lucide-react';
import { downloadReceipt } from '../../lib/receiptPdf';
import api from '../../lib/api';
import { receiptWhatsAppLink } from '../../lib/receiptMessage';
import { formatINR, formatDate, cn, getWaLink } from '../../lib/utils';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

type FeeTab = 'plans' | 'dues' | 'payments';

export default function FeesPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<FeeTab>('plans');
  const [search, setSearch] = useState('');

  // Payment modal state
  const [payPlan, setPayPlan] = useState<any>(null);
  const [amount, setAmount] = useState('');
  const [mode, setMode] = useState('UPI');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');

  // Schedule drawer
  const [preview, setPreview] = useState<{ url: string; payment: any } | null>(null);
  const closePreview = () => {
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  };
  const [schedulePlan, setSchedulePlan] = useState<any>(null);

  const { data: summary } = useQuery({
    queryKey: ['fees-summary'],
    queryFn: () => api.get('/fees/summary').then((r) => r.data.data),
  });

  const { data: plans = [], isLoading: loadingPlans } = useQuery<any[]>({
    queryKey: ['fee-plans', search],
    queryFn: () => api.get('/fees/plans', { params: search ? { search } : undefined }).then((r) => r.data.data),
  });

  const { data: dues = [], isLoading: loadingDues } = useQuery<any[]>({
    queryKey: ['fee-dues'],
    queryFn: () => api.get('/fees/dues').then((r) => r.data.data),
    enabled: tab === 'dues',
  });

  const { data: payments = [], isLoading: loadingPayments } = useQuery<any[]>({
    queryKey: ['fee-payments'],
    queryFn: () => api.get('/fees/payments').then((r) => r.data.data),
    enabled: tab === 'payments',
  });

  const openPayModal = (plan: any) => {
    setPayPlan(plan);
    const nextInst = plan.installments?.find((i: any) => i.status !== 'PAID');
    setAmount(String(nextInst ? Number(nextInst.amount) : Number(plan.dueAmount)));
    setMode('UPI');
    setReference('');
    setNotes('');
  };


  const payMutation = useMutation({
    mutationFn: () =>
      api.post(`/fees/plans/${payPlan.id}/payments`, {
        amount: Number(amount),
        mode,
        reference: reference || undefined,
        notes: notes || undefined,
      }),
    onSuccess: (res) => {
      const { payment, receipt } = res.data.data;
      queryClient.invalidateQueries({ queryKey: ['fee-plans'] });
      queryClient.invalidateQueries({ queryKey: ['fee-dues'] });
      queryClient.invalidateQueries({ queryKey: ['fee-payments'] });
      queryClient.invalidateQueries({ queryKey: ['fees-summary'] });
      toast.success(`Payment recorded! Receipt: ${receipt.receiptNumber}`);
      setPayPlan(null);
      downloadReceipt(payment, payPlan.student.name);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Payment failed'),
  });

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <CreditCard className="text-brand-600" /> Fees & Payments
        </h1>
        <p className="text-sm text-gray-500">Collect fees, track installment dues, and generate PDF receipts</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Collected This Month"
          value={formatINR(summary?.collectedThisMonth || 0)}
          icon={IndianRupee}
          color="green"
        />
        <StatCard
          title="Total Pending Dues"
          value={formatINR(summary?.totalPending || 0)}
          icon={AlertCircle}
          color="red"
        />
        <StatCard
          title="Active Fee Plans"
          value={plans.length}
          subtitle={`${plans.filter((p) => Number(p.dueAmount) > 0).length} with pending balance`}
          icon={FileText}
          color="brand"
        />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1">
        {[
          { key: 'plans', label: 'Fee Plans' },
          { key: 'dues', label: 'Dues Tracker' },
          { key: 'payments', label: 'Payments & Receipts' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as FeeTab)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              tab === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: FEE PLANS */}
      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="card p-4">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                placeholder="Search student name, ID, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input pl-9"
              />
            </div>
          </div>

          {loadingPlans ? (
            <Skeleton className="h-64" />
          ) : plans.length === 0 ? (
            <div className="card p-8"><EmptyState title="No fee plans found" /></div>
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Course / Batch</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Due</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {plans.map((p) => {
                    const due = Number(p.dueAmount);
                    return (
                      <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-gray-900 dark:text-white">{p.student?.name}</div>
                          <div className="text-xs text-gray-500">{p.student?.studentCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-medium">{p.enrollment?.course?.name}</div>
                          <div className="text-[11px] text-gray-500">{p.enrollment?.batch?.batchName}</div>
                        </td>
                        <td className="px-4 py-3 text-right font-medium">{formatINR(Number(p.totalAmount))}</td>
                        <td className="px-4 py-3 text-right text-green-600 font-medium">{formatINR(Number(p.paidAmount))}</td>
                        <td className="px-4 py-3 text-right">
                          <Badge variant={due > 0 ? 'danger' : 'success'}>
                            {due > 0 ? formatINR(due) : 'Paid'}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <Button size="sm" variant="ghost" onClick={() => setSchedulePlan(p)}>
                            <Calendar size={14} /> Schedule
                          </Button>
                          {due > 0 && (
                            <Button size="sm" onClick={() => openPayModal(p)}>
                              <Plus size={14} /> Record Payment
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DUES TRACKER */}
      {tab === 'dues' && (
        loadingDues ? (
          <Skeleton className="h-48" />
        ) : dues.length === 0 ? (
          <div className="card p-8"><EmptyState title="No pending dues" description="All students are up to date on payments!" /></div>
        ) : (
          <div className="space-y-3">
            {dues.map((p) => {
              const nextInst = p.installments?.[0];
              const isOverdue = nextInst && new Date(nextInst.dueDate) < today;
              return (
                <div
                  key={p.id}
                  className={cn(
                    'card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4',
                    isOverdue ? 'border-l-red-500 bg-red-50/30 dark:bg-red-950/10' : 'border-l-amber-500'
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-gray-900 dark:text-white">{p.student?.name}</span>
                      <span className="text-xs text-gray-500">({p.student?.studentCode})</span>
                      {isOverdue && <Badge variant="danger">Overdue</Badge>}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {p.enrollment?.course?.name} • Total Pending: <strong className="text-red-600">{formatINR(Number(p.dueAmount))}</strong>
                      {nextInst && ` • Next due: ${formatINR(Number(nextInst.amount))} on ${formatDate(nextInst.dueDate)}`}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={getWaLink(
                        p.student?.phone || '',
                        `Hi ${p.student?.name}, this is a fee reminder from Neural Gen-AI Networks. Your pending installment of ${formatINR(Number(nextInst?.amount || p.dueAmount))} is due${nextInst ? ` on ${formatDate(nextInst.dueDate)}` : ''}. Please pay at the earliest.`
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-secondary px-3 py-1.5 text-xs text-teal-600"
                    >
                      <MessageSquare size={13} /> Send Reminder
                    </a>
                    <Button size="sm" onClick={() => openPayModal(p)}>
                      <Plus size={14} /> Record Payment
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 3: PAYMENTS & RECEIPTS */}
      {tab === 'payments' && (
        loadingPayments ? (
          <Skeleton className="h-64" />
        ) : payments.length === 0 ? (
          <div className="card p-8"><EmptyState title="No payments recorded yet" /></div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3">Receipt No</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Receipt actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                {payments.map((pay) => {
                  const whatsapp = receiptWhatsAppLink(pay);
                  return (
                    <tr key={pay.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-brand-600">
                        {pay.receipt?.receiptNumber || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium">{pay.feePlan?.student?.name}</div>
                        <div className="text-xs text-gray-500">{pay.feePlan?.student?.studentCode}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{pay.feePlan?.enrollment?.course?.name}</td>
                      <td className="px-4 py-3"><Badge>{pay.mode}</Badge></td>
                      <td className="px-4 py-3 text-xs text-gray-500">{formatDate(pay.paidAt)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-green-600">{formatINR(Number(pay.amount))}</td>
                      <td className="px-4 py-3 text-right">
                        {pay.receipt && (
                          <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                            <button type="button" title="Preview receipt" aria-label="Preview receipt"
                              className="rounded-md p-2 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                              onClick={async () => {
                                try {
                                  const res = await api.get('/fees/payments/' + pay.id + '/receipt', { responseType: 'blob' });
                                  setPreview({ url: URL.createObjectURL(res.data), payment: pay });
                                } catch { toast.error('Could not preview the receipt'); }
                              }}>
                              <Eye size={15} />
                            </button>
                            <Button size="sm" variant="ghost" onClick={() => downloadReceipt(pay, pay.feePlan.student.name)}>
                              <FileText size={14} /> PDF
                            </Button>
                            {whatsapp ? (
                              <a href={whatsapp} target="_blank" rel="noopener noreferrer"
                                aria-label={`Open WhatsApp receipt for ${pay.feePlan.student.name}`}
                                title="Review the receipt message and press Send in WhatsApp"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300">
                                <MessageSquare size={14} /> WhatsApp
                              </a>
                            ) : <span className="text-xs text-gray-500">Check phone number</span>}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      )}

      {/* Record Payment Modal */}
      <Modal open={!!payPlan} onClose={() => setPayPlan(null)} title={`Record Payment — ${payPlan?.student?.name}`}>
        <div className="space-y-4">
          <div className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 flex justify-between text-sm">
            <span>Remaining Due:</span>
            <strong className="text-red-600">{formatINR(Number(payPlan?.dueAmount || 0))}</strong>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount (₹)" type="number" required value={amount} onChange={(e) => setAmount(e.target.value)} />
            <Select
              label="Payment Mode"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
              options={[
                { value: 'UPI', label: 'UPI' },
                { value: 'CASH', label: 'Cash' },
                { value: 'CARD', label: 'Card' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                { value: 'CHEQUE', label: 'Cheque' },
              ]}
            />
          </div>
          <Input label="Reference / Transaction ID" placeholder="e.g. UPI4123456789" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Input label="Notes" placeholder="Optional remarks..." value={notes} onChange={(e) => setNotes(e.target.value)} />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setPayPlan(null)}>Cancel</Button>
            <Button disabled={!amount || Number(amount) <= 0} loading={payMutation.isPending} onClick={() => payMutation.mutate()}>
              Save & Generate Receipt
            </Button>
          </div>
        </div>
      </Modal>

      {preview && (
        <Modal open onClose={closePreview} title="Payment receipt" size="lg">
          <iframe title="Receipt preview" src={preview.url + '#toolbar=0'} className="w-full h-[60dvh] rounded-lg" />
          <div className="mt-3 flex justify-end">
            <Button onClick={() => downloadReceipt(preview.payment, preview.payment.feePlan.student.name)}>Download PDF</Button>
          </div>
        </Modal>
      )}

      {/* Installment Schedule Drawer */}
      <Drawer open={!!schedulePlan} onClose={() => setSchedulePlan(null)} title={`Installment Schedule — ${schedulePlan?.student?.name}`}>
        {schedulePlan && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3 sm:text-center p-4 rounded-xl bg-gray-50 dark:bg-gray-800 tabular-nums [&>div]:flex [&>div]:justify-between sm:[&>div]:block">
              <div><span className="text-xs text-gray-500 block">Total</span><strong>{formatINR(Number(schedulePlan.totalAmount))}</strong></div>
              <div><span className="text-xs text-gray-500 block">Paid</span><strong className="text-green-600">{formatINR(Number(schedulePlan.paidAmount))}</strong></div>
              <div><span className="text-xs text-gray-500 block">Due</span><strong className={Number(schedulePlan.dueAmount) > 0 ? 'text-red-600' : 'text-green-600'}>{formatINR(Number(schedulePlan.dueAmount))}</strong></div>
            </div>
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {!schedulePlan.installments?.length && (
                <p className="py-6 text-center text-sm text-gray-500">{Number(schedulePlan.dueAmount) === 0 ? 'Paid in full. No installments due.' : 'No installments scheduled.'}</p>
              )}
              {schedulePlan.installments?.map((inst: any, i: number) => (
                <div key={inst.id} className="py-3 flex flex-wrap gap-2 items-center justify-between">
                  <div>
                    <div className="text-sm font-medium">Installment #{i + 1}</div>
                    <div className="text-xs text-gray-500">Due: {formatDate(inst.dueDate)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold text-sm">{formatINR(Number(inst.amount))}</div>
                    <Badge variant={inst.status === 'PAID' ? 'success' : new Date(inst.dueDate) < today ? 'danger' : 'warning'}>
                      {inst.status === 'PAID' ? 'PAID' : new Date(inst.dueDate) < today ? 'OVERDUE' : 'PENDING'}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

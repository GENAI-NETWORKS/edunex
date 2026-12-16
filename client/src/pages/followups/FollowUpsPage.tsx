import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  Phone, MessageSquare, CheckCircle2, Plus, Calendar, Clock, AlertCircle, Send,
} from 'lucide-react';
import api from '../../lib/api';
import { formatDateTime, cn, getWaLink } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

type TabKey = 'today' | 'overdue' | 'upcoming' | 'completed';

const OUTCOMES = [
  { value: 'ANSWERED', label: 'Answered' },
  { value: 'NOT_ANSWERED', label: 'Not Answered' },
  { value: 'BUSY', label: 'Busy' },
  { value: 'CALL_BACK_LATER', label: 'Call Back Later' },
  { value: 'INTERESTED', label: 'Interested' },
  { value: 'NOT_INTERESTED', label: 'Not Interested' },
  { value: 'WRONG_NUMBER', label: 'Wrong Number' },
];

const TYPES = [
  { value: 'CALL', label: 'Phone Call' },
  { value: 'WHATSAPP', label: 'WhatsApp' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'VISIT', label: 'Campus Visit' },
  { value: 'DEMO', label: 'Demo Session' },
  { value: 'OTHER', label: 'Other' },
];

export default function FollowUpsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('today');

  // Modals
  const [newOpen, setNewOpen] = useState(false);
  const [completeItem, setCompleteItem] = useState<any>(null);
  const [waItem, setWaItem] = useState<any>(null);

  // New follow-up state
  const [enquiryId, setEnquiryId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [fuType, setFuType] = useState('CALL');
  const [fuNotes, setFuNotes] = useState('');

  // Complete follow-up state
  const [outcome, setOutcome] = useState('ANSWERED');
  const [completeNotes, setCompleteNotes] = useState('');
  const [scheduleNext, setScheduleNext] = useState(true);
  const [nextScheduledAt, setNextScheduledAt] = useState('');
  const [nextType, setNextType] = useState('CALL');
  const [nextNotes, setNextNotes] = useState('');

  // WhatsApp template state
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [waMessage, setWaMessage] = useState('');

  const { data: items = [], isLoading } = useQuery<any[]>({
    queryKey: ['followups', tab],
    queryFn: () => api.get(`/followups/${tab}`).then((r) => r.data.data),
  });

  const { data: overdueCountData } = useQuery({
    queryKey: ['followups-overdue-count'],
    queryFn: () => api.get('/followups/overdue-count').then((r) => r.data.data),
  });

  const { data: enquiriesList = [] } = useQuery<any[]>({
    queryKey: ['enquiries-dropdown'],
    queryFn: () => api.get('/enquiries', { params: { limit: 100 } }).then((r) => r.data.data),
    enabled: newOpen,
  });

  const { data: templates = [] } = useQuery<any[]>({
    queryKey: ['message-templates'],
    queryFn: () => api.get('/settings/templates').then((r) => r.data.data),
    enabled: !!waItem,
  });

  const createMutation = useMutation({
    mutationFn: () => api.post('/followups', { enquiryId, scheduledAt, type: fuType, notes: fuNotes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      queryClient.invalidateQueries({ queryKey: ['followups-overdue-count'] });
      toast.success('Follow-up scheduled');
      setNewOpen(false);
      setEnquiryId(''); setScheduledAt(''); setFuNotes('');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to schedule'),
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      api.patch(`/followups/${completeItem.id}/complete`, {
        outcome,
        notes: completeNotes || undefined,
        ...(scheduleNext && nextScheduledAt
          ? { nextFollowUp: { scheduledAt: nextScheduledAt, type: nextType, notes: nextNotes || undefined } }
          : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      queryClient.invalidateQueries({ queryKey: ['followups-overdue-count'] });
      toast.success('Follow-up marked done');
      setCompleteItem(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to complete'),
  });

  const openWaModal = (item: any) => {
    setWaItem(item);
    setSelectedTemplateId('');
    const course = Array.isArray(item.enquiry?.coursesInterested) ? item.enquiry.coursesInterested[0] || 'our courses' : 'our courses';
    setWaMessage(`Hi ${item.enquiry?.name}, this is Neural Gen-AI Networks following up regarding ${course}. Let us know a good time to connect!`);
  };

  const applyTemplate = (tplId: string) => {
    setSelectedTemplateId(tplId);
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl || !waItem) return;
    const course = Array.isArray(waItem.enquiry?.coursesInterested) ? waItem.enquiry.coursesInterested[0] || 'your course' : 'your course';
    const filled = tpl.body
      .replace(/\{\{name\}\}/g, waItem.enquiry?.name || '')
      .replace(/\{\{course\}\}/g, course)
      .replace(/\{\{demo_date\}\}/g, formatDateTime(waItem.scheduledAt));
    setWaMessage(filled);
  };

  const tabs: { key: TabKey; label: string; badge?: number }[] = [
    { key: 'today', label: 'Today' },
    { key: 'overdue', label: 'Overdue', badge: overdueCountData?.count || 0 },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'completed', label: 'Completed' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Follow-ups</h1>
          <p className="text-sm text-gray-500">Track scheduled calls, WhatsApp messages, demos, and overdue leads</p>
        </div>
        <Button onClick={() => setNewOpen(true)}>
          <Plus size={16} /> Schedule Follow-up
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1 overflow-x-auto">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 whitespace-nowrap',
              tab === t.key
                ? 'border-brand-600 text-brand-600 dark:text-brand-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
            )}
          >
            {t.label}
            {t.badge !== undefined && t.badge > 0 && (
              <span className="bg-red-500 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[20px] text-center">
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : items.length === 0 ? (
        <div className="card p-8">
          <EmptyState
            title={`No ${tab} follow-ups`}
            description={tab === 'overdue' ? 'Great job! You have no overdue follow-ups.' : 'Schedule a follow-up from an enquiry or using the button above.'}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isOverdue = tab === 'overdue';
            const courses = Array.isArray(item.enquiry?.coursesInterested) ? item.enquiry.coursesInterested.join(', ') : '';
            return (
              <div
                key={item.id}
                className={cn(
                  'card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-l-4',
                  isOverdue ? 'border-l-red-500 bg-red-50/30 dark:bg-red-950/10' : 'border-l-brand-500'
                )}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-gray-900 dark:text-white">{item.enquiry?.name}</span>
                    <Badge variant={isOverdue ? 'danger' : 'brand'}>{item.type}</Badge>
                    {item.outcome !== 'PENDING' && <Badge variant="success">{item.outcome.replace('_', ' ')}</Badge>}
                    {isOverdue && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600">
                        <AlertCircle size={13} /> Overdue
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500 flex flex-wrap items-center gap-3">
                    <span>{item.enquiry?.phone}</span>
                    {courses && <span>• {courses}</span>}
                    <span className="flex items-center gap-1">
                      <Clock size={12} /> {formatDateTime(item.scheduledAt)}
                    </span>
                  </div>
                  {item.notes && <p className="text-xs text-gray-600 dark:text-gray-400 mt-1">{item.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                  <a href={`tel:${item.enquiry?.phone}`} className="btn-secondary px-3 py-1.5 text-xs">
                    <Phone size={13} /> Call
                  </a>
                  <Button size="sm" variant="secondary" className="text-teal-600" onClick={() => openWaModal(item)}>
                    <MessageSquare size={13} /> WhatsApp
                  </Button>
                  {item.outcome === 'PENDING' && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setCompleteItem(item);
                        setOutcome('ANSWERED');
                        setCompleteNotes('');
                        setScheduleNext(true);
                        setNextScheduledAt('');
                        setNextNotes('');
                      }}
                    >
                      <CheckCircle2 size={13} /> Mark Done
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule Follow-up Modal */}
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="Schedule Follow-up">
        <div className="space-y-4">
          <Select
            label="Enquiry / Lead"
            required
            placeholder="Select lead"
            value={enquiryId}
            onChange={(e) => setEnquiryId(e.target.value)}
            options={enquiriesList.map((e) => ({ value: e.id, label: `${e.name} (${e.phone})` }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Date & Time" type="datetime-local" required value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            <Select label="Type" value={fuType} onChange={(e) => setFuType(e.target.value)} options={TYPES} />
          </div>
          <div>
            <label className="label">Notes</label>
            <textarea rows={2} className="input" placeholder="What to discuss..." value={fuNotes} onChange={(e) => setFuNotes(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button
              disabled={!enquiryId || !scheduledAt}
              loading={createMutation.isPending}
              onClick={() => createMutation.mutate()}
            >
              <Calendar size={14} /> Schedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* Complete & Schedule Next Modal */}
      <Modal open={!!completeItem} onClose={() => setCompleteItem(null)} title={`Complete Follow-up: ${completeItem?.enquiry?.name}`}>
        <div className="space-y-4">
          <Select label="Outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} options={OUTCOMES} />
          <div>
            <label className="label">Call / Interaction Notes</label>
            <textarea rows={2} className="input" placeholder="Summary of conversation..." value={completeNotes} onChange={(e) => setCompleteNotes(e.target.value)} />
          </div>

          <div className="pt-3 border-t border-gray-200 dark:border-gray-800">
            <label className="flex items-center gap-2 text-sm font-medium text-gray-800 dark:text-gray-200 cursor-pointer">
              <input type="checkbox" checked={scheduleNext} onChange={(e) => setScheduleNext(e.target.checked)} className="rounded text-brand-600" />
              Schedule next follow-up
            </label>

            {scheduleNext && (
              <div className="mt-3 space-y-3 pl-2 border-l-2 border-brand-200 dark:border-brand-800">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Next Date & Time" type="datetime-local" value={nextScheduledAt} onChange={(e) => setNextScheduledAt(e.target.value)} />
                  <Select label="Type" value={nextType} onChange={(e) => setNextType(e.target.value)} options={TYPES} />
                </div>
                <Input label="Next Follow-up Notes" placeholder="e.g. Send syllabus & confirm demo" value={nextNotes} onChange={(e) => setNextNotes(e.target.value)} />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCompleteItem(null)}>Cancel</Button>
            <Button loading={completeMutation.isPending} onClick={() => completeMutation.mutate()}>
              Save & Complete
            </Button>
          </div>
        </div>
      </Modal>

      {/* WhatsApp Template Modal */}
      <Modal open={!!waItem} onClose={() => setWaItem(null)} title={`WhatsApp ${waItem?.enquiry?.name}`}>
        <div className="space-y-4">
          <Select
            label="Load Message Template"
            placeholder="Choose a template (optional)"
            value={selectedTemplateId}
            onChange={(e) => applyTemplate(e.target.value)}
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
          />
          <div>
            <label className="label">Message Preview</label>
            <textarea rows={4} className="input" value={waMessage} onChange={(e) => setWaMessage(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setWaItem(null)}>Cancel</Button>
            <a
              href={waItem ? getWaLink(waItem.enquiry?.whatsapp || waItem.enquiry?.phone, waMessage) : '#'}
              target="_blank"
              rel="noreferrer"
              onClick={() => setWaItem(null)}
              className="btn-primary bg-teal-600 hover:bg-teal-700"
            >
              <Send size={14} /> Open in WhatsApp
            </a>
          </div>
        </div>
      </Modal>
    </div>
  );
}

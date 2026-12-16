import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Phone, MessageSquare, Edit2, UserPlus, Send, Calendar } from 'lucide-react';
import api from '../../lib/api';
import { Drawer } from '../../components/ui/Drawer';
import { Button } from '../../components/ui/Button';
import { LEAD_STATUS_COLORS, LEAD_STATUS_LABELS, SCORE_COLORS, cn, formatDateTime, getWaLink } from '../../lib/utils';

interface EnquiryDetailDrawerProps {
  enquiryId: string | null;
  onClose: () => void;
  onEdit: (enquiry: any) => void;
  onConvert?: (enquiry: any) => void;
}

export function EnquiryDetailDrawer({ enquiryId, onClose, onEdit, onConvert }: EnquiryDetailDrawerProps) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const [fuOpen, setFuOpen] = useState(false);
  const [fuDate, setFuDate] = useState('');
  const [fuType, setFuType] = useState('CALL');
  const [fuNotes, setFuNotes] = useState('');

  const { data: enquiry, isLoading } = useQuery({
    queryKey: ['enquiry', enquiryId],
    queryFn: () => api.get(`/enquiries/${enquiryId}`).then((r) => r.data.data),
    enabled: !!enquiryId,
  });

  const statusMutation = useMutation({
    mutationFn: (leadStatus: string) => api.patch(`/enquiries/${enquiryId}/status`, { leadStatus }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enquiry', enquiryId] });
      queryClient.invalidateQueries({ queryKey: ['enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries-kanban'] });
      toast.success('Status updated');
    },
  });

  const noteMutation = useMutation({
    mutationFn: (content: string) => api.post(`/enquiries/${enquiryId}/notes`, { content }),
    onSuccess: () => {
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['enquiry', enquiryId] });
      toast.success('Note added');
    },
  });

  const scheduleFuMutation = useMutation({
    mutationFn: () => api.post('/followups', { enquiryId, scheduledAt: fuDate, type: fuType, notes: fuNotes }),
    onSuccess: () => {
      setFuOpen(false); setFuDate(''); setFuNotes('');
      queryClient.invalidateQueries({ queryKey: ['enquiry', enquiryId] });
      queryClient.invalidateQueries({ queryKey: ['followups'] });
      toast.success('Follow-up scheduled');
    },
  });

  return (
    <Drawer open={!!enquiryId} onClose={onClose} title={enquiry?.name || 'Enquiry Details'} width="xl">
      {isLoading || !enquiry ? (
        <div className="py-10 text-center text-sm text-gray-500">Loading details...</div>
      ) : (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-gray-200 dark:border-gray-800">
            <div className="flex items-center gap-2">
              <span className={cn('badge', LEAD_STATUS_COLORS[enquiry.leadStatus])}>
                {LEAD_STATUS_LABELS[enquiry.leadStatus]}
              </span>
              <span className={cn('badge', SCORE_COLORS[enquiry.leadScore])}>{enquiry.leadScore}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`tel:${enquiry.phone}`} className="btn-secondary px-3 py-1.5 text-xs">
                <Phone size={13} /> Call
              </a>
              <a href={getWaLink(enquiry.whatsapp || enquiry.phone, `Hi ${enquiry.name}, greetings from Neural Gen-AI Networks!`)} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-xs text-teal-600">
                <MessageSquare size={13} /> WhatsApp
              </a>
              <Button size="sm" variant="secondary" onClick={() => onEdit(enquiry)}>
                <Edit2 size={13} /> Edit
              </Button>
              {enquiry.leadStatus !== 'ENROLLED' && onConvert && (
                <Button size="sm" onClick={() => onConvert(enquiry)}>
                  <UserPlus size={13} /> Convert to Student
                </Button>
              )}
            </div>
          </div>

          {/* Info Grid */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><span className="text-xs text-gray-500 block">Phone</span><span className="font-medium">{enquiry.phone}</span></div>
            <div><span className="text-xs text-gray-500 block">Email</span><span className="font-medium">{enquiry.email || '-'}</span></div>
            <div><span className="text-xs text-gray-500 block">City</span><span>{enquiry.city || '-'}</span></div>
            <div><span className="text-xs text-gray-500 block">Qualification</span><span>{enquiry.qualification || '-'}</span></div>
            <div><span className="text-xs text-gray-500 block">Source</span><span>{enquiry.source}</span></div>
            <div><span className="text-xs text-gray-500 block">Counselor</span><span>{enquiry.counselor?.name || 'Unassigned'}</span></div>
            <div className="col-span-2">
              <span className="text-xs text-gray-500 block">Courses Interested</span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {Array.isArray(enquiry.coursesInterested) && enquiry.coursesInterested.length > 0
                  ? enquiry.coursesInterested.map((c: string) => <span key={c} className="badge bg-brand-50 text-brand-700">{c}</span>)
                  : '-'}
              </div>
            </div>
          </div>

          {/* Quick Status Update */}
          <div>
            <label className="label">Update Pipeline Stage</label>
            <select
              className="input"
              value={enquiry.leadStatus}
              onChange={(e) => statusMutation.mutate(e.target.value)}
            >
              {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
            </select>
          </div>

          {/* Add Note & Schedule Follow-up */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="label mb-0">Add Interaction Note</label>
              <Button size="sm" variant="ghost" onClick={() => setFuOpen((v) => !v)}>
                <Calendar size={13} /> {fuOpen ? 'Hide' : 'Schedule Follow-up'}
              </Button>
            </div>
            {fuOpen && (
              <div className="p-3 rounded-lg bg-brand-50/50 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-800 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input type="datetime-local" className="input text-xs" value={fuDate} onChange={(e) => setFuDate(e.target.value)} />
                  <select className="input text-xs" value={fuType} onChange={(e) => setFuType(e.target.value)}>
                    <option value="CALL">Call</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="EMAIL">Email</option>
                    <option value="DEMO">Demo</option>
                    <option value="VISIT">Visit</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input type="text" className="input text-xs" placeholder="Follow-up notes..." value={fuNotes} onChange={(e) => setFuNotes(e.target.value)} />
                  <Button size="sm" disabled={!fuDate} loading={scheduleFuMutation.isPending} onClick={() => scheduleFuMutation.mutate()}>Save</Button>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                className="input"
                placeholder="Write a call note or observation..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && note.trim()) noteMutation.mutate(note); }}
              />
              <Button size="sm" disabled={!note.trim()} loading={noteMutation.isPending} onClick={() => noteMutation.mutate(note)}>
                <Send size={14} />
              </Button>
            </div>
          </div>

          {/* Timeline */}
          <div>
            <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Activity Timeline</h4>
            <div className="space-y-3 border-l-2 border-gray-200 dark:border-gray-700 pl-4">
              {enquiry.interactions?.map((item: any) => (
                <div key={item.id} className="relative">
                  <div className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-brand-500 border-2 border-white dark:border-gray-900" />
                  <p className="text-sm text-gray-800 dark:text-gray-200">{item.content}</p>
                  <span className="text-xs text-gray-400">{formatDateTime(item.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}

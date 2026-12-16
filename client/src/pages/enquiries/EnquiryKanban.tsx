import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Phone, MessageSquare, Flame } from 'lucide-react';
import api from '../../lib/api';
import { LEAD_STATUS_LABELS, SCORE_COLORS, cn, getWaLink } from '../../lib/utils';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

const STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'DEMO_SCHEDULED',
  'DEMO_ATTENDED',
  'NEGOTIATION',
  'ENROLLED',
  'LOST',
  'ON_HOLD',
];

interface EnquiryKanbanProps {
  board: Record<string, any[]>;
  onSelect: (enquiry: any) => void;
}

export function EnquiryKanban({ board, onSelect }: EnquiryKanbanProps) {
  const queryClient = useQueryClient();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [lostModal, setLostModal] = useState<{ id: string; name: string } | null>(null);
  const [lostReason, setLostReason] = useState('');

  const statusMutation = useMutation({
    mutationFn: ({ id, leadStatus, lostReason }: { id: string; leadStatus: string; lostReason?: string }) =>
      api.patch(`/enquiries/${id}/status`, { leadStatus, ...(lostReason ? { lostReason } : {}) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enquiries-kanban'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries'] });
      toast.success('Lead status updated');
    },
    onError: () => toast.error('Failed to move lead'),
  });

  const handleDrop = (targetStatus: string) => {
    if (!draggingId) return;
    if (targetStatus === 'LOST') {
      const card = Object.values(board).flat().find((e) => e.id === draggingId);
      setLostModal({ id: draggingId, name: card?.name || 'Lead' });
      setLostReason('');
      setDraggingId(null);
      return;
    }
    statusMutation.mutate({ id: draggingId, leadStatus: targetStatus });
    setDraggingId(null);
  };

  const confirmLost = () => {
    if (!lostModal || !lostReason.trim()) {
      toast.error('Please enter a lost reason');
      return;
    }
    statusMutation.mutate({ id: lostModal.id, leadStatus: 'LOST', lostReason });
    setLostModal(null);
  };

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STATUSES.map((status) => {
          const cards = board[status] || [];
          return (
            <div
              key={status}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(status)}
              className="flex-shrink-0 w-72 bg-gray-100/80 dark:bg-gray-900/80 rounded-xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[70vh]"
            >
              <div className="px-3 py-2.5 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-gray-700 dark:text-gray-300">
                  {LEAD_STATUS_LABELS[status]}
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border border-gray-200 dark:border-gray-700">
                  {cards.length}
                </span>
              </div>

              <div className="p-2 space-y-2 overflow-y-auto flex-1">
                {cards.map((e) => (
                  <div
                    key={e.id}
                    draggable
                    onDragStart={() => setDraggingId(e.id)}
                    onClick={() => onSelect(e)}
                    className="bg-white dark:bg-gray-800 p-3 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm cursor-pointer hover:border-brand-400 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-sm text-gray-900 dark:text-white truncate">{e.name}</span>
                      <span className={cn('badge text-[10px]', SCORE_COLORS[e.leadScore])}>
                        <Flame size={10} /> {e.leadScore}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-gray-500">{e.phone}</div>
                    {Array.isArray(e.coursesInterested) && e.coursesInterested.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {e.coursesInterested.slice(0, 2).map((c: string) => (
                          <span key={c} className="text-[10px] px-1.5 py-0.5 rounded bg-brand-50 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="mt-2.5 pt-2 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-[11px] text-gray-400">
                      <span>{e.counselor?.name || 'Unassigned'}</span>
                      <div className="flex items-center gap-1.5" onClick={(ev) => ev.stopPropagation()}>
                        <a href={`tel:${e.phone}`} className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-brand-600" title="Call">
                          <Phone size={12} />
                        </a>
                        <a href={getWaLink(e.whatsapp || e.phone)} target="_blank" rel="noreferrer" className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-teal-600" title="WhatsApp">
                          <MessageSquare size={12} />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={!!lostModal} onClose={() => setLostModal(null)} title={`Mark "${lostModal?.name}" as Lost`} size="sm">
        <div className="space-y-4">
          <div>
            <label className="label">Lost Reason <span className="text-red-500">*</span></label>
            <select className="input mb-2" value={lostReason} onChange={(e) => setLostReason(e.target.value)}>
              <option value="">Select or type below...</option>
              <option value="Fee too high">Fee too high</option>
              <option value="Joined competitor">Joined competitor</option>
              <option value="Timing mismatch">Timing mismatch</option>
              <option value="Not interested anymore">Not interested anymore</option>
              <option value="Unreachable">Unreachable</option>
            </select>
            <input
              type="text"
              className="input"
              placeholder="Or enter custom reason..."
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLostModal(null)}>Cancel</Button>
            <Button variant="danger" onClick={confirmLost} loading={statusMutation.isPending}>Confirm Lost</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

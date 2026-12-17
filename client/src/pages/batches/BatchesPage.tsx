import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Plus, Layers, Calendar, Clock, User, AlertTriangle, Users, Edit2 } from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { formatDate, cn } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Drawer } from '../../components/ui/Drawer';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const batchSchema = z.object({
  batchName: z.string().min(2, 'Batch name is required'),
  courseId: z.string().min(1, 'Course is required'),
  trainerId: z.string().optional(),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().optional(),
  daysOfWeek: z.array(z.string()).min(1, 'Select at least one day'),
  timing: z.string().min(2, 'Timing is required'),
  mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']),
  capacity: z.coerce.number().int().positive('Capacity must be > 0'),
  status: z.enum(['UPCOMING', 'RUNNING', 'COMPLETED']),
});

type BatchForm = z.infer<typeof batchSchema>;

export default function BatchesPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState('');
  const [courseFilter, setCourseFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [selectedBatch, setSelectedBatch] = useState<any>(null);

  const { data: batches = [], isLoading } = useQuery<any[]>({
    queryKey: ['batches', statusFilter, courseFilter],
    queryFn: () => api.get('/batches', { params: { ...(statusFilter && { status: statusFilter }), ...(courseFilter && { courseId: courseFilter }) } }).then((r) => r.data.data),
  });

  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['courses', 'batch-options'],
    queryFn: () => api.get('/courses/batch-options').then((r) => r.data.data),
  });

  const { data: trainers = [] } = useQuery<any[]>({
    queryKey: ['users-trainers'],
    queryFn: () => api.get('/users/options', { params: { role: 'TRAINER' } }).then((r) => r.data.data),
  });

  const { data: batchStudents = [], isLoading: loadingStudents } = useQuery<any[]>({
    queryKey: ['batch-students', selectedBatch?.id],
    queryFn: () => api.get(`/batches/${selectedBatch.id}/students`).then((r) => r.data.data),
    enabled: !!selectedBatch,
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<BatchForm>({
    resolver: zodResolver(batchSchema),
    defaultValues: { daysOfWeek: ['Mon', 'Wed', 'Fri'], mode: 'OFFLINE', status: 'UPCOMING', capacity: 20 },
  });

  const selectedDays = watch('daysOfWeek') || [];
  const toggleDay = (day: string) => {
    const next = selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day];
    setValue('daysOfWeek', next, { shouldValidate: true });
  };

  const saveMutation = useMutation({
    mutationFn: (data: BatchForm) => {
      const payload = { ...data, trainerId: data.trainerId || undefined, endDate: data.endDate || undefined };
      return editing ? api.patch(`/batches/${editing.id}`, payload) : api.post('/batches', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      toast.success(editing ? 'Batch updated' : 'Batch created');
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to save batch'),
  });

  const openAdd = () => {
    setEditing(null);
    reset({ batchName: '', courseId: '', trainerId: '', startDate: '', endDate: '', daysOfWeek: ['Mon', 'Wed', 'Fri'], timing: '10:00 AM - 1:00 PM', mode: 'OFFLINE', capacity: 20, status: 'UPCOMING' });
    setModalOpen(true);
  };

  const openEdit = (batch: any) => {
    setEditing(batch);
    reset({
      batchName: batch.batchName,
      courseId: batch.courseId,
      trainerId: batch.trainerId || '',
      startDate: batch.startDate?.slice(0, 10) || '',
      endDate: batch.endDate?.slice(0, 10) || '',
      daysOfWeek: Array.isArray(batch.daysOfWeek) ? batch.daysOfWeek : [],
      timing: batch.timing,
      mode: batch.mode,
      capacity: batch.capacity,
      status: batch.status,
    });
    setModalOpen(true);
  };

  const statusBadge = (status: string) => {
    const map: Record<string, 'info' | 'success' | 'default'> = { UPCOMING: 'info', RUNNING: 'success', COMPLETED: 'default' };
    return <Badge variant={map[status] || 'default'}>{status}</Badge>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Batches</h1>
          <p className="text-sm text-gray-500">Schedule cohorts, assign trainers, and track seat capacity</p>
        </div>
        {isAdmin && (
          <Button onClick={openAdd}><Plus size={16} /> Add Batch</Button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input sm:w-48">
          <option value="">All Statuses</option>
          <option value="UPCOMING">Upcoming</option>
          <option value="RUNNING">Running</option>
          <option value="COMPLETED">Completed</option>
        </select>
        <select value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="input sm:w-64">
          <option value="">All Courses</option>
          {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* Batch Cards */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56" />)}
        </div>
      ) : batches.length === 0 ? (
        <div className="card p-8"><EmptyState title="No batches found" description="Create a new batch to start enrolling students." /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {batches.map((batch) => {
            const pct = Math.min(100, Math.round(((batch.enrolledCount || 0) / batch.capacity) * 100));
            const days = Array.isArray(batch.daysOfWeek) ? batch.daysOfWeek.join(', ') : '';
            return (
              <div key={batch.id} className="card p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">{batch.course?.name}</span>
                    <div className="flex items-center gap-1.5">
                      {batch.isFull && <Badge variant="danger"><AlertTriangle size={11} /> Full</Badge>}
                      {statusBadge(batch.status)}
                    </div>
                  </div>
                  <h3 className="mt-2 text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                    <Layers size={18} className="text-teal-500" /> {batch.batchName}
                  </h3>

                  <div className="mt-3 space-y-1.5 text-xs text-gray-600 dark:text-gray-400">
                    <div className="flex items-center gap-2"><User size={13} /> Trainer: <span className="font-medium text-gray-800 dark:text-gray-200">{batch.trainer?.name || 'Unassigned'}</span></div>
                    <div className="flex items-center gap-2"><Clock size={13} /> {batch.timing} ({batch.mode})</div>
                    <div className="flex items-center gap-2"><Calendar size={13} /> {days} • Starts {formatDate(batch.startDate)}</div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 dark:border-gray-800">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-gray-500">Seats Filled</span>
                    <span className={cn('font-semibold', batch.isFull ? 'text-red-600' : 'text-gray-800 dark:text-gray-200')}>
                      {batch.enrolledCount} / {batch.capacity}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', batch.isFull ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-teal-500')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-3 flex justify-between items-center">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedBatch(batch)}>
                      <Users size={14} /> View Students
                    </Button>
                    {isAdmin && (
                      <Button size="sm" variant="ghost" onClick={() => openEdit(batch)}>
                        <Edit2 size={14} /> Edit
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Batch' : 'Create Batch'} size="lg">
        <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Batch Name" required placeholder="e.g. GENAI-DEC25" error={errors.batchName?.message} {...register('batchName')} />
            <Select
              label="Course"
              required
              placeholder="Select course"
              options={courses.map((c) => ({ value: c.id, label: c.name }))}
              error={errors.courseId?.message}
              {...register('courseId')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Trainer"
              placeholder="Assign trainer (optional)"
              options={trainers.map((t) => ({ value: t.id, label: t.name }))}
              {...register('trainerId')}
            />
            <Input label="Timing" required placeholder="e.g. 10:00 AM - 1:00 PM" error={errors.timing?.message} {...register('timing')} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Start Date" type="date" required error={errors.startDate?.message} {...register('startDate')} />
            <Input label="End Date" type="date" {...register('endDate')} />
          </div>

          <div>
            <label className="label">Days of Week <span className="text-red-500">*</span></label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const active = selectedDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                      active ? 'bg-brand-600 text-white border-brand-600' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-700'
                    )}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            {errors.daysOfWeek && <p className="mt-1 text-xs text-red-600">{errors.daysOfWeek.message}</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Mode"
              options={[{ value: 'OFFLINE', label: 'Offline' }, { value: 'ONLINE', label: 'Online' }, { value: 'HYBRID', label: 'Hybrid' }]}
              {...register('mode')}
            />
            <Input label="Capacity" type="number" required error={errors.capacity?.message} {...register('capacity')} />
            <Select
              label="Status"
              options={[{ value: 'UPCOMING', label: 'Upcoming' }, { value: 'RUNNING', label: 'Running' }, { value: 'COMPLETED', label: 'Completed' }]}
              {...register('status')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={saveMutation.isPending}>{editing ? 'Update Batch' : 'Create Batch'}</Button>
          </div>
        </form>
      </Modal>

      {/* Batch Students Drawer */}
      <Drawer open={!!selectedBatch} onClose={() => setSelectedBatch(null)} title={`Students in ${selectedBatch?.batchName}`}>
        {loadingStudents ? (
          <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
        ) : batchStudents.length === 0 ? (
          <EmptyState title="No students enrolled yet" description="Enroll students into this batch from the Students or Enquiries page." />
        ) : (
          <div className="divide-y divide-gray-100 dark:divide-gray-800">
            {batchStudents.map((e: any) => (
              <div key={e.id} className="py-3 flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm text-gray-900 dark:text-white">{e.student?.name}</div>
                  <div className="text-xs text-gray-500">{e.student?.studentCode} • {e.student?.phone}</div>
                </div>
                <Badge variant="brand">{e.mode}</Badge>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle } from 'lucide-react';
import api from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { cn } from '../../lib/utils';

const enquirySchema = z.object({
  name: z.string().min(2, 'Name is required'),
  phone: z.string().min(10, 'Valid phone number required').max(15),
  whatsapp: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  city: z.string().optional(),
  qualification: z.string().optional(),
  currentStatus: z.enum(['STUDENT', 'WORKING', 'JOB_SEEKER']).optional().or(z.literal('')),
  coursesInterested: z.array(z.string()).default([]),
  preferredMode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']).optional().or(z.literal('')),
  preferredTiming: z.string().optional(),
  source: z.enum(['WALK_IN', 'WEBSITE', 'INSTAGRAM', 'FACEBOOK', 'GOOGLE', 'REFERRAL', 'COLLEGE_VISIT', 'OTHER']),
  referredBy: z.string().optional(),
  budget: z.coerce.number().optional().or(z.literal('')),
  notes: z.string().optional(),
  assignedCounselorId: z.string().optional(),
  leadScore: z.enum(['HOT', 'WARM', 'COLD']).optional(),
});

type EnquiryForm = z.infer<typeof enquirySchema>;

interface EnquiryFormModalProps {
  open: boolean;
  onClose: () => void;
  editing?: any;
}

export function EnquiryFormModal({ open, onClose, editing }: EnquiryFormModalProps) {
  const queryClient = useQueryClient();
  const [duplicate, setDuplicate] = useState<any>(null);

  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses', { params: { isActive: 'true' } }).then((r) => r.data.data),
  });

  const { data: counselors = [] } = useQuery<any[]>({
    queryKey: ['users-counselors'],
    queryFn: () => api.get('/users/options', { params: { role: 'COUNSELOR' } }).then((r) => r.data.data),
  });

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm<EnquiryForm>({
    resolver: zodResolver(enquirySchema),
    defaultValues: { source: 'WALK_IN', coursesInterested: [], leadScore: 'WARM' },
  });

  useEffect(() => {
    setDuplicate(null);
    if (editing) {
      reset({
        name: editing.name || '',
        phone: editing.phone || '',
        whatsapp: editing.whatsapp || '',
        email: editing.email || '',
        city: editing.city || '',
        qualification: editing.qualification || '',
        currentStatus: editing.currentStatus || '',
        coursesInterested: Array.isArray(editing.coursesInterested) ? editing.coursesInterested : [],
        preferredMode: editing.preferredMode || '',
        preferredTiming: editing.preferredTiming || '',
        source: editing.source || 'WALK_IN',
        referredBy: editing.referredBy || '',
        budget: editing.budget ? Number(editing.budget) : '',
        notes: editing.notes || '',
        assignedCounselorId: editing.assignedCounselorId || '',
        leadScore: editing.leadScore || 'WARM',
      });
    } else {
      reset({ name: '', phone: '', whatsapp: '', email: '', city: '', qualification: '', currentStatus: '', coursesInterested: [], preferredMode: 'OFFLINE', preferredTiming: '', source: 'WALK_IN', referredBy: '', budget: '', notes: '', assignedCounselorId: '', leadScore: 'WARM' });
    }
  }, [editing, open, reset]);

  const selectedCourses = watch('coursesInterested') || [];
  const toggleCourse = (name: string) => {
    const next = selectedCourses.includes(name) ? selectedCourses.filter((c) => c !== name) : [...selectedCourses, name];
    setValue('coursesInterested', next);
  };

  const checkDup = async () => {
    if (editing) return;
    const phone = watch('phone');
    const email = watch('email');
    if (!phone || phone.length < 10) return;
    try {
      const res = await api.get('/enquiries/check-duplicate', { params: { phone, ...(email && { email }) } });
      if (res.data.data.duplicate) setDuplicate(res.data.data.existing);
      else setDuplicate(null);
    } catch { /* ignore */ }
  };

  const mutation = useMutation({
    mutationFn: (data: EnquiryForm) => {
      const payload = {
        ...data,
        currentStatus: data.currentStatus || undefined,
        preferredMode: data.preferredMode || undefined,
        budget: data.budget ? Number(data.budget) : undefined,
        assignedCounselorId: data.assignedCounselorId || undefined,
      };
      return editing ? api.patch(`/enquiries/${editing.id}`, payload) : api.post('/enquiries', payload);
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries-kanban'] });
      if (res.data.isDuplicate) {
        toast('Saved, though a duplicate phone/email already existed.', { icon: '⚠️' });
      } else {
        toast.success(editing ? 'Enquiry updated' : 'Enquiry added');
      }
      onClose();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to save enquiry'),
  });

  return (
    <Modal open={open} onClose={onClose} title={editing ? 'Edit Enquiry' : 'New Enquiry'} size="xl">
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
        {duplicate && (
          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs">
            <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
            <div>
              <strong>Possible Duplicate Found:</strong> {duplicate.name} ({duplicate.phone}) — Status: {duplicate.leadStatus}. You can still save if needed.
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input label="Full Name" required placeholder="Rahul Verma" error={errors.name?.message} {...register('name')} />
          <Input label="Phone (+91)" required placeholder="9876543210" error={errors.phone?.message} {...register('phone')} onBlur={checkDup} />
          <Input label="WhatsApp" placeholder="Optional" {...register('whatsapp')} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Input label="Email" type="email" placeholder="email@example.com" error={errors.email?.message} {...register('email')} onBlur={checkDup} />
          <Input label="City" placeholder="Coimbatore" {...register('city')} />
          <Input label="Qualification" placeholder="B.E. CSE / BCA" {...register('qualification')} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Select
            label="Current Status"
            placeholder="Select status"
            options={[{ value: 'STUDENT', label: 'Student' }, { value: 'WORKING', label: 'Working' }, { value: 'JOB_SEEKER', label: 'Job Seeker' }]}
            {...register('currentStatus')}
          />
          <Select
            label="Preferred Mode"
            placeholder="Select mode"
            options={[{ value: 'OFFLINE', label: 'Offline' }, { value: 'ONLINE', label: 'Online' }, { value: 'HYBRID', label: 'Hybrid' }]}
            {...register('preferredMode')}
          />
          <Input label="Preferred Timing" placeholder="Morning / Weekend" {...register('preferredTiming')} />
        </div>

        <div>
          <label className="label">Courses Interested</label>
          <div className="flex flex-wrap gap-2 mt-1">
            {courses.map((c) => {
              const active = selectedCourses.includes(c.name);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCourse(c.name)}
                  className={cn(
                    'px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors',
                    active ? 'bg-brand-600 text-white border-brand-600' : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                  )}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Select
            label="Source"
            options={[
              { value: 'WALK_IN', label: 'Walk-in' },
              { value: 'WEBSITE', label: 'Website' },
              { value: 'INSTAGRAM', label: 'Instagram' },
              { value: 'FACEBOOK', label: 'Facebook' },
              { value: 'GOOGLE', label: 'Google' },
              { value: 'REFERRAL', label: 'Referral' },
              { value: 'COLLEGE_VISIT', label: 'College Visit' },
              { value: 'OTHER', label: 'Other' },
            ]}
            {...register('source')}
          />
          <Input label="Referred By" placeholder="Name (if referral)" {...register('referredBy')} />
          <Input label="Budget (₹)" type="number" placeholder="30000" {...register('budget')} />
          <Select
            label="Lead Score"
            options={[{ value: 'HOT', label: 'Hot' }, { value: 'WARM', label: 'Warm' }, { value: 'COLD', label: 'Cold' }]}
            {...register('leadScore')}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Assign Counselor"
            placeholder="Unassigned"
            options={counselors.map((c) => ({ value: c.id, label: c.name }))}
            {...register('assignedCounselorId')}
          />
          <div>
            <label className="label">Notes</label>
            <input className="input" placeholder="Initial enquiry notes..." {...register('notes')} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={mutation.isPending}>{editing ? 'Save Changes' : 'Create Enquiry'}</Button>
        </div>
      </form>
    </Modal>
  );
}

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAuthStore } from '../../store/authStore';
import api from '../../lib/api';
import { formatINR } from '../../lib/utils';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';

const enrollmentFormSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  phone: z.string().min(10, 'Valid phone required'),
  whatsapp: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  city: z.string().optional(),
  qualification: z.string().optional(),
  guardianName: z.string().optional(),
  guardianPhone: z.string().optional(),
  guardianRelation: z.string().optional(),
  address: z.string().optional(),
  courseId: z.string().min(1, 'Select a course'),
  batchId: z.string().min(1, 'Select a batch'),
  joiningDate: z.string().min(1, 'Joining date is required'),
  mode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']),
  courseFee: z.coerce.number().positive().max(99999999.99).multipleOf(0.01),
  initialPayment: z.coerce.number().min(0).multipleOf(0.01).default(0),
  paymentMode: z.enum(['CASH','UPI','CARD','BANK_TRANSFER','CHEQUE']).default('CASH'),
  reference: z.string().trim().max(191).optional(),
  discount: z.coerce.number().min(0).multipleOf(0.01).default(0),
  discountReason: z.string().optional(),
  paymentPlan: z.enum(['FULL', 'INSTALLMENTS']),
  installmentCount: z.coerce.number().int().min(2).max(6).default(3),
  counselorId: z.string().optional(),
}).superRefine((v, ctx) => {
  const net = Math.round((v.courseFee - v.discount) * 100);
  const due = net - Math.round(v.initialPayment * 100);
  if (net < 0) ctx.addIssue({ code: 'custom', path: ['discount'], message: 'Discount exceeds fee' });
  else if (due < 0) ctx.addIssue({ code: 'custom', path: ['initialPayment'], message: 'Payment exceeds net fee' });
  else if (v.paymentPlan === 'INSTALLMENTS' && due && due < v.installmentCount)
    ctx.addIssue({ code: 'custom', path: ['initialPayment'], message: 'Balance too small for this many installments' });
});

type FormValues = z.infer<typeof enrollmentFormSchema>;

interface EnrollmentModalProps {
  open: boolean;
  onClose: () => void;
  enquiry?: any;
}

export function EnrollmentModal({ open, onClose, enquiry }: EnrollmentModalProps) {
  const canCollect = useAuthStore(s => ['ADMIN', 'ACCOUNTS'].includes(s.user?.role || ''));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [submitting, setSubmitting] = useState(false);

  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses', { params: { isActive: 'true' } }).then((r) => r.data.data),
  });

  const { data: batches = [] } = useQuery<any[]>({
    queryKey: ['batches'],
    queryFn: () => api.get('/batches').then((r) => r.data.data),
  });

  const { data: counselors = [] } = useQuery<any[]>({
    queryKey: ['users-counselors'],
    queryFn: () => api.get('/users/options', { params: { role: 'COUNSELOR' } }).then((r) => r.data.data),
  });

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(enrollmentFormSchema),
    defaultValues: {
      joiningDate: format(new Date(), 'yyyy-MM-dd'),
      mode: 'OFFLINE',
      discount: 0,
      initialPayment: 0, paymentMode: 'CASH', reference: '',
      paymentPlan: 'FULL',
      installmentCount: 3,
      courseFee: 0,
    },
  });

  useEffect(() => {
    if (open) {
      reset({
        name: enquiry?.name || '',
        phone: enquiry?.phone || '',
        whatsapp: enquiry?.whatsapp || '',
        email: enquiry?.email || '',
        city: enquiry?.city || '',
        qualification: enquiry?.qualification || '',
        guardianName: '',
        guardianPhone: '',
        guardianRelation: 'Parent',
        address: '',
        courseId: '',
        batchId: '',
        joiningDate: format(new Date(), 'yyyy-MM-dd'),
        mode: enquiry?.preferredMode || 'OFFLINE',
        courseFee: 0,
        discount: 0,
        initialPayment: 0, paymentMode: 'CASH', reference: '',
        discountReason: '',
        paymentPlan: 'FULL',
        installmentCount: 3,
        counselorId: enquiry?.assignedCounselorId || '',
      });
    }
  }, [open, enquiry, reset]);

  const selectedCourseId = watch('courseId');
  const selectedBatchId = watch('batchId');
  const courseFee = Number(watch('courseFee') || 0);
  const discount = Number(watch('discount') || 0);
  const paymentPlan = watch('paymentPlan');
  const installmentCount = Number(watch('installmentCount') || 3);
  const netFee = Math.max(0, Math.round((courseFee - discount) * 100) / 100);
  const initial = canCollect ? Number(watch('initialPayment') || 0) : 0;
  const balance = Math.max(0, Math.round((netFee - initial) * 100) / 100);

  useEffect(() => {
    const c = courses.find((x) => x.id === selectedCourseId);
    if (c) setValue('courseFee', Number(c.fee));
  }, [selectedCourseId, courses, setValue]);

  const filteredBatches = batches.filter((b) => !selectedCourseId || b.courseId === selectedCourseId);
  const selectedBatch = batches.find((b) => b.id === selectedBatchId);

  const onSubmit = async (data: FormValues) => {
    setSubmitting(true);
    try {
      const { courseId, batchId, joiningDate, mode, courseFee, discount, discountReason,
        paymentPlan, installmentCount, counselorId, initialPayment, paymentMode, reference, ...studentData } = data;
      const response = await api.post('/fees/admissions', {
        student: studentData, enquiryId: enquiry?.id, courseId, batchId, joiningDate, mode, courseFee,
        discount, discountReason, paymentPlan, installmentCount, counselorId: counselorId || undefined,
        initialPayment: canCollect ? initialPayment : 0, paymentMode, reference: reference || undefined,
      });
      const student = response.data.data;
      for (const key of ['fee-plans', 'fee-dues', 'fee-payments', 'fees-summary', 'dashboard-kpis', 'chart-revenue']) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['enquiries-kanban'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      toast.success(`Student ${student.studentCode} enrolled successfully!`);
      onClose();
      navigate(`/students/${student.id}`);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Enrollment failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !submitting && onClose()} title={enquiry ? `Convert Enquiry: ${enquiry.name}` : 'New Student Admission'} size="xl">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* Personal Details */}
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">Student & Guardian Details</h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input label="Full Name" required error={errors.name?.message} {...register('name')} />
            <Input label="Phone (+91)" required error={errors.phone?.message} {...register('phone')} />
            <Input label="Email" type="email" error={errors.email?.message} {...register('email')} />
            <Input label="City" {...register('city')} />
            <Input label="Qualification" {...register('qualification')} />
            <Input label="Guardian Name" {...register('guardianName')} />
            <Input label="Guardian Phone" {...register('guardianPhone')} />
            <div className="sm:col-span-2"><Input label="Address" {...register('address')} /></div>
          </div>
        </div>

        {/* Course & Batch */}
        <div className="pt-3 border-t border-gray-200 dark:border-gray-800">
          <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">Course, Batch & Fee Plan</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Course"
              required
              placeholder="Select course"
              options={courses.map((c) => ({ value: c.id, label: `${c.name} (${formatINR(Number(c.fee))})` }))}
              error={errors.courseId?.message}
              {...register('courseId')}
            />
            <div>
              <Select
                label="Batch"
                required
                placeholder="Select batch"
                options={filteredBatches.map((b) => ({
                  value: b.id,
                  label: `${b.batchName} (${b.enrolledCount}/${b.capacity} seats)${b.isFull ? ' - FULL' : ''}`,
                }))}
                error={errors.batchId?.message}
                {...register('batchId')}
              />
              {selectedBatch?.isFull && (
                <p className="mt-1 text-xs text-red-600 font-medium">Warning: This batch is at full capacity.</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
            <Input label="Joining Date" type="date" required error={errors.joiningDate?.message} {...register('joiningDate')} />
            <Select
              label="Mode"
              options={[{ value: 'OFFLINE', label: 'Offline' }, { value: 'ONLINE', label: 'Online' }, { value: 'HYBRID', label: 'Hybrid' }]}
              {...register('mode')}
            />
            <Select
              label="Counselor"
              placeholder="Select counselor"
              options={counselors.map((c) => ({ value: c.id, label: c.name }))}
              {...register('counselorId')}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-3">
            <Input label="Course Fee (₹)" type="number" step="0.01" min="0.01" required error={errors.courseFee?.message} {...register('courseFee')} />
            <Input label="Discount (₹)" type="number" step="0.01" min="0" error={errors.discount?.message} {...register('discount')} />
            <Input label="Discount Reason" placeholder="e.g. Early bird" {...register('discountReason')} />
            <div className="flex flex-col justify-end pb-2">
              <span className="text-xs text-gray-500">Net Payable</span>
              <span className="text-lg font-bold text-brand-600 dark:text-brand-400">{formatINR(netFee)}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
            <Select
              label="Payment Plan"
              options={[{ value: 'FULL', label: 'Full Payment' }, { value: 'INSTALLMENTS', label: 'Installments' }]}
              {...register('paymentPlan')}
            />
            {paymentPlan === 'INSTALLMENTS' && balance > 0 && (
              <Select
                label="Number of Installments"
                options={[
                  { value: '2', label: '2 Monthly Installments' },
                  { value: '3', label: '3 Monthly Installments' },
                  { value: '4', label: '4 Monthly Installments' },
                  { value: '6', label: '6 Monthly Installments' },
                ]}
                {...register('installmentCount')}
              />
            )}
          </div>
          {canCollect && (
            <div className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input label="Initial Payment (₹)" type="number" step="0.01" min="0"
                  error={errors.initialPayment?.message} {...register('initialPayment')} />
                {initial > 0 && <>
                  <Select label="Payment Method" options={[
                    { value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' },
                    { value: 'BANK_TRANSFER', label: 'Bank Transfer' }, { value: 'CHEQUE', label: 'Cheque' },
                  ]} {...register('paymentMode')} />
                  <Input label="Reference (optional)" maxLength={191} {...register('reference')} />
                </>}
              </div>
              <div aria-live="polite" className="rounded-lg bg-brand-50 dark:bg-brand-950 p-3 text-sm">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span>Remaining balance</span>
                  <strong className="text-lg text-brand-700 dark:text-brand-300">{formatINR(balance)}</strong>
                </div>
                {initial > netFee ? <p className="text-red-600">Payment exceeds the net fee.</p>
                  : paymentPlan === 'INSTALLMENTS' && balance > 0 &&
                    <p className="text-xs">Split across {installmentCount} monthly installments starting {initial > 0 ? 'one month after joining' : 'on the joining date'}.</p>}
              </div>
            </div>
          )}
        </div>

        <div className="sticky -bottom-4 sm:-bottom-6 z-10 flex justify-end gap-2 py-3 -mb-4 sm:-mb-6 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800">
          <Button type="button" disabled={submitting} variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={submitting}>Confirm Admission</Button>
        </div>
      </form>
    </Modal>
  );
}

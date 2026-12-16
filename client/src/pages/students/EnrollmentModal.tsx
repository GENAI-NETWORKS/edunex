import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { addMonths, format } from 'date-fns';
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
  courseFee: z.coerce.number().positive(),
  discount: z.coerce.number().min(0).default(0),
  discountReason: z.string().optional(),
  paymentPlan: z.enum(['FULL', 'INSTALLMENTS']),
  installmentCount: z.coerce.number().int().min(2).max(6).default(3),
  counselorId: z.string().optional(),
});

type FormValues = z.infer<typeof enrollmentFormSchema>;

interface EnrollmentModalProps {
  open: boolean;
  onClose: () => void;
  enquiry?: any;
}

export function EnrollmentModal({ open, onClose, enquiry }: EnrollmentModalProps) {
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
  const netFee = Math.max(0, courseFee - discount);

  useEffect(() => {
    const c = courses.find((x) => x.id === selectedCourseId);
    if (c) setValue('courseFee', Number(c.fee));
  }, [selectedCourseId, courses, setValue]);

  const filteredBatches = batches.filter((b) => !selectedCourseId || b.courseId === selectedCourseId);
  const selectedBatch = batches.find((b) => b.id === selectedBatchId);

  const onSubmit = async (data: FormValues) => {
    setSubmitting(true);
    try {
      // 1. Create or convert student
      let student;
      if (enquiry?.id) {
        const res = await api.post(`/students/from-enquiry/${enquiry.id}`, {
          guardianName: data.guardianName,
          guardianPhone: data.guardianPhone,
          guardianRelation: data.guardianRelation,
          address: data.address,
        });
        student = res.data.data;
      } else {
        const res = await api.post('/students', {
          name: data.name,
          phone: data.phone,
          whatsapp: data.whatsapp,
          email: data.email,
          city: data.city,
          qualification: data.qualification,
          guardianName: data.guardianName,
          guardianPhone: data.guardianPhone,
          guardianRelation: data.guardianRelation,
          address: data.address,
        });
        student = res.data.data;
      }

      // 2. Build installments if INSTALLMENTS
      let installments: { amount: number; dueDate: string }[] | undefined;
      if (data.paymentPlan === 'INSTALLMENTS') {
        const count = data.installmentCount;
        const perInst = Math.round(netFee / count);
        installments = Array.from({ length: count }).map((_, idx) => ({
          amount: idx === count - 1 ? netFee - perInst * (count - 1) : perInst,
          dueDate: format(addMonths(new Date(data.joiningDate), idx), 'yyyy-MM-dd'),
        }));
      }

      // 3. Enroll student + create FeePlan
      await api.post(`/fees/students/${student.id}/enroll`, {
        courseId: data.courseId,
        batchId: data.batchId,
        joiningDate: data.joiningDate,
        mode: data.mode,
        courseFee: data.courseFee,
        discount: data.discount,
        discountReason: data.discountReason,
        paymentPlan: data.paymentPlan,
        counselorId: data.counselorId || undefined,
        installments,
      });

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
    <Modal open={open} onClose={onClose} title={enquiry ? `Convert Enquiry: ${enquiry.name}` : 'New Student Admission'} size="xl">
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
            <Input label="Address" className="sm:col-span-2" {...register('address')} />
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

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 mt-3">
            <Input label="Course Fee (₹)" type="number" required error={errors.courseFee?.message} {...register('courseFee')} />
            <Input label="Discount (₹)" type="number" {...register('discount')} />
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
            {paymentPlan === 'INSTALLMENTS' && (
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
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-800">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={submitting}>Confirm Admission</Button>
        </div>
      </form>
    </Modal>
  );
}

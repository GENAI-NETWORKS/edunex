import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Brain, CheckCircle2, Phone, Mail, MapPin } from 'lucide-react';
import api from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { cn } from '../../lib/utils';

const publicEnquirySchema = z.object({
  name: z.string().min(2, 'Please enter your full name'),
  phone: z.string().min(10, 'Enter a valid 10-digit Indian mobile number').max(15),
  whatsapp: z.string().optional(),
  email: z.string().email('Enter a valid email').optional().or(z.literal('')),
  city: z.string().optional(),
  qualification: z.string().optional(),
  currentStatus: z.enum(['STUDENT', 'WORKING', 'JOB_SEEKER']).optional(),
  coursesInterested: z.array(z.string()).min(1, 'Select at least one course'),
  preferredMode: z.enum(['ONLINE', 'OFFLINE', 'HYBRID']).optional(),
  preferredTiming: z.string().optional(),
  notes: z.string().optional(),
});

type PublicForm = z.infer<typeof publicEnquirySchema>;

export default function PublicEnquiryPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const { data: courses = [] } = useQuery<any[]>({
    queryKey: ['public-courses'],
    queryFn: () => api.get('/courses/public').then((r) => r.data.data),
  });

  const { register, handleSubmit, watch, setValue, reset, formState: { errors } } = useForm<PublicForm>({
    resolver: zodResolver(publicEnquirySchema),
    defaultValues: { coursesInterested: [], preferredMode: 'OFFLINE', currentStatus: 'STUDENT' },
  });

  const selectedCourses = watch('coursesInterested') || [];
  const toggleCourse = (name: string) => {
    const next = selectedCourses.includes(name) ? selectedCourses.filter((c) => c !== name) : [...selectedCourses, name];
    setValue('coursesInterested', next, { shouldValidate: true });
  };

  const onSubmit = async (data: PublicForm) => {
    setLoading(true);
    try {
      await api.post('/enquiries/public', { ...data, source: 'WEBSITE' });
      setSubmitted(true);
      toast.success('Enquiry submitted!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Submission failed, please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 via-white to-teal-50 dark:from-gray-950 dark:via-gray-900 dark:to-brand-950 py-10 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-gradient-to-br from-teal-400 to-brand-600 rounded-2xl shadow-lg mb-3">
            <Brain className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Neural Gen-AI Networks</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Launch your career in AI/ML, Data Science, Full Stack, Cloud & Cybersecurity
          </p>
        </div>

        <div className="card p-6 sm:p-8 shadow-xl">
          {submitted ? (
            <div className="text-center py-8 space-y-4">
              <CheckCircle2 className="w-16 h-16 text-teal-500 mx-auto" />
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Thank You for Your Enquiry!</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 max-w-md mx-auto">
                Our academic counselor will call you within 24 hours to share the syllabus, batch timings, and free demo schedule.
              </p>
              <Button variant="secondary" onClick={() => { reset(); setSubmitted(false); }}>
                Submit Another Enquiry
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white border-b pb-3">
                Request Course Details & Free Demo
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="Full Name" required placeholder="Your full name" error={errors.name?.message} {...register('name')} />
                <Input label="Phone Number (+91)" required placeholder="9876543210" error={errors.phone?.message} {...register('phone')} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input label="WhatsApp Number" placeholder="Same as phone if blank" {...register('whatsapp')} />
                <Input label="Email Address" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input label="City" placeholder="e.g. Coimbatore" {...register('city')} />
                <Input label="Qualification" placeholder="e.g. B.E. CSE / BCA" {...register('qualification')} />
                <Select
                  label="Current Status"
                  options={[
                    { value: 'STUDENT', label: 'Student' },
                    { value: 'WORKING', label: 'Working Professional' },
                    { value: 'JOB_SEEKER', label: 'Job Seeker' },
                  ]}
                  {...register('currentStatus')}
                />
              </div>

              <div>
                <label className="label">Courses Interested <span className="text-red-500">*</span></label>
                <div className="flex flex-wrap gap-2 mt-1">
                  {courses.map((c) => {
                    const active = selectedCourses.includes(c.name);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => toggleCourse(c.name)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-medium border transition-all',
                          active
                            ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                            : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:border-brand-400'
                        )}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
                {errors.coursesInterested && (
                  <p className="mt-1 text-xs text-red-600">{errors.coursesInterested.message}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Preferred Mode"
                  options={[
                    { value: 'OFFLINE', label: 'Classroom (Offline)' },
                    { value: 'ONLINE', label: 'Live Online' },
                    { value: 'HYBRID', label: 'Hybrid' },
                  ]}
                  {...register('preferredMode')}
                />
                <Select
                  label="Preferred Timing"
                  placeholder="Any timing"
                  options={[
                    { value: 'Morning', label: 'Morning (9 AM - 1 PM)' },
                    { value: 'Afternoon', label: 'Afternoon (2 PM - 5 PM)' },
                    { value: 'Evening', label: 'Evening (6 PM - 8 PM)' },
                    { value: 'Weekend', label: 'Weekend (Sat - Sun)' },
                  ]}
                  {...register('preferredTiming')}
                />
              </div>

              <div>
                <label className="label">Questions / Notes</label>
                <textarea rows={2} className="input" placeholder="Any specific goals or questions?" {...register('notes')} />
              </div>

              <Button type="submit" loading={loading} size="lg" className="w-full">
                Submit Enquiry
              </Button>
            </form>
          )}
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-6 text-xs text-gray-500">
          <span className="flex items-center gap-1"><Phone size={13} /> +91-98765-43210</span>
          <span className="flex items-center gap-1"><Mail size={13} /> admissions@ngn.com</span>
          <span className="flex items-center gap-1"><MapPin size={13} /> Coimbatore, Tamil Nadu</span>
        </div>
      </div>
    </div>
  );
}

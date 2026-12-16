import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Plus, Search, BookOpen, Clock, Users, Layers, Edit2, Power } from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { formatINR } from '../../lib/utils';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

const courseSchema = z.object({
  name: z.string().min(2, 'Course name is required'),
  category: z.string().min(2, 'Category is required'),
  durationWeeks: z.coerce.number().int().positive('Must be > 0 weeks'),
  fee: z.coerce.number().positive('Fee must be > 0'),
  syllabusSummary: z.string().optional(),
  isActive: z.boolean().default(true),
});

type CourseForm = z.infer<typeof courseSchema>;

interface Course {
  id: string;
  name: string;
  category: string;
  durationWeeks: number;
  fee: string | number;
  syllabusSummary?: string;
  isActive: boolean;
  _count?: { batches: number; enrollments: number };
}

export default function CoursesPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);

  const { data: courses = [], isLoading } = useQuery<Course[]>({
    queryKey: ['courses'],
    queryFn: () => api.get('/courses').then((r) => r.data.data),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CourseForm>({
    resolver: zodResolver(courseSchema),
    defaultValues: { isActive: true },
  });

  const saveMutation = useMutation({
    mutationFn: (data: CourseForm) =>
      editing ? api.patch(`/courses/${editing.id}`, data) : api.post('/courses', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      toast.success(editing ? 'Course updated' : 'Course created');
      closeModal();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to save course'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (course: Course) => api.patch(`/courses/${course.id}`, { isActive: !course.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] });
      toast.success('Course status updated');
    },
  });

  const openAdd = () => {
    setEditing(null);
    reset({ name: '', category: '', durationWeeks: 12, fee: 25000, syllabusSummary: '', isActive: true });
    setModalOpen(true);
  };

  const openEdit = (course: Course) => {
    setEditing(course);
    reset({
      name: course.name,
      category: course.category,
      durationWeeks: course.durationWeeks,
      fee: Number(course.fee),
      syllabusSummary: course.syllabusSummary || '',
      isActive: course.isActive,
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditing(null);
  };

  const categories = Array.from(new Set(courses.map((c) => c.category)));
  const filtered = courses.filter((c) => {
    if (!showInactive && !c.isActive) return false;
    if (categoryFilter && c.category !== categoryFilter) return false;
    if (search && !c.name.toLowerCase().includes(search.toLowerCase()) && !c.category.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Courses</h1>
          <p className="text-sm text-gray-500">Manage training programs, fees, and syllabus</p>
        </div>
        {isAdmin && (
          <Button onClick={openAdd}>
            <Plus size={16} /> Add Course
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input
            type="text"
            placeholder="Search courses..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input pl-9"
          />
        </div>
        <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="input sm:w-48">
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-300 whitespace-nowrap cursor-pointer">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} className="rounded text-brand-600" />
          Show inactive
        </label>
      </div>

      {/* Course Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-52" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-8">
          <EmptyState title="No courses found" description="Try adjusting filters or add a new course." />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((course) => (
            <div key={course.id} className="card p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="brand">{course.category}</Badge>
                  <Badge variant={course.isActive ? 'success' : 'default'}>
                    {course.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                <h3 className="mt-3 text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <BookOpen size={17} className="text-brand-600 flex-shrink-0" />
                  {course.name}
                </h3>
                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                  {course.syllabusSummary || 'No syllabus summary provided.'}
                </p>
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-lg text-brand-600 dark:text-brand-400">
                    {formatINR(Number(course.fee))}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-gray-500">
                    <Clock size={14} /> {course.durationWeeks} weeks
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
                  <span className="flex items-center gap-1"><Layers size={13} /> {course._count?.batches ?? 0} batches</span>
                  <span className="flex items-center gap-1"><Users size={13} /> {course._count?.enrollments ?? 0} students</span>
                </div>
                {isAdmin && (
                  <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(course)}>
                      <Edit2 size={14} /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActiveMutation.mutate(course)}>
                      <Power size={14} /> {course.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal open={modalOpen} onClose={closeModal} title={editing ? 'Edit Course' : 'Add New Course'}>
        <form onSubmit={handleSubmit((d) => saveMutation.mutate(d))} className="space-y-4">
          <Input label="Course Name" required placeholder="e.g. Generative AI & LLMs" error={errors.name?.message} {...register('name')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" required placeholder="e.g. AI/ML" error={errors.category?.message} {...register('category')} />
            <Input label="Duration (Weeks)" type="number" required error={errors.durationWeeks?.message} {...register('durationWeeks')} />
          </div>
          <Input label="Course Fee (₹)" type="number" required error={errors.fee?.message} {...register('fee')} />
          <div>
            <label className="label">Syllabus Summary</label>
            <textarea rows={3} className="input" placeholder="Key modules & topics covered..." {...register('syllabusSummary')} />
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input type="checkbox" {...register('isActive')} className="rounded text-brand-600" />
            Course is active for new enrollments
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={closeModal}>Cancel</Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editing ? 'Update Course' : 'Create Course'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

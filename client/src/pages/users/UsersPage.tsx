import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Plus, Users, Key, Power, Pencil, Trash2 } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import api from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Skeleton } from '../../components/ui/Skeleton';

const userSchema = z.object({
  name: z.string().min(2, 'Name required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  role: z.enum(['ADMIN', 'COUNSELOR', 'TRAINER', 'ACCOUNTS']),
  password: z.string().min(8, 'Min 8 characters'),
});

type UserForm = z.infer<typeof userSchema>;

export default function UsersPage() {
  const queryClient = useQueryClient();
  const myId = useAuthStore((state) => state.user?.id);
  const [action, setAction] = useState<{ type: 'edit' | 'delete'; id: string; email: string; name: string } | null>(null);
  const [email, setEmail] = useState('');
  const changeUser = useMutation({
    mutationFn: async () => {
      if (!action) throw new Error('Select a user');
      if (action.type === 'delete') return api.delete(`/users/${action.id}/permanent`);
      return api.patch(`/users/${action.id}`, { email: email.trim() });
    },
    onSuccess: () => {
      if (action?.type === 'edit' && myId === action.id) {
        useAuthStore.setState(({ user }) => ({ user: user && { ...user, email: email.trim() } }));
      }
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(action?.type === 'delete' ? 'User deleted' : 'Sign-in email updated');
      setAction(null);
    },
    onError: (err: any) => toast.error(err.response?.data?.code === 'DUPLICATE'
      ? 'Email already in use' : err.response?.data?.message || 'Could not update user'),
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [resetUser, setResetUser] = useState<any>(null);
  const [newPassword, setNewPassword] = useState('');

  const { data: users = [], isLoading } = useQuery<any[]>({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then((r) => r.data.data),
  });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<UserForm>({
    resolver: zodResolver(userSchema),
    defaultValues: { role: 'COUNSELOR' },
  });

  const createMutation = useMutation({
    mutationFn: (data: UserForm) => api.post('/users', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User created');
      setModalOpen(false);
      reset();
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create user'),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (u: any) => api.patch(`/users/${u.id}`, { isActive: !u.isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success('User status updated');
    },
  });

  const resetPwMutation = useMutation({
    mutationFn: () => api.post(`/users/${resetUser.id}/reset-password`, { newPassword }),
    onSuccess: () => {
      toast.success('Password reset successfully');
      setResetUser(null);
      setNewPassword('');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Reset failed'),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Users className="text-brand-600" /> User Management
          </h1>
          <p className="text-sm text-gray-500">Create staff accounts, assign roles, and manage access</p>
        </div>
        <Button onClick={() => setModalOpen(true)}><Plus size={16} /> Add User</Button>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-gray-800 text-xs uppercase text-gray-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold">{u.name}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{u.email}</td>
                  <td className="px-4 py-3"><Badge variant="brand">{u.role}</Badge></td>
                  <td className="px-4 py-3">
                    <Badge variant={u.isActive ? 'success' : 'danger'}>{u.isActive ? 'Active' : 'Disabled'}</Badge>
                  </td>
                  <td className="px-4 py-3"><div className="flex flex-wrap justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => {
                      setEmail(u.email);
                      setAction({ ...u, type: 'edit' });
                    }}>
                      <Pencil size={13} /> Edit Email
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setResetUser(u); setNewPassword(''); }}>
                      <Key size={13} /> Reset Password
                    </Button>
                    <Button size="sm" variant="ghost" disabled={myId === u.id} onClick={() => toggleActiveMutation.mutate(u)}>
                      <Power size={13} /> {u.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-red-600" disabled={myId === u.id}
                      onClick={() => setAction({ ...u, type: 'delete' })}>
                      <Trash2 size={13} /> Delete
                    </Button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!action} onClose={() => !changeUser.isPending && setAction(null)}
        title={action?.type === 'delete' ? 'Delete user?' : 'Edit Email'}>
        {action && <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (!changeUser.isPending) changeUser.mutate();
        }}>
          <p className="text-sm break-words"><strong>{action.name}</strong> · {action.email}</p>
          {action.type === 'edit' ? (
            <Input label="New sign-in email" type="email" required autoFocus maxLength={191}
              disabled={changeUser.isPending} value={email} onChange={(event) => setEmail(event.target.value)} />
          ) : (
            <p className="text-sm">This permanently deletes the account, sessions and notifications. This cannot be undone.</p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" disabled={changeUser.isPending} onClick={() => setAction(null)}>Cancel</Button>
            <Button type="submit" variant={action.type === 'delete' ? 'danger' : 'primary'}
              disabled={action.type === 'edit' && (!email.trim() || email.trim() === action.email)}
              loading={changeUser.isPending}>{action.type === 'delete' ? 'Delete User' : 'Save Email'}</Button>
          </div>
        </form>}
      </Modal>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Staff User">
        <form onSubmit={handleSubmit((d) => createMutation.mutate(d))} className="space-y-4">
          <Input label="Full Name" required error={errors.name?.message} {...register('name')} />
          <Input label="Email" type="email" required error={errors.email?.message} {...register('email')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Phone" {...register('phone')} />
            <Select
              label="Role"
              options={[
                { value: 'ADMIN', label: 'Admin' },
                { value: 'COUNSELOR', label: 'Counselor / Sales' },
                { value: 'TRAINER', label: 'Trainer' },
                { value: 'ACCOUNTS', label: 'Front Office / Accounts' },
              ]}
              {...register('role')}
            />
          </div>
          <Input label="Initial Password" type="password" required error={errors.password?.message} {...register('password')} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMutation.isPending}>Create User</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!resetUser} onClose={() => setResetUser(null)} title={`Reset Password: ${resetUser?.name}`} size="sm">
        <div className="space-y-4">
          <Input label="New Password (min 8 chars)" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setResetUser(null)}>Cancel</Button>
            <Button disabled={newPassword.length < 8} loading={resetPwMutation.isPending} onClick={() => resetPwMutation.mutate()}>
              Reset Password
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

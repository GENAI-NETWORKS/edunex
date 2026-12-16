import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Brain, Lock, Mail } from 'lucide-react';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setLoading(true);
    try {
      const res = await api.post('/auth/login', data);
      const { user, accessToken, refreshToken } = res.data.data;
      setAuth(user, accessToken, refreshToken);
      toast.success(`Welcome back, ${user.name}!`);
      navigate('/dashboard');
    } catch (err: any) {
      const msg = err.response?.data?.message || (err.request ? 'Cannot connect to server. Ensure backend is running on port 4000.' : 'Invalid email or password');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (email: string, password: string) => {
    setValue('email', email);
    setValue('password', password);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900 p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 bg-gradient-to-br from-teal-400 to-brand-600 rounded-2xl flex items-center justify-center shadow-lg mb-3">
            <Brain className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NGN Campus CRM</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Neural Gen-AI Networks</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="relative">
            <Input
              label="Email Address"
              type="email"
              placeholder="admin@ngn.com"
              error={errors.email?.message}
              {...register('email')}
            />
          </div>
          <div className="relative">
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />
          </div>
          <Button type="submit" loading={loading} className="w-full py-2.5">
            Sign In
          </Button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-800">
          <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Demo Accounts (click to fill):</p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button type="button" onClick={() => quickFill('admin@ngn.com', 'Admin@123')} className="p-2 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-brand-50 dark:hover:bg-brand-900/30 text-left border border-gray-200 dark:border-gray-700">
              <div className="font-semibold text-gray-800 dark:text-gray-200">Admin</div>
              <div className="text-gray-500 truncate">admin@ngn.com</div>
            </button>
            <button type="button" onClick={() => quickFill('priya@ngn.com', 'Priya@123')} className="p-2 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-brand-50 dark:hover:bg-brand-900/30 text-left border border-gray-200 dark:border-gray-700">
              <div className="font-semibold text-gray-800 dark:text-gray-200">Counselor</div>
              <div className="text-gray-500 truncate">priya@ngn.com</div>
            </button>
            <button type="button" onClick={() => quickFill('ravi@ngn.com', 'Ravi@123')} className="p-2 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-brand-50 dark:hover:bg-brand-900/30 text-left border border-gray-200 dark:border-gray-700">
              <div className="font-semibold text-gray-800 dark:text-gray-200">Trainer</div>
              <div className="text-gray-500 truncate">ravi@ngn.com</div>
            </button>
            <button type="button" onClick={() => quickFill('accounts@ngn.com', 'Accounts@123')} className="p-2 rounded-lg bg-gray-50 dark:bg-gray-800 hover:bg-brand-50 dark:hover:bg-brand-900/30 text-left border border-gray-200 dark:border-gray-700">
              <div className="font-semibold text-gray-800 dark:text-gray-200">Accounts</div>
              <div className="text-gray-500 truncate">accounts@ngn.com</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

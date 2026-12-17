import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type LoginForm = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const { setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginForm) => {
    setLoginError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', data);
      const { user, accessToken, refreshToken } = res.data.data;
      setAuth(user, accessToken, refreshToken);
      toast.success(`Welcome back, ${user.name}!`);
      navigate('/dashboard');
    } catch (err: any) {
      const status = err.response?.status;
      if (status === 401) setLoginError('Incorrect email or password. Check both and try again.');
      else if (status === 429) setLoginError('Too many sign-in attempts. Wait a few minutes before trying again.');
      else if (!status) setLoginError('Cannot reach the CRM. Check your connection and try again.');
      else setLoginError('Sign-in is temporarily unavailable. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white p-4">
      <div className="w-full max-w-md bg-white dark:bg-gray-900 rounded-2xl shadow-[0_4px_10px_rgba(37,99,235,0.12),0_24px_48px_-12px_rgba(29,78,216,0.30)] border border-blue-100 dark:border-gray-800 p-8">
        <div className="flex flex-col items-center text-center mb-8">
          <img src="/ngn-logo.png" alt="Neural Gen-AI Networks" className="w-20 h-20 mb-3 object-contain" />
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">NGN Campus CRM</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Neural Gen-AI Networks</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="relative">
            <Input
              label="Email Address"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
          </div>
          <div className="relative">
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />
          </div>
          {loginError && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{loginError}</p>}
          <Button type="submit" loading={loading} className="w-full py-2.5">
            Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}

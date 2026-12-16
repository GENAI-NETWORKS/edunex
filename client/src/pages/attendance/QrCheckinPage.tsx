import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Brain, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';

export default function QrCheckinPage() {
  const { token } = useParams<{ token: string }>();
  const [studentCode, setStudentCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentCode.trim()) return;
    setLoading(true);
    try {
      const res = await api.post(`/attendance/qr/${token}`, { studentCode: studentCode.trim() });
      setDone(res.data.data.message);
      toast.success('Checked in!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Check-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-950 p-4">
      <div className="card p-6 sm:p-8 max-w-md w-full text-center space-y-5">
        <div className="inline-flex items-center justify-center w-12 h-12 bg-gradient-to-br from-teal-400 to-brand-600 rounded-2xl mx-auto">
          <Brain className="w-6 h-6 text-white" />
        </div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white">Class Attendance Check-in</h1>

        {done ? (
          <div className="py-4 space-y-3">
            <CheckCircle2 className="w-14 h-14 text-green-500 mx-auto" />
            <p className="text-sm font-medium text-gray-800 dark:text-gray-200">{done}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-left">
            <Input
              label="Enter Your Student ID"
              required
              placeholder="e.g. NGN-2026-0001"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
            />
            <Button type="submit" loading={loading} className="w-full">
              Mark Me Present
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}

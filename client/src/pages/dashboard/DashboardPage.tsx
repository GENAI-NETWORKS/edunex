import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Users, TrendingUp, GraduationCap, UserCheck, IndianRupee, AlertCircle, Calendar, ArrowRight, Layers,
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  AreaChart, Area, PieChart, Pie, Cell,
} from 'recharts';
import api from '../../lib/api';
import { useAuthStore } from '../../store/authStore';
import { formatINR, formatDateTime, LEAD_STATUS_LABELS } from '../../lib/utils';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { Skeleton } from '../../components/ui/Skeleton';

const PIE_COLORS = ['#4f46e5', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#10b981', '#64748b'];

export default function DashboardPage() {
  const { user } = useAuthStore();
  const role = user?.role || 'COUNSELOR';

  if (role === 'COUNSELOR') return <CounselorDashboard name={user?.name || ''} />;
  if (role === 'TRAINER') return <TrainerDashboard name={user?.name || ''} />;
  return <AdminDashboard name={user?.name || ''} role={role} />;
}

function AdminDashboard({ name, role }: { name: string; role: string }) {
  const { data: kpis, isLoading } = useQuery({
    queryKey: ['dashboard-kpis'],
    queryFn: () => api.get('/dashboard/kpis').then((r) => r.data.data),
  });
  const { data: revenue = [] } = useQuery({
    queryKey: ['chart-revenue'],
    queryFn: () => api.get('/dashboard/charts/monthly-revenue').then((r) => r.data.data),
  });
  const { data: trend = [] } = useQuery({
    queryKey: ['chart-enquiry-trend'],
    queryFn: () => api.get('/dashboard/charts/enquiry-trend').then((r) => r.data.data),
  });
  const { data: funnel = [] } = useQuery({
    queryKey: ['chart-funnel'],
    queryFn: () => api.get('/dashboard/charts/lead-funnel').then((r) => r.data.data),
  });
  const { data: sources = [] } = useQuery({
    queryKey: ['chart-sources'],
    queryFn: () => api.get('/dashboard/charts/source-performance').then((r) => r.data.data),
  });
  const { data: leaderboard = [] } = useQuery({
    queryKey: ['chart-counselors'],
    queryFn: () => api.get('/dashboard/charts/counselor-performance').then((r) => r.data.data),
  });
  const { data: todayFollowUps = [] } = useQuery<any[]>({
    queryKey: ['followups-today-widget'],
    queryFn: () => api.get('/followups/today').then((r) => r.data.data),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72" /><Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const sourceChartData = sources.map((s: any) => ({ name: s.source.replace('_', ' '), value: s._count.source }));
  const funnelChartData = funnel.map((f: any) => ({ name: LEAD_STATUS_LABELS[f.status] || f.status, count: f.count }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-sm text-gray-500">Welcome back, {name} ({role})</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard
          title="New Enquiries (Month)"
          value={kpis?.enquiries?.month ?? 0}
          subtitle={`${kpis?.enquiries?.week ?? 0} this week • ${kpis?.enquiries?.today ?? 0} today`}
          icon={Users}
          color="brand"
        />
        <StatCard
          title="Conversion Rate"
          value={`${kpis?.conversionRate ?? 0}%`}
          subtitle="Enquiries → Enrolled"
          icon={TrendingUp}
          color="teal"
        />
        <StatCard
          title="Active Students"
          value={kpis?.activeStudents ?? 0}
          icon={GraduationCap}
          color="green"
        />
        <StatCard
          title="Today's Attendance"
          value={`${kpis?.todayAttendance ?? 0}%`}
          icon={UserCheck}
          color="brand"
        />
        <StatCard
          title="Fees Collected (Month)"
          value={formatINR(kpis?.feesCollectedThisMonth ?? 0)}
          subtitle={`Pending: ${formatINR(kpis?.feesPendingTotal ?? 0)}`}
          icon={IndianRupee}
          color="green"
        />
        <StatCard
          title="Overdue Follow-ups"
          value={kpis?.overdueFollowUps ?? 0}
          icon={AlertCircle}
          color="red"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Monthly Revenue (₹)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip formatter={(v: any) => formatINR(Number(v))} />
                <Bar dataKey="revenue" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Enquiry Trend (6 Months)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Area type="monotone" dataKey="count" stroke="#14b8a6" fill="#14b8a6" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Lead Pipeline Funnel</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis type="number" fontSize={12} />
                <YAxis dataKey="name" type="category" width={110} fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Lead Sources</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sourceChartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                  {sourceChartData.map((_: any, idx: number) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Leaderboard + Today's Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-4">Counselor Leaderboard</h3>
          <div className="space-y-3">
            {leaderboard.map((c: any) => (
              <div key={c.counselor.id} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-800/60">
                <div>
                  <div className="font-semibold text-sm">{c.counselor.name}</div>
                  <div className="text-xs text-gray-500">{c.leads} leads • {c.enrolled} enrolled</div>
                </div>
                <Badge variant="brand">{c.conversion}% conv.</Badge>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Today's Follow-ups</h3>
            <Link to="/follow-ups" className="text-xs text-brand-600 font-medium flex items-center gap-1 hover:underline">
              View all <ArrowRight size={12} />
            </Link>
          </div>
          {todayFollowUps.length === 0 ? (
            <p className="text-sm text-gray-500 py-4 text-center">No follow-ups scheduled for today.</p>
          ) : (
            <div className="space-y-2.5">
              {todayFollowUps.slice(0, 5).map((f) => (
                <div key={f.id} className="flex items-center justify-between p-2.5 rounded-lg bg-gray-50 dark:bg-gray-800/60 text-xs">
                  <div>
                    <div className="font-semibold text-gray-900 dark:text-white">{f.enquiry?.name}</div>
                    <div className="text-gray-500">{f.enquiry?.phone} • {formatDateTime(f.scheduledAt)}</div>
                  </div>
                  <Badge variant={f.outcome === 'PENDING' ? 'warning' : 'success'}>{f.type}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function CounselorDashboard({ name }: { name: string }) {
  const { data } = useQuery({
    queryKey: ['dashboard-counselor'],
    queryFn: () => api.get('/dashboard/counselor').then((r) => r.data.data),
  });
  const { data: todayFollowUps = [] } = useQuery<any[]>({
    queryKey: ['followups-today-widget'],
    queryFn: () => api.get('/followups/today').then((r) => r.data.data),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Counselor Dashboard</h1>
        <p className="text-sm text-gray-500">Welcome back, {name}</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="My Active Leads" value={data?.myLeads ?? 0} icon={Users} color="brand" />
        <StatCard title="Follow-ups Today" value={data?.todayFollowUps ?? 0} icon={Calendar} color="teal" />
        <StatCard title="Overdue Follow-ups" value={data?.overdueFollowUps ?? 0} icon={AlertCircle} color="red" />
      </div>
      <div className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold">Today's Follow-ups</h3>
          <Link to="/follow-ups" className="text-xs text-brand-600 font-medium hover:underline">Open Follow-ups →</Link>
        </div>
        {todayFollowUps.length === 0 ? (
          <p className="text-sm text-gray-500">No follow-ups due today.</p>
        ) : (
          <div className="space-y-2">
            {todayFollowUps.map((f) => (
              <div key={f.id} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800 flex items-center justify-between text-sm">
                <div>
                  <div className="font-semibold">{f.enquiry?.name}</div>
                  <div className="text-xs text-gray-500">{f.enquiry?.phone} • {formatDateTime(f.scheduledAt)}</div>
                </div>
                <Badge>{f.type}</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function TrainerDashboard({ name }: { name: string }) {
  const { data } = useQuery({
    queryKey: ['dashboard-trainer'],
    queryFn: () => api.get('/dashboard/trainer').then((r) => r.data.data),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Trainer Dashboard</h1>
        <p className="text-sm text-gray-500">Welcome back, {name}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {data?.myBatches?.map((b: any) => (
          <div key={b.id} className="card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="brand">{b.course?.name}</Badge>
              <Badge variant="success">{b.status}</Badge>
            </div>
            <h3 className="font-bold text-lg flex items-center gap-2">
              <Layers size={18} className="text-teal-500" /> {b.batchName}
            </h3>
            <p className="text-xs text-gray-500">{b.timing} • {b._count?.enrollments ?? 0} students</p>
            <Link to="/attendance" className="btn-primary text-xs w-full">
              Mark Today's Attendance
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

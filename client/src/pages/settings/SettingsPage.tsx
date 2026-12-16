import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Settings, Save, Plus, Trash2 } from 'lucide-react';
import api from '../../lib/api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { cn } from '../../lib/utils';

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'company' | 'templates'>('company');
  const [form, setForm] = useState<Record<string, string>>({});

  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplType, setTplType] = useState('WHATSAPP');
  const [tplBody, setTplBody] = useState('');

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: () => api.get('/settings').then((r) => r.data.data),
  });

  const { data: templates = [] } = useQuery<any[]>({
    queryKey: ['message-templates'],
    queryFn: () => api.get('/settings/templates').then((r) => r.data.data),
  });

  useEffect(() => {
    if (settings) setForm(settings);
  }, [settings]);

  const saveMutation = useMutation({
    mutationFn: () => api.patch('/settings', form),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast.success('Settings saved');
    },
    onError: () => toast.error('Failed to save settings'),
  });

  const createTplMutation = useMutation({
    mutationFn: () => api.post('/settings/templates', { name: tplName, type: tplType, body: tplBody }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-templates'] });
      toast.success('Template added');
      setTplOpen(false);
      setTplName(''); setTplBody('');
    },
  });

  const deleteTplMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/settings/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['message-templates'] });
      toast.success('Template deleted');
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
          <Settings className="text-brand-600" /> Settings
        </h1>
        <p className="text-sm text-gray-500">Configure company details, receipt prefixes, and message templates</p>
      </div>

      <div className="flex border-b border-gray-200 dark:border-gray-800 gap-1">
        {[
          { key: 'company', label: 'Company & System' },
          { key: 'templates', label: 'Message Templates' },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as any)}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              tab === t.key ? 'border-brand-600 text-brand-600' : 'border-transparent text-gray-500 hover:text-gray-700'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'company' ? (
        <div className="card p-6 max-w-2xl space-y-4">
          <Input label="Company Name" value={form.company_name || ''} onChange={(e) => setForm({ ...form, company_name: e.target.value })} />
          <Input label="Address" value={form.company_address || ''} onChange={(e) => setForm({ ...form, company_address: e.target.value })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Phone" value={form.company_phone || ''} onChange={(e) => setForm({ ...form, company_phone: e.target.value })} />
            <Input label="GST Number (Optional)" value={form.company_gst || ''} onChange={(e) => setForm({ ...form, company_gst: e.target.value })} />
            <Input label="Receipt Prefix" value={form.receipt_prefix || 'NGN-RCP'} onChange={(e) => setForm({ ...form, receipt_prefix: e.target.value })} />
            <Input label="Attendance Alert Threshold (%)" type="number" value={form.attendance_threshold || '75'} onChange={(e) => setForm({ ...form, attendance_threshold: e.target.value })} />
          </div>
          <div className="pt-2">
            <Button onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
              <Save size={15} /> Save Settings
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-xs text-gray-500">Supported variables: <code>{'{{name}}'}</code>, <code>{'{{course}}'}</code>, <code>{'{{demo_date}}'}</code></p>
            <Button size="sm" onClick={() => setTplOpen(true)}><Plus size={14} /> Add Template</Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {templates.map((t) => (
              <div key={t.id} className="card p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">{t.name}</span>
                  <div className="flex items-center gap-2">
                    <Badge variant="brand">{t.type}</Badge>
                    <button onClick={() => deleteTplMutation.mutate(t.id)} className="text-gray-400 hover:text-red-600">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-gray-600 dark:text-gray-400 whitespace-pre-wrap">{t.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal open={tplOpen} onClose={() => setTplOpen(false)} title="New Message Template">
        <div className="space-y-4">
          <Input label="Template Name" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="e.g. Demo Reminder" />
          <div>
            <label className="label">Message Body</label>
            <textarea rows={4} className="input" value={tplBody} onChange={(e) => setTplBody(e.target.value)} placeholder="Hi {{name}}, ..." />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTplOpen(false)}>Cancel</Button>
            <Button disabled={!tplName || !tplBody} loading={createTplMutation.isPending} onClick={() => createTplMutation.mutate()}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

import toast from 'react-hot-toast';
import api from './api';

export async function downloadReceipt(payment: { id: string; paidAt: string }, studentName: string) {
  try {
    const res = await api.get('/fees/payments/' + payment.id + '/receipt', { responseType: 'blob' });
    const name = studentName.normalize().replace(/[^\p{L}\p{M}\p{N} -]/gu, '').trim().replace(/\s+/g, '_') || 'Student';
    const day = new Date(payment.paidAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' }).replace(/\//g, '-');
    const link = document.createElement('a');
    link.download = name.slice(0, 70) + '_' + day + '.pdf';
    link.href = URL.createObjectURL(res.data);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  } catch {
    toast.error('Could not download the receipt PDF');
  }
}

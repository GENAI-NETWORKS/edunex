import { formatINR } from './utils';

interface ReceiptPayment {
  amount: number | string;
  mode: string;
  paidAt: string;
  receipt?: { receiptNumber: string } | null;
  feePlan?: {
    student?: { name: string; whatsapp?: string | null; phone?: string };
    enrollment?: { course?: { name: string } };
  };
}

export function receiptWhatsAppLink(payment: ReceiptPayment) {
  const student = payment.feePlan?.student;
  if (!student || !payment.receipt) return null;
  const raw = student.whatsapp?.trim() || student.phone?.trim() || '';
  if (!/^\+?[\d\s()-]+$/.test(raw)) return null;
  let phone = raw.replace(/\D/g, '');
  if (!raw.startsWith('+')) {
    phone = phone.replace(/^0(?=\d{10}$)/, '');
    if (phone.length === 10) phone = '91' + phone;
    else if (!/^91\d{10}$/.test(phone)) return null;
  }
  if (!/^[1-9]\d{7,14}$/.test(phone)) return null;
  const date = new Date(payment.paidAt).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
  });
  const course = payment.feePlan?.enrollment?.course?.name;
  const message = [
    'Hello ' + student.name + ',',
    '',
    'Thank you for your payment to *Neural Gen-AI Networks*.',
    '',
    '*Payment receipt* ' + payment.receipt.receiptNumber,
    ...(course ? ['Course: ' + course] : []),
    'Amount received: *' + formatINR(Number(payment.amount)) + '*',
    'Payment method: ' + payment.mode.replace(/_/g, ' '),
    'Date: ' + date,
    '',
    'Please keep this message for your records.',
  ].join('\n');
  return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
}

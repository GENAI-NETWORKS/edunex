import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { format, formatDistanceToNow } from 'date-fns';

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

export const formatDate = (date: string | Date, fmt = 'dd MMM yyyy'): string => {
  if (!date) return '-';
  return format(new Date(date), fmt);
};

export const formatDateTime = (date: string | Date): string => {
  if (!date) return '-';
  return format(new Date(date), 'dd MMM yyyy, hh:mm a');
};

export const timeAgo = (date: string | Date): string => {
  if (!date) return '-';
  return formatDistanceToNow(new Date(date), { addSuffix: true });
};

export const formatPhone = (phone: string): string => {
  const clean = phone.replace(/\D/g, '');
  if (clean.length === 10) return `+91 ${clean.slice(0, 5)} ${clean.slice(5)}`;
  return phone;
};

export const getWaLink = (phone: string, message = ''): string => {
  const clean = phone.replace(/\D/g, '');
  const intl = clean.startsWith('91') ? clean : `91${clean}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
};

export const getInitials = (name: string): string =>
  name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);

export const LEAD_STATUS_LABELS: Record<string, string> = {
  NEW: 'New', CONTACTED: 'Contacted', INTERESTED: 'Interested',
  DEMO_SCHEDULED: 'Demo Scheduled', DEMO_ATTENDED: 'Demo Attended',
  NEGOTIATION: 'Negotiation', ENROLLED: 'Enrolled', LOST: 'Lost', ON_HOLD: 'On Hold',
};

export const LEAD_STATUS_COLORS: Record<string, string> = {
  NEW: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  CONTACTED: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  INTERESTED: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/40 dark:text-cyan-300',
  DEMO_SCHEDULED: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300',
  DEMO_ATTENDED: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300',
  NEGOTIATION: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  ENROLLED: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  LOST: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  ON_HOLD: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
};

export const SCORE_COLORS: Record<string, string> = {
  HOT: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  WARM: 'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
  COLD: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
};

export const ATTENDANCE_COLORS: Record<string, string> = {
  PRESENT: 'bg-green-100 text-green-700', ABSENT: 'bg-red-100 text-red-700',
  LATE: 'bg-yellow-100 text-yellow-700', EXCUSED: 'bg-blue-100 text-blue-700',
  HOLIDAY: 'bg-gray-100 text-gray-500', CANCELLED: 'bg-gray-100 text-gray-400',
};

import { LeadStatus, LeadScore } from '@prisma/client';
import { differenceInDays } from 'date-fns';

export const computeLeadScore = (
  status: LeadStatus,
  lastFollowUpDate?: Date | null
): LeadScore => {
  const hotStatuses: LeadStatus[] = ['INTERESTED', 'DEMO_ATTENDED', 'NEGOTIATION', 'DEMO_SCHEDULED'];
  const coldStatuses: LeadStatus[] = ['NEW', 'LOST', 'ON_HOLD'];

  if (hotStatuses.includes(status)) {
    if (!lastFollowUpDate) return 'WARM';
    const daysSince = differenceInDays(new Date(), lastFollowUpDate);
    return daysSince <= 3 ? 'HOT' : 'WARM';
  }

  if (coldStatuses.includes(status)) return 'COLD';

  // CONTACTED
  if (!lastFollowUpDate) return 'COLD';
  const daysSince = differenceInDays(new Date(), lastFollowUpDate);
  return daysSince <= 7 ? 'WARM' : 'COLD';
};

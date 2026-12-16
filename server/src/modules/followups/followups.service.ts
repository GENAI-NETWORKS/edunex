import { prisma } from '../../config/prisma';
import { startOfDay, endOfDay } from 'date-fns';

const followUpInclude = {
  enquiry: { select: { id: true, name: true, phone: true, whatsapp: true, coursesInterested: true, leadStatus: true } },
  createdBy: { select: { id: true, name: true } },
};

export const followupsService = {
  async list(query: any, userId: string, role: string) {
    const where: any = {};
    if (role === 'COUNSELOR') where.createdById = userId;
    if (query.enquiryId) where.enquiryId = query.enquiryId;
    if (query.outcome) where.outcome = query.outcome;
    return prisma.followUp.findMany({ where, orderBy: { scheduledAt: 'asc' }, include: followUpInclude });
  },

  async today(userId: string, role: string) {
    const where: any = { scheduledAt: { gte: startOfDay(new Date()), lte: endOfDay(new Date()) } };
    if (role === 'COUNSELOR') where.createdById = userId;
    return prisma.followUp.findMany({ where, orderBy: { scheduledAt: 'asc' }, include: followUpInclude });
  },

  async overdue(userId: string, role: string) {
    const where: any = { scheduledAt: { lt: startOfDay(new Date()) }, outcome: 'PENDING' };
    if (role === 'COUNSELOR') where.createdById = userId;
    return prisma.followUp.findMany({ where, orderBy: { scheduledAt: 'asc' }, include: followUpInclude });
  },

  async upcoming(userId: string, role: string) {
    const where: any = { scheduledAt: { gt: endOfDay(new Date()) }, outcome: 'PENDING' };
    if (role === 'COUNSELOR') where.createdById = userId;
    return prisma.followUp.findMany({ where, orderBy: { scheduledAt: 'asc' }, include: followUpInclude });
  },

  async completed(userId: string, role: string) {
    const where: any = { outcome: { not: 'PENDING' } };
    if (role === 'COUNSELOR') where.createdById = userId;
    return prisma.followUp.findMany({ where, orderBy: { completedAt: 'desc' }, take: 100, include: followUpInclude });
  },

  async overdueCount(userId: string, role: string) {
    const where: any = { scheduledAt: { lt: startOfDay(new Date()) }, outcome: 'PENDING' };
    if (role === 'COUNSELOR') where.createdById = userId;
    return prisma.followUp.count({ where });
  },

  async create(data: { enquiryId: string; scheduledAt: Date; type: any; notes?: string }, userId: string) {
    const fu = await prisma.followUp.create({
      data: { ...data, createdById: userId },
      include: followUpInclude,
    });
    await prisma.interaction.create({
      data: { enquiryId: data.enquiryId, type: 'followup_scheduled', content: `Follow-up (${data.type}) scheduled for ${data.scheduledAt.toLocaleDateString('en-IN')}`, actorId: userId },
    });
    return fu;
  },

  async complete(id: string, data: { outcome: any; notes?: string; nextFollowUp?: any }, userId: string) {
    const fu = await prisma.followUp.update({
      where: { id },
      data: { outcome: data.outcome, notes: data.notes, completedAt: new Date() },
      include: followUpInclude,
    });

    await prisma.interaction.create({
      data: { enquiryId: fu.enquiryId, type: 'followup_completed', content: `Follow-up completed: ${data.outcome}${data.notes ? ' - ' + data.notes : ''}`, actorId: userId },
    });

    let nextFu = null;
    if (data.nextFollowUp) {
      nextFu = await prisma.followUp.create({
        data: { enquiryId: fu.enquiryId, ...data.nextFollowUp, createdById: userId },
      });
      await prisma.followUp.update({ where: { id }, data: { nextFollowUpId: nextFu.id } });
    }

    return { followUp: fu, nextFollowUp: nextFu };
  },

  async remove(id: string) {
    return prisma.followUp.delete({ where: { id } });
  },
};

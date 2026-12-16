import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';
import { computeLeadScore } from '../../utils/leadScore';
import { getPaginationParams, buildPaginatedResponse } from '../../utils/pagination';
import { writeAuditLog } from '../../utils/auditLog';

export const enquiriesService = {
  async list(query: any, userId: string, role: string) {
    const { page, limit, skip } = getPaginationParams(query);
    const where: any = { deletedAt: null };

    // Counselors only see their own leads
    if (role === 'COUNSELOR') where.assignedCounselorId = userId;

    if (query.status) where.leadStatus = query.status;
    if (query.source) where.source = query.source;
    if (query.score) where.leadScore = query.score;
    if (query.counselorId) where.assignedCounselorId = query.counselorId;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { phone: { contains: query.search } },
        { email: { contains: query.search } },
      ];
    }
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt.gte = new Date(query.from);
      if (query.to) where.createdAt.lte = new Date(query.to);
    }
    if (query.course) {
      where.coursesInterested = { array_contains: query.course };
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = (query.sortOrder as 'asc' | 'desc') || 'desc';

    const [total, data] = await Promise.all([
      prisma.enquiry.count({ where }),
      prisma.enquiry.findMany({
        where, skip, take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          counselor: { select: { id: true, name: true } },
          _count: { select: { followUps: true } },
        },
      }),
    ]);

    return buildPaginatedResponse(data, total, page, limit);
  },

  async kanban(userId: string, role: string) {
    const where: any = { deletedAt: null };
    if (role === 'COUNSELOR') where.assignedCounselorId = userId;

    const enquiries = await prisma.enquiry.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: { counselor: { select: { id: true, name: true } }, _count: { select: { followUps: true } } },
    });

    const statuses = ['NEW', 'CONTACTED', 'INTERESTED', 'DEMO_SCHEDULED', 'DEMO_ATTENDED', 'NEGOTIATION', 'ENROLLED', 'LOST', 'ON_HOLD'];
    const board: Record<string, typeof enquiries> = {};
    statuses.forEach((s) => { board[s] = []; });
    enquiries.forEach((e) => { board[e.leadStatus]?.push(e); });
    return board;
  },

  async create(data: any, creatorId: string) {
    // Check duplicates
    const dup = await prisma.enquiry.findFirst({
      where: { deletedAt: null, OR: [{ phone: data.phone }, ...(data.email ? [{ email: data.email }] : [])] },
    });

    const score = computeLeadScore(data.leadStatus || 'NEW', null);
    const enquiry = await prisma.enquiry.create({
      data: {
        ...data,
        leadStatus: data.leadStatus || 'NEW',
        leadScore: data.leadScore || score,
        email: data.email || null,
      },
    });

    await writeAuditLog({ userId: creatorId, action: 'CREATED', entity: 'Enquiry', entityId: enquiry.id });
    await prisma.interaction.create({
      data: { enquiryId: enquiry.id, type: 'created', content: `Enquiry created from ${data.source || 'WALK_IN'}`, actorId: creatorId },
    });

    return { enquiry, isDuplicate: !!dup, duplicateId: dup?.id };
  },

  async getById(id: string) {
    const enquiry = await prisma.enquiry.findFirst({
      where: { id, deletedAt: null },
      include: {
        counselor: { select: { id: true, name: true } },
        followUps: { orderBy: { scheduledAt: 'desc' }, include: { createdBy: { select: { id: true, name: true } } } },
        interactions: { orderBy: { createdAt: 'desc' } },
        enrollment: { include: { student: true, course: true, batch: true } },
      },
    });
    if (!enquiry) throw createError('Enquiry not found', 404);
    return enquiry;
  },

  async update(id: string, data: any, userId: string) {
    const before = await prisma.enquiry.findUnique({ where: { id } });
    const updated = await prisma.enquiry.update({ where: { id }, data });
    await writeAuditLog({ userId, action: 'UPDATED', entity: 'Enquiry', entityId: id });
    return updated;
  },

  async updateStatus(id: string, data: { leadStatus: string; lostReason?: string; notes?: string }, userId: string) {
    const before = await prisma.enquiry.findUnique({ where: { id } });
    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        leadStatus: data.leadStatus as any,
        ...(data.lostReason ? { lostReason: data.lostReason } : {}),
        leadScore: computeLeadScore(data.leadStatus as any, new Date()),
      },
    });

    await prisma.interaction.create({
      data: {
        enquiryId: id, type: 'status_change',
        content: `Status changed from ${before?.leadStatus} to ${data.leadStatus}${data.notes ? ': ' + data.notes : ''}`,
        actorId: userId,
        meta: { from: before?.leadStatus, to: data.leadStatus } as any,
      },
    });

    await writeAuditLog({ userId, action: 'STATUS_CHANGED', entity: 'Enquiry', entityId: id });
    return updated;
  },

  async remove(id: string, userId: string) {
    const updated = await prisma.enquiry.update({ where: { id }, data: { deletedAt: new Date() } });
    await writeAuditLog({ userId, action: 'DELETED', entity: 'Enquiry', entityId: id });
    return updated;
  },

  async getTimeline(id: string) {
    return prisma.interaction.findMany({
      where: { enquiryId: id },
      orderBy: { createdAt: 'desc' },
    });
  },

  async addNote(id: string, content: string, userId: string) {
    return prisma.interaction.create({
      data: { enquiryId: id, type: 'note', content, actorId: userId },
    });
  },

  async checkDuplicate(phone: string, email?: string) {
    const where: any = { deletedAt: null, OR: [{ phone }] };
    if (email) where.OR.push({ email });
    return prisma.enquiry.findFirst({ where, select: { id: true, name: true, phone: true, leadStatus: true } });
  },
};

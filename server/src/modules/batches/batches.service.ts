import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';

export const batchesService = {
  async list(query: { courseId?: string; status?: string; trainerId?: string }) {
    const where: any = {};
    if (query.courseId) where.courseId = query.courseId;
    if (query.status) where.status = query.status;
    if (query.trainerId) where.trainerId = query.trainerId;
    const batches = await prisma.batch.findMany({
      where,
      orderBy: { startDate: 'asc' },
      include: {
        course: { select: { id: true, name: true, category: true } },
        trainer: { select: { id: true, name: true } },
        _count: { select: { enrollments: true } },
      },
    });
    return batches.map((b) => ({
      ...b,
      enrolledCount: b._count.enrollments,
      availableSeats: b.capacity - b._count.enrollments,
      isFull: b._count.enrollments >= b.capacity,
    }));
  },

  async create(data: any) {
    return prisma.batch.create({
      data,
      include: { course: true, trainer: { select: { id: true, name: true } } },
    });
  },

  async getById(id: string, trainerView = false) {
    const batch = await prisma.batch.findUnique({
      where: { id },
      include: {
        course: trainerView ? { select: { id: true, name: true } } : true,
        trainer: { select: { id: true, name: true } },
        enrollments: { include: { student: { select: { id: true, name: true, studentCode: true, phone: true } } } },
        _count: { select: { enrollments: true } },
      },
    });
    if (!batch) throw createError('Batch not found', 404);
    return batch;
  },

  async update(id: string, data: any) {
    return prisma.batch.update({ where: { id }, data });
  },

  async remove(id: string) {
    return prisma.batch.update({ where: { id }, data: { status: 'COMPLETED' } });
  },

  async getStudents(batchId: string) {
    return prisma.enrollment.findMany({
      where: { batchId },
      include: { student: true, course: { select: { name: true } } },
    });
  },
};

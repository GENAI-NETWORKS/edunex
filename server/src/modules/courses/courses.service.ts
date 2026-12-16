import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';

export const coursesService = {
  async list(query: { isActive?: boolean; category?: string }) {
    const where: any = {};
    if (query.isActive !== undefined) where.isActive = query.isActive;
    if (query.category) where.category = { contains: query.category };
    return prisma.course.findMany({ where, orderBy: { name: 'asc' }, include: { _count: { select: { batches: true, enrollments: true } } } });
  },

  async create(data: any) {
    return prisma.course.create({ data: { ...data, fee: data.fee } });
  },

  async getById(id: string) {
    const course = await prisma.course.findUnique({ where: { id }, include: { batches: { include: { trainer: { select: { id: true, name: true } }, _count: { select: { enrollments: true } } } } } });
    if (!course) throw createError('Course not found', 404);
    return course;
  },

  async update(id: string, data: any) {
    return prisma.course.update({ where: { id }, data });
  },

  async remove(id: string) {
    // Soft-ish: set isActive false
    return prisma.course.update({ where: { id }, data: { isActive: false } });
  },
};

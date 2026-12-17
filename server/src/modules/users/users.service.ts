import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { createError } from '../../middleware/errorHandler';
import { Role } from '@prisma/client';

export const usersService = {
  async list() {
    return prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, phone: true, isActive: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
  },

  async create(data: { name: string; email: string; phone?: string; role: Role; password: string }) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) throw createError('Email already in use', 409);
    const passwordHash = await bcrypt.hash(data.password, 12);
    return prisma.user.create({
      data: { name: data.name, email: data.email, phone: data.phone, role: data.role, passwordHash },
      select: { id: true, name: true, email: true, role: true, phone: true, isActive: true },
    });
  },

  async getById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true, name: true, email: true, role: true, phone: true, isActive: true, createdAt: true },
    });
    if (!user) throw createError('User not found', 404);
    return user;
  },

  async update(id: string, data: Partial<{ name: string; email: string; phone: string; role: Role; isActive: boolean }>) {
    return prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, phone: true, isActive: true },
    });
  },

  async remove(id: string, actorId: string) {
    if (id === actorId) throw createError('You cannot delete your own account.', 400);
    await prisma.$transaction(async (tx) => {
      const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true, isActive: true } });
      if (!actor?.isActive || actor.role !== 'ADMIN') throw createError('Active admin required.', 403);
      const user = await tx.user.findUnique({
        where: { id },
        select: { _count: { select: { enquiries: true, batches: true, enrollments: true, followUps: true } } },
      });
      if (!user) throw createError('User not found', 404);
      const links = Object.entries(user._count).filter(([, count]) => count > 0).map(([key]) => key);
      if (links.length) throw createError(`Linked records: ${links.join(', ')}. Disable this user instead.`, 409);
      await tx.notification.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    }, { isolationLevel: 'Serializable', timeout: 15000 });
  },

  async deactivate(id: string) {
    return prisma.user.update({ where: { id }, data: { isActive: false } });
  },

  async resetPassword(id: string, newPassword: string) {
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({ where: { id }, data: { passwordHash } });
    await prisma.refreshToken.deleteMany({ where: { userId: id } });
    return { message: 'Password reset successfully' };
  },
};

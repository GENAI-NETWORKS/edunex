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

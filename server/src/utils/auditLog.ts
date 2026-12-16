import { prisma } from '../config/prisma';

export const writeAuditLog = async (params: {
  userId?: string;
  action: string;
  entity: string;
  entityId: string;
  changes?: Record<string, { from: unknown; to: unknown }>;
  ipAddress?: string;
}) => {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        changes: params.changes as any,
        ipAddress: params.ipAddress,
      },
    });
  } catch (err) {
    console.error('[AuditLog] Failed to write audit log:', err);
  }
};

import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken, JwtPayload } from '../config/jwt';
import { prisma } from '../config/prisma';

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export const authenticate = async (req: AuthRequest, res: Response, next: NextFunction): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, message: 'No token provided' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    req.user = verifyAccessToken(token);
  } catch {
    res.status(401).json({ success: false, message: 'Invalid or expired token' });
    return;
  }
  // A signed token can outlive a deleted or disabled account.
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.userId }, select: { isActive: true, role: true, email: true },
    });
    if (!user?.isActive) {
      res.status(401).json({ success: false, message: 'Account unavailable' });
      return;
    }
    req.user = { userId: req.user.userId, role: user.role, email: user.email };
    next();
  } catch (err) { next(err); }
};

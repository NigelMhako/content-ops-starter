import type { Request, Response, NextFunction } from 'express';

import { verifyAccessToken } from '../auth';
import { prisma } from '../prisma';
import type { AppUserRole } from '../validators';

type AuthUser = {
  id: string;
  roles: AppUserRole[];
};

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthUser;
  }
}

export const requireAuth = (req: Request, res: Response, next: NextFunction): void => {
  const authHeader = req.header('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;

  if (!token) {
    res.status(401).json({ error: 'Missing access token' });
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    if (payload.type !== 'access') {
      res.status(401).json({ error: 'Invalid access token type' });
      return;
    }

    req.authUser = { id: payload.sub, roles: payload.roles };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired access token' });
  }
};

export const requireRoles = (...allowedRoles: AppUserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    if (!allowedRoles.some((role) => req.authUser?.roles.includes(role))) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    next();
  };
};

export const requireApprovedCook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  const userId = req.authUser?.id;

  if (!userId) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const cookProfile = await prisma.cookProfile.findUnique({
    where: { userId },
    select: { status: true },
  });

  if (!cookProfile || cookProfile.status !== 'APPROVED') {
    res.status(403).json({ error: 'Cook must be approved by admin before this action' });
    return;
  }

  next();
};

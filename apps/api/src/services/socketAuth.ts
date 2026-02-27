import { verifyAccessToken } from '../auth';
import type { AppUserRole } from '../validators';

export type SocketAuthUser = {
  id: string;
  roles: AppUserRole[];
};

export const parseBearerToken = (authHeader?: string): string | null => {
  if (!authHeader) return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7);
};

export const authenticateSocketToken = (token?: string): SocketAuthUser => {
  if (!token) {
    throw new Error('Missing token');
  }

  const payload = verifyAccessToken(token);
  if (payload.type !== 'access') {
    throw new Error('Invalid token type');
  }

  return { id: payload.sub, roles: payload.roles };
};

export const canAccessOrder = (args: {
  requesterId: string;
  requesterRoles: AppUserRole[];
  customerId: string;
  cookProfileId: string;
}): boolean => {
  if (args.requesterRoles.includes('admin')) return true;
  return args.requesterId === args.customerId || args.requesterId === args.cookProfileId;
};

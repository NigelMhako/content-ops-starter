import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { env } from './env';
import type { AppUserRole } from './validators';

type TokenPayload = {
  sub: string;
  roles: AppUserRole[];
  type: 'access' | 'refresh';
};

export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, 12);
};

export const verifyPassword = async (password: string, passwordHash: string): Promise<boolean> => {
  return bcrypt.compare(password, passwordHash);
};

export const signAccessToken = (userId: string, roles: AppUserRole[]): string => {
  return jwt.sign({ sub: userId, roles, type: 'access' } satisfies TokenPayload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL,
  });
};

export const signRefreshToken = (userId: string, roles: AppUserRole[]): string => {
  return jwt.sign({ sub: userId, roles, type: 'refresh' } satisfies TokenPayload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_TTL,
  });
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
};

export const prismaRoleToAppRole = (role: 'CUSTOMER' | 'COOK' | 'ADMIN'): AppUserRole => {
  return role.toLowerCase() as AppUserRole;
};

export const appRoleToPrismaRole = (role: AppUserRole): 'CUSTOMER' | 'COOK' | 'ADMIN' => {
  return role.toUpperCase() as 'CUSTOMER' | 'COOK' | 'ADMIN';
};

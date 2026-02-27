export type AdminUser = {
  id: string;
  email: string;
  roles: string[];
};

export type CookListItem = {
  userId: string;
  displayName: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  verificationBadge: boolean;
  createdAt: string;
  user: {
    email: string;
    phone: string;
  };
};

export type VerificationDocument = {
  id: string;
  type: string;
  url: string;
  status: string;
  reviewedByAdminId?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
};

export type CookDetail = {
  userId: string;
  displayName: string;
  bio: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  verificationBadge: boolean;
  verificationBadgeNote?: string | null;
  user: {
    id: string;
    email: string;
    phone: string;
    roles: string[];
  };
  verificationDocuments: VerificationDocument[];
};

export type AuditLog = {
  id: string;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

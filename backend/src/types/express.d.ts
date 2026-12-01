import type { UserRole } from "@roadwatch/shared";

export interface AuthenticatedContext {
  userId: string;
  email?: string;
  roles?: UserRole[];
  permissions?: string[];
}

declare global {
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthenticatedContext;
    }
  }
}

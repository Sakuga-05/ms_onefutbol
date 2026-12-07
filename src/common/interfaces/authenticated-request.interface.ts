import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  authenticatedEmail: string;
}

import type { Request, Response, NextFunction } from 'express';
export type Role = 'ADMIN' | 'EDITOR' | 'AUTHOR';
export interface AuthPayload {
    userId: string;
    email: string;
    role: Role;
}
export interface AuthenticatedRequest extends Request {
    user?: AuthPayload;
}
export declare function signAccessToken(payload: AuthPayload): string;
export declare function signRefreshToken(payload: AuthPayload): string;
export declare function verifyToken(token: string, secret?: string): AuthPayload | null;
/**
 * Express middleware that validates the JWT from the Authorization header.
 * Attaches the decoded payload to `req.user`.
 * Returns 401 if the token is missing, invalid, or expired.
 */
export declare function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void;
/**
 * Express middleware factory that checks the authenticated user's role
 * against a list of allowed roles. Must be used after `requireAuth`.
 * Returns 403 if the user's role is not in the allowed list.
 */
export declare function requireRole(...roles: Role[]): (req: AuthenticatedRequest, res: Response, next: NextFunction) => void;
//# sourceMappingURL=auth.d.ts.map
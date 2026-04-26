"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signAccessToken = signAccessToken;
exports.signRefreshToken = signRefreshToken;
exports.verifyToken = verifyToken;
exports.requireAuth = requireAuth;
exports.requireRole = requireRole;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
// ─── Secrets ─────────────────────────────────────────────────────────────────
function getAccessSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret)
        throw new Error('JWT_SECRET environment variable is not set');
    return secret;
}
function getRefreshSecret() {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret)
        throw new Error('JWT_REFRESH_SECRET environment variable is not set');
    return secret;
}
// ─── Token helpers ───────────────────────────────────────────────────────────
function signAccessToken(payload) {
    return jsonwebtoken_1.default.sign(payload, getAccessSecret(), {
        algorithm: 'HS256',
        expiresIn: '15m',
    });
}
function signRefreshToken(payload) {
    return jsonwebtoken_1.default.sign(payload, getRefreshSecret(), {
        algorithm: 'HS256',
        expiresIn: '7d',
    });
}
function verifyToken(token, secret) {
    try {
        const decoded = jsonwebtoken_1.default.verify(token, secret ?? getAccessSecret(), {
            algorithms: ['HS256'],
        });
        return decoded;
    }
    catch {
        return null;
    }
}
// ─── Middleware ───────────────────────────────────────────────────────────────
/**
 * Express middleware that validates the JWT from the Authorization header.
 * Attaches the decoded payload to `req.user`.
 * Returns 401 if the token is missing, invalid, or expired.
 */
function requireAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({
            error: {
                code: 'UNAUTHORIZED',
                message: 'Missing or invalid Authorization header',
            },
        });
        return;
    }
    const token = header.slice(7); // strip "Bearer "
    const payload = verifyToken(token);
    if (!payload) {
        res.status(401).json({
            error: {
                code: 'UNAUTHORIZED',
                message: 'Invalid or expired token',
            },
        });
        return;
    }
    req.user = payload;
    next();
}
/**
 * Express middleware factory that checks the authenticated user's role
 * against a list of allowed roles. Must be used after `requireAuth`.
 * Returns 403 if the user's role is not in the allowed list.
 */
function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            res.status(401).json({
                error: {
                    code: 'UNAUTHORIZED',
                    message: 'Authentication required',
                },
            });
            return;
        }
        if (!roles.includes(req.user.role)) {
            res.status(403).json({
                error: {
                    code: 'FORBIDDEN',
                    message: 'Insufficient permissions',
                },
            });
            return;
        }
        next();
    };
}
//# sourceMappingURL=auth.js.map
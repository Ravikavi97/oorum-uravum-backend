"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRateLimiter = exports.publicRateLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
// ─── Shared 429 handler ──────────────────────────────────────────────────────
function rateLimitHandler(_req, res) {
    res.status(429).json({
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests. Please try again later.',
        },
    });
}
// ─── Public rate limiter: 100 req/min per IP ─────────────────────────────────
exports.publicRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.ip ?? 'unknown',
    handler: rateLimitHandler,
});
// ─── Authenticated rate limiter: 30 req/min per user ─────────────────────────
exports.authRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => {
        const authReq = req;
        return authReq.user?.userId ?? req.ip ?? 'unknown';
    },
    handler: rateLimitHandler,
});
//# sourceMappingURL=rateLimiter.js.map
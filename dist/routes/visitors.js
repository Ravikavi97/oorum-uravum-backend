"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const crypto_1 = __importDefault(require("crypto"));
const prisma_1 = require("../lib/prisma");
const router = (0, express_1.Router)();
// Live threshold: sessions active in the last 5 minutes
const LIVE_THRESHOLD_MS = 5 * 60 * 1000;
function todayDate() {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
// ─── POST /ping — Record a visitor heartbeat ────────────────────────────────
router.post('/ping', async (req, res) => {
    try {
        // Get or create session ID from body
        let sessionId = req.body?.sessionId;
        const isNew = !sessionId;
        if (!sessionId) {
            sessionId = crypto_1.default.randomUUID();
        }
        const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || '';
        const userAgent = (req.headers['user-agent'] || '').slice(0, 500);
        const now = new Date();
        // Upsert session
        await prisma_1.prisma.visitorSession.upsert({
            where: { sessionId },
            update: { lastSeen: now, ip, userAgent },
            create: { sessionId, ip, userAgent, lastSeen: now },
        });
        // If new session, increment today's count and total
        if (isNew) {
            const today = todayDate();
            await prisma_1.prisma.visitorCount.upsert({
                where: { date: today },
                update: { count: { increment: 1 } },
                create: { date: today, count: 1 },
            });
            await prisma_1.prisma.visitorTotal.upsert({
                where: { id: 'total' },
                update: { total: { increment: 1 } },
                create: { id: 'total', total: 1 },
            });
        }
        res.json({ sessionId });
    }
    catch (err) {
        console.error('[visitors] POST /ping error:', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to record visit' } });
    }
});
// ─── GET /stats — Get visitor statistics ─────────────────────────────────────
router.get('/stats', async (_req, res) => {
    try {
        const now = new Date();
        const liveThreshold = new Date(now.getTime() - LIVE_THRESHOLD_MS);
        const today = todayDate();
        const [liveCount, todayRow, totalRow] = await Promise.all([
            prisma_1.prisma.visitorSession.count({ where: { lastSeen: { gte: liveThreshold } } }),
            prisma_1.prisma.visitorCount.findUnique({ where: { date: today } }),
            prisma_1.prisma.visitorTotal.findUnique({ where: { id: 'total' } }),
        ]);
        res.json({
            live: liveCount,
            today: todayRow?.count ?? 0,
            total: totalRow?.total ?? 0,
        });
    }
    catch (err) {
        console.error('[visitors] GET /stats error:', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch stats' } });
    }
});
exports.default = router;
//# sourceMappingURL=visitors.js.map
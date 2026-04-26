"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const router = (0, express_1.Router)();
// ─── Prohibited keyword filter ───────────────────────────────────────────────
const PROHIBITED_KEYWORDS = [
    'spam', 'scam', 'viagra', 'casino', 'porn', 'xxx',
    'abuse', 'hate', 'kill', 'threat', 'bomb',
];
function containsProhibitedContent(text) {
    const lower = text.toLowerCase();
    return PROHIBITED_KEYWORDS.some((kw) => lower.includes(kw));
}
// ─── Zod Schemas ─────────────────────────────────────────────────────────────
const submitCommentSchema = zod_1.z.object({
    articleId: zod_1.z.string().min(1, 'Article ID is required'),
    displayName: zod_1.z.string().min(1, 'Display name is required'),
    email: zod_1.z.string().email('Valid email is required'),
    content: zod_1.z.string().min(1, 'Comment content is required'),
});
// ─── POST / — Submit comment (public) ────────────────────────────────────────
router.post('/', async (req, res) => {
    const parsed = submitCommentSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid request body',
                details: parsed.error.flatten().fieldErrors,
            },
        });
        return;
    }
    try {
        const { articleId, displayName, email, content } = parsed.data;
        // Verify article exists
        const article = await prisma_1.prisma.article.findUnique({ where: { id: articleId } });
        if (!article) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Article not found' },
            });
            return;
        }
        // Keyword filter: flag if prohibited content detected
        const isFlagged = containsProhibitedContent(content);
        const comment = await prisma_1.prisma.comment.create({
            data: {
                displayName,
                email,
                content,
                status: isFlagged ? 'FLAGGED' : 'PENDING',
                articleId,
            },
        });
        res.status(201).json(comment);
    }
    catch (err) {
        console.error('[comments] POST / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to submit comment' },
        });
    }
});
// ─── GET /admin/all — List all comments for admin moderation ─────────────────
router.get('/admin/all', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize) || 10));
        const skip = (page - 1) * pageSize;
        const status = req.query.status;
        const validStatuses = ['PENDING', 'FLAGGED', 'APPROVED', 'REJECTED'];
        const where = status && validStatuses.includes(status) ? { status: status } : {};
        const [data, total] = await Promise.all([
            prisma_1.prisma.comment.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: pageSize,
                include: {
                    article: {
                        select: { title: true },
                    },
                },
            }),
            prisma_1.prisma.comment.count({ where }),
        ]);
        res.json({ data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
    }
    catch (err) {
        console.error('[comments] GET /admin/all error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch comments' },
        });
    }
});
// ─── GET /:articleId — Get approved comments for article, paginated ──────────
router.get('/:articleId', async (req, res) => {
    try {
        const articleId = req.params.articleId;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const pageSize = 20;
        const skip = (page - 1) * pageSize;
        const [data, total] = await Promise.all([
            prisma_1.prisma.comment.findMany({
                where: { articleId, status: 'APPROVED' },
                orderBy: { createdAt: 'asc' },
                skip,
                take: pageSize,
            }),
            prisma_1.prisma.comment.count({ where: { articleId, status: 'APPROVED' } }),
        ]);
        const totalPages = Math.ceil(total / pageSize);
        res.json({ data, total, page, pageSize, totalPages });
    }
    catch (err) {
        console.error('[comments] GET /:articleId error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch comments' },
        });
    }
});
// ─── PUT /:id/approve — Approve comment (Editor+ role) ──────────────────────
router.put('/:id/approve', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.comment.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Comment not found' },
            });
            return;
        }
        const comment = await prisma_1.prisma.comment.update({
            where: { id },
            data: { status: 'APPROVED' },
        });
        res.json(comment);
    }
    catch (err) {
        console.error('[comments] PUT /:id/approve error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to approve comment' },
        });
    }
});
// ─── PUT /:id/reject — Reject comment (Editor+ role) ────────────────────────
router.put('/:id/reject', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.comment.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Comment not found' },
            });
            return;
        }
        const comment = await prisma_1.prisma.comment.update({
            where: { id },
            data: { status: 'REJECTED' },
        });
        res.json(comment);
    }
    catch (err) {
        console.error('[comments] PUT /:id/reject error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to reject comment' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=comments.js.map
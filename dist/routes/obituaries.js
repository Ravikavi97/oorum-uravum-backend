"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const multer_1 = __importDefault(require("multer"));
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const cache_1 = require("../lib/cache");
const router = (0, express_1.Router)();
// ─── Zod Schemas ─────────────────────────────────────────────────────────────
const createObituarySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required'),
    content: zod_1.z.string().min(1, 'Content is required'),
    publishedAt: zod_1.z.string().datetime().optional(),
});
const updateObituarySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required').optional(),
    content: zod_1.z.string().min(1, 'Content is required').optional(),
    publishedAt: zod_1.z.string().datetime().optional(),
});
// ─── Multer setup (memory storage for image bytes) ───────────────────────────
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});
// ─── GET / — List obituaries ─────────────────────────────────────────────────
router.get('/', async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const pageSize = Math.min(50, Math.max(1, parseInt(req.query.pageSize) || 10));
        const offset = (page - 1) * pageSize;
        const [data, total] = await Promise.all([
            prisma_1.prisma.obituary.findMany({
                orderBy: { publishedAt: 'desc' },
                skip: offset,
                take: pageSize,
                select: { id: true, name: true, content: true, sourceUrl: true, publishedAt: true, createdAt: true },
            }),
            prisma_1.prisma.obituary.count(),
        ]);
        res.json({ data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
    }
    catch (err) {
        console.error('[obituaries] GET / error:', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch obituaries' } });
    }
});
// ─── GET /:id/image — Serve obituary image ──────────────────────────────────
router.get('/:id/image', async (req, res) => {
    try {
        const obit = await prisma_1.prisma.obituary.findUnique({
            where: { id: req.params.id },
            select: { imageData: true },
        });
        if (!obit?.imageData) {
            res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Image not found' } });
            return;
        }
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.send(Buffer.from(obit.imageData));
    }
    catch (err) {
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch image' } });
    }
});
// ─── POST / — Create obituary (Author+ role) ────────────────────────────────
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR', 'AUTHOR'), (req, res, next) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            if (err instanceof multer_1.default.MulterError && err.code === 'LIMIT_FILE_SIZE') {
                res.status(400).json({
                    error: { code: 'FILE_TOO_LARGE', message: 'File exceeds maximum size of 10MB' },
                });
                return;
            }
            res.status(400).json({
                error: { code: 'UPLOAD_ERROR', message: err.message },
            });
            return;
        }
        next();
    });
}, async (req, res) => {
    const parsed = createObituarySchema.safeParse(req.body);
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
        const { name, content, publishedAt } = parsed.data;
        const obituary = await prisma_1.prisma.obituary.create({
            data: {
                name,
                content,
                publishedAt: publishedAt ? new Date(publishedAt) : new Date(),
                ...(req.file && { imageData: new Uint8Array(req.file.buffer) }),
            },
            select: { id: true, name: true, content: true, sourceUrl: true, publishedAt: true, createdAt: true },
        });
        // Invalidate obituary caches
        await (0, cache_1.invalidateByTags)(['obituaries']);
        res.status(201).json(obituary);
    }
    catch (err) {
        console.error('[obituaries] POST / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to create obituary' },
        });
    }
});
// ─── PUT /:id — Update obituary (Author+ role) ──────────────────────────────
router.put('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR', 'AUTHOR'), (req, res, next) => {
    upload.single('image')(req, res, (err) => {
        if (err) {
            if (err instanceof multer_1.default.MulterError && err.code === 'LIMIT_FILE_SIZE') {
                res.status(400).json({
                    error: { code: 'FILE_TOO_LARGE', message: 'File exceeds maximum size of 10MB' },
                });
                return;
            }
            res.status(400).json({
                error: { code: 'UPLOAD_ERROR', message: err.message },
            });
            return;
        }
        next();
    });
}, async (req, res) => {
    const parsed = updateObituarySchema.safeParse(req.body);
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
        const id = req.params.id;
        const existing = await prisma_1.prisma.obituary.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Obituary not found' },
            });
            return;
        }
        const { name, content, publishedAt } = parsed.data;
        const obituary = await prisma_1.prisma.obituary.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(content !== undefined && { content }),
                ...(publishedAt !== undefined && { publishedAt: new Date(publishedAt) }),
                ...(req.file && { imageData: new Uint8Array(req.file.buffer) }),
            },
            select: { id: true, name: true, content: true, sourceUrl: true, publishedAt: true, createdAt: true },
        });
        // Invalidate obituary caches
        await (0, cache_1.invalidateByTags)(['obituaries', `obituary:${id}`]);
        res.json(obituary);
    }
    catch (err) {
        console.error('[obituaries] PUT /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to update obituary' },
        });
    }
});
// ─── DELETE /:id — Delete obituary (Editor+ role) ───────────────────────────
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.obituary.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Obituary not found' },
            });
            return;
        }
        await prisma_1.prisma.obituary.delete({ where: { id } });
        // Invalidate obituary caches
        await (0, cache_1.invalidateByTags)(['obituaries', `obituary:${id}`]);
        res.json({ message: 'Obituary deleted successfully' });
    }
    catch (err) {
        console.error('[obituaries] DELETE /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to delete obituary' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=obituaries.js.map
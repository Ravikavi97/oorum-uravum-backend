"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const cache_1 = require("../lib/cache");
const slug_1 = require("../lib/slug");
const revalidate_1 = require("../lib/revalidate");
const router = (0, express_1.Router)();
// ─── Zod Schemas ─────────────────────────────────────────────────────────────
const createTagSchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required'),
});
const updateTagSchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required').optional(),
});
// ─── GET / — List all tags ───────────────────────────────────────────────────
router.get('/', async (_req, res) => {
    try {
        const cacheKey = 'tags:list';
        const cached = await (0, cache_1.getCached)(cacheKey);
        if (cached) {
            res.json(cached);
            return;
        }
        const tags = await prisma_1.prisma.tag.findMany({
            include: {
                _count: { select: { articles: true } },
            },
            orderBy: { name: 'asc' },
        });
        await (0, cache_1.setCached)(cacheKey, tags, cache_1.TAG_TTL);
        await (0, cache_1.addTagsToKey)(cacheKey, ['tags']);
        res.json(tags);
    }
    catch (err) {
        console.error('[tags] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch tags' },
        });
    }
});
// ─── POST / — Create tag (Editor+ role) ─────────────────────────────────────
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    const parsed = createTagSchema.safeParse(req.body);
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
        const { name } = parsed.data;
        const slug = await (0, slug_1.generateUniqueSlug)(name, 'tag');
        const tag = await prisma_1.prisma.tag.create({
            data: { name, slug },
            include: {
                _count: { select: { articles: true } },
            },
        });
        // Invalidate tag list cache
        await (0, cache_1.invalidateByTags)(['tags']);
        (0, revalidate_1.revalidateFrontend)();
        res.status(201).json(tag);
    }
    catch (err) {
        console.error('[tags] POST / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to create tag' },
        });
    }
});
// ─── PUT /:id — Update tag (Editor+ role) ───────────────────────────────────
router.put('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    const parsed = updateTagSchema.safeParse(req.body);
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
        const existing = await prisma_1.prisma.tag.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Tag not found' },
            });
            return;
        }
        const { name } = parsed.data;
        // Regenerate slug if name changed
        let newSlug;
        if (name && name !== existing.name) {
            newSlug = await (0, slug_1.generateUniqueSlug)(name, 'tag');
        }
        const tag = await prisma_1.prisma.tag.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(newSlug && { slug: newSlug }),
            },
            include: {
                _count: { select: { articles: true } },
            },
        });
        // Invalidate caches
        await (0, cache_1.invalidateByTags)(['tags', `tag:${id}`]);
        (0, revalidate_1.revalidateFrontend)();
        res.json(tag);
    }
    catch (err) {
        console.error('[tags] PUT /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to update tag' },
        });
    }
});
// ─── DELETE /:id — Delete tag (Editor+ role) ────────────────────────────────
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.tag.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Tag not found' },
            });
            return;
        }
        await prisma_1.prisma.tag.delete({ where: { id } });
        // Invalidate caches
        await (0, cache_1.invalidateByTags)(['tags', `tag:${id}`]);
        (0, revalidate_1.revalidateFrontend)();
        res.json({ message: 'Tag deleted successfully' });
    }
    catch (err) {
        console.error('[tags] DELETE /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to delete tag' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=tags.js.map
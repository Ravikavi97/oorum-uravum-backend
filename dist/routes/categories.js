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
const createCategorySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required'),
    description: zod_1.z.string().optional(),
    parentId: zod_1.z.string().optional(),
});
const updateCategorySchema = zod_1.z.object({
    name: zod_1.z.string().min(1, 'Name is required').optional(),
    description: zod_1.z.string().nullable().optional(),
    parentId: zod_1.z.string().nullable().optional(),
});
// ─── GET / — List all categories with hierarchy ──────────────────────────────
router.get('/', async (_req, res) => {
    try {
        const cacheKey = 'categories:list';
        const cached = await (0, cache_1.getCached)(cacheKey);
        if (cached) {
            res.json(cached);
            return;
        }
        const categories = await prisma_1.prisma.category.findMany({
            include: {
                children: { select: { id: true, name: true, slug: true, description: true, parentId: true } },
                parent: { select: { id: true, name: true, slug: true } },
                _count: { select: { articles: true } },
            },
            orderBy: { name: 'asc' },
        });
        await (0, cache_1.setCached)(cacheKey, categories, cache_1.CATEGORY_TTL);
        await (0, cache_1.addTagsToKey)(cacheKey, ['categories']);
        res.json(categories);
    }
    catch (err) {
        console.error('[categories] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch categories' },
        });
    }
});
// ─── POST / — Create category (Editor+ role) ────────────────────────────────
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    const parsed = createCategorySchema.safeParse(req.body);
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
        const { name, description, parentId } = parsed.data;
        // Verify parent exists if provided
        if (parentId) {
            const parent = await prisma_1.prisma.category.findUnique({ where: { id: parentId } });
            if (!parent) {
                res.status(400).json({
                    error: { code: 'INVALID_PARENT', message: 'Parent category not found' },
                });
                return;
            }
        }
        const slug = await (0, slug_1.generateUniqueSlug)(name, 'category');
        const category = await prisma_1.prisma.category.create({
            data: {
                name,
                slug,
                description: description ?? null,
                parentId: parentId ?? null,
            },
            include: {
                children: { select: { id: true, name: true, slug: true, description: true, parentId: true } },
                parent: { select: { id: true, name: true, slug: true } },
                _count: { select: { articles: true } },
            },
        });
        // Invalidate category list cache
        await (0, cache_1.invalidateByTags)(['categories']);
        (0, revalidate_1.revalidateFrontend)();
        res.status(201).json(category);
    }
    catch (err) {
        console.error('[categories] POST / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to create category' },
        });
    }
});
// ─── PUT /:id — Update category (Editor+ role) ──────────────────────────────
router.put('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    const parsed = updateCategorySchema.safeParse(req.body);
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
        const existing = await prisma_1.prisma.category.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Category not found' },
            });
            return;
        }
        const { name, description, parentId } = parsed.data;
        // Verify parent exists if changing
        if (parentId !== undefined && parentId !== null) {
            // Prevent self-referencing
            if (parentId === id) {
                res.status(400).json({
                    error: { code: 'INVALID_PARENT', message: 'Category cannot be its own parent' },
                });
                return;
            }
            const parent = await prisma_1.prisma.category.findUnique({ where: { id: parentId } });
            if (!parent) {
                res.status(400).json({
                    error: { code: 'INVALID_PARENT', message: 'Parent category not found' },
                });
                return;
            }
        }
        // Regenerate slug if name changed
        let newSlug;
        if (name && name !== existing.name) {
            newSlug = await (0, slug_1.generateUniqueSlug)(name, 'category');
        }
        const category = await prisma_1.prisma.category.update({
            where: { id },
            data: {
                ...(name !== undefined && { name }),
                ...(newSlug && { slug: newSlug }),
                ...(description !== undefined && { description }),
                ...(parentId !== undefined && { parentId }),
            },
            include: {
                children: { select: { id: true, name: true, slug: true, description: true, parentId: true } },
                parent: { select: { id: true, name: true, slug: true } },
                _count: { select: { articles: true } },
            },
        });
        // Invalidate caches
        await (0, cache_1.invalidateByTags)(['categories', `category:${id}`]);
        (0, revalidate_1.revalidateFrontend)();
        res.json(category);
    }
    catch (err) {
        console.error('[categories] PUT /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to update category' },
        });
    }
});
// ─── DELETE /:id — Delete category (Admin only) ─────────────────────────────
// Rejects deletion if articles are associated (Restrict on delete per Req 15.5)
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.category.findUnique({
            where: { id },
            include: { _count: { select: { articles: true } } },
        });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Category not found' },
            });
            return;
        }
        // Reject if articles are associated
        if (existing._count.articles > 0) {
            res.status(409).json({
                error: {
                    code: 'HAS_ARTICLES',
                    message: `Cannot delete category with ${existing._count.articles} associated article(s). Reassign or delete them first.`,
                },
            });
            return;
        }
        await prisma_1.prisma.category.delete({ where: { id } });
        // Invalidate caches
        await (0, cache_1.invalidateByTags)(['categories', `category:${id}`]);
        (0, revalidate_1.revalidateFrontend)();
        res.json({ message: 'Category deleted successfully' });
    }
    catch (err) {
        console.error('[categories] DELETE /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to delete category' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=categories.js.map
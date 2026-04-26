"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const cache_1 = require("../lib/cache");
const router = (0, express_1.Router)();
// Fields to return for public author profiles (no passwordHash)
const authorSelect = {
    id: true,
    name: true,
    slug: true,
    role: true,
    bio: true,
    profileImage: true,
    socialLinks: true,
    createdAt: true,
};
// ─── GET / — List all authors (users with AUTHOR, EDITOR, or ADMIN roles) ───
router.get('/', async (_req, res) => {
    try {
        const cacheKey = 'authors:list';
        const cached = await (0, cache_1.getCached)(cacheKey);
        if (cached) {
            res.json(cached);
            return;
        }
        const authors = await prisma_1.prisma.user.findMany({
            where: {
                role: { in: ['AUTHOR', 'EDITOR', 'ADMIN'] },
            },
            select: {
                ...authorSelect,
                _count: { select: { articles: { where: { status: 'PUBLISHED' } } } },
            },
            orderBy: { name: 'asc' },
        });
        await (0, cache_1.setCached)(cacheKey, authors, cache_1.AUTHOR_TTL);
        await (0, cache_1.addTagsToKey)(cacheKey, ['authors']);
        res.json(authors);
    }
    catch (err) {
        console.error('[authors] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch authors' },
        });
    }
});
// ─── GET /:slug — Author profile with published article count ────────────────
router.get('/:slug', async (req, res) => {
    try {
        const slug = req.params.slug;
        const cacheKey = `authors:detail:${slug}`;
        const cached = await (0, cache_1.getCached)(cacheKey);
        if (cached) {
            res.json(cached);
            return;
        }
        const author = await prisma_1.prisma.user.findUnique({
            where: { slug },
            select: {
                ...authorSelect,
                _count: { select: { articles: { where: { status: 'PUBLISHED' } } } },
            },
        });
        if (!author) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Author not found' },
            });
            return;
        }
        await (0, cache_1.setCached)(cacheKey, author, cache_1.AUTHOR_TTL);
        await (0, cache_1.addTagsToKey)(cacheKey, ['authors', `author:${author.id}`]);
        res.json(author);
    }
    catch (err) {
        console.error('[authors] GET /:slug error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch author' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=authors.js.map
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const router = (0, express_1.Router)();
const SITE_URL = process.env.SITE_URL || 'http://localhost:3000';
router.get('/', async (_req, res) => {
    try {
        const [articles, categories, tags, authors] = await Promise.all([
            prisma_1.prisma.article.findMany({
                where: { status: 'PUBLISHED' },
                select: { slug: true, updatedAt: true },
                orderBy: { publishedAt: 'desc' },
            }),
            prisma_1.prisma.category.findMany({
                select: { slug: true, updatedAt: true },
            }),
            prisma_1.prisma.tag.findMany({
                select: { slug: true, createdAt: true },
            }),
            prisma_1.prisma.user.findMany({
                where: { role: { in: ['AUTHOR', 'EDITOR', 'ADMIN'] } },
                select: { slug: true, updatedAt: true },
            }),
        ]);
        const entries = [
            // Home page
            { url: SITE_URL, lastModified: new Date().toISOString(), changeFrequency: 'hourly', priority: 1.0 },
            // Articles
            ...articles.map((a) => ({
                url: `${SITE_URL}/news/${a.slug}`,
                lastModified: a.updatedAt.toISOString(),
                changeFrequency: 'daily',
                priority: 0.8,
            })),
            // Categories
            ...categories.map((c) => ({
                url: `${SITE_URL}/category/${c.slug}`,
                lastModified: c.updatedAt.toISOString(),
                changeFrequency: 'daily',
                priority: 0.7,
            })),
            // Tags
            ...tags.map((t) => ({
                url: `${SITE_URL}/tag/${t.slug}`,
                lastModified: t.createdAt.toISOString(),
                changeFrequency: 'weekly',
                priority: 0.5,
            })),
            // Authors
            ...authors.map((a) => ({
                url: `${SITE_URL}/author/${a.slug}`,
                lastModified: a.updatedAt.toISOString(),
                changeFrequency: 'weekly',
                priority: 0.6,
            })),
        ];
        res.json(entries);
    }
    catch (err) {
        console.error('[sitemap] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to generate sitemap' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=sitemap.js.map
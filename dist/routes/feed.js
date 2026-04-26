"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../lib/prisma");
const feed_1 = require("../lib/feed");
const router = (0, express_1.Router)();
async function getLatestArticles() {
    const articles = await prisma_1.prisma.article.findMany({
        where: { status: 'PUBLISHED' },
        include: {
            author: { select: { id: true, name: true, slug: true } },
            category: { select: { id: true, name: true, slug: true } },
            tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
        },
        orderBy: { publishedAt: 'desc' },
        take: 50,
    });
    return articles.map((a) => ({
        ...a,
        tags: a.tags.map((at) => at.tag),
    }));
}
// GET /api/feed/rss — RSS 2.0 XML feed
router.get('/rss', async (_req, res) => {
    try {
        const articles = await getLatestArticles();
        const xml = (0, feed_1.generateRssFeed)(articles);
        res.set('Content-Type', 'application/rss+xml; charset=utf-8');
        res.send(xml);
    }
    catch (err) {
        console.error('[feed] GET /rss error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to generate RSS feed' },
        });
    }
});
// GET /api/feed/json — JSON Feed 1.1
router.get('/json', async (_req, res) => {
    try {
        const articles = await getLatestArticles();
        const json = (0, feed_1.generateJsonFeed)(articles);
        res.set('Content-Type', 'application/feed+json; charset=utf-8');
        res.send(json);
    }
    catch (err) {
        console.error('[feed] GET /json error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to generate JSON feed' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=feed.js.map
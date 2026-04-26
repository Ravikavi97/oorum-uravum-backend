"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const slug_1 = require("../lib/slug");
const router = (0, express_1.Router)();
// ─── Zod Schema ──────────────────────────────────────────────────────────────
const ingestArticleSchema = zod_1.z.object({
    title: zod_1.z.string().min(1, 'Title is required'),
    content: zod_1.z.string().min(1, 'Content is required'),
    excerpt: zod_1.z.string().optional(),
    sourceUrl: zod_1.z.string().url('Valid source URL is required'),
    categoryId: zod_1.z.string().min(1, 'Category ID is required'),
    authorId: zod_1.z.string().min(1, 'Author ID is required'),
    tagIds: zod_1.z.array(zod_1.z.string()).optional(),
    featuredImage: zod_1.z.string().optional(),
    isBreaking: zod_1.z.boolean().optional(),
    status: zod_1.z.enum(['DRAFT', 'PUBLISHED']).optional(),
});
// ─── POST / — Ingest article (Admin only) ────────────────────────────────────
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = ingestArticleSchema.safeParse(req.body);
    if (!parsed.success) {
        // Log validation failure
        const sourceUrl = req.body?.sourceUrl || 'unknown';
        await logIngestion(sourceUrl, 'failure', `Validation error: ${JSON.stringify(parsed.error.flatten().fieldErrors)}`);
        res.status(400).json({
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid request body',
                details: parsed.error.flatten().fieldErrors,
            },
        });
        return;
    }
    const { title, content, excerpt, sourceUrl, categoryId, authorId, tagIds, featuredImage, isBreaking, status } = parsed.data;
    try {
        // Check for duplicates by sourceUrl
        const dupByUrl = await prisma_1.prisma.article.findUnique({ where: { sourceUrl } });
        if (dupByUrl) {
            await logIngestion(sourceUrl, 'failure', 'Duplicate: article with this sourceUrl already exists');
            res.status(409).json({
                error: { code: 'DUPLICATE_SOURCE_URL', message: 'An article with this source URL already exists' },
            });
            return;
        }
        // Check for duplicates by title
        const dupByTitle = await prisma_1.prisma.article.findFirst({ where: { title } });
        if (dupByTitle) {
            await logIngestion(sourceUrl, 'failure', `Duplicate: article with title "${title}" already exists`);
            res.status(409).json({
                error: { code: 'DUPLICATE_TITLE', message: 'An article with this title already exists' },
            });
            return;
        }
        // Verify category exists
        const category = await prisma_1.prisma.category.findUnique({ where: { id: categoryId } });
        if (!category) {
            await logIngestion(sourceUrl, 'failure', `Category not found: ${categoryId}`);
            res.status(400).json({
                error: { code: 'INVALID_CATEGORY', message: 'Category not found' },
            });
            return;
        }
        // Verify author exists
        const author = await prisma_1.prisma.user.findUnique({ where: { id: authorId } });
        if (!author) {
            await logIngestion(sourceUrl, 'failure', `Author not found: ${authorId}`);
            res.status(400).json({
                error: { code: 'INVALID_AUTHOR', message: 'Author not found' },
            });
            return;
        }
        const slug = await (0, slug_1.generateUniqueSlug)(title, 'article');
        const isPublished = status === 'PUBLISHED';
        const article = await prisma_1.prisma.article.create({
            data: {
                title,
                slug,
                content,
                excerpt: excerpt ?? null,
                sourceUrl,
                status: status ?? 'DRAFT',
                isBreaking: isBreaking ?? false,
                featuredImage: featuredImage ?? null,
                publishedAt: isPublished ? new Date() : null,
                authorId,
                categoryId,
                tags: tagIds?.length
                    ? { create: tagIds.map((tagId) => ({ tagId })) }
                    : undefined,
            },
            include: {
                author: { select: { id: true, name: true, slug: true } },
                category: { select: { id: true, name: true, slug: true } },
                tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
            },
        });
        await logIngestion(sourceUrl, 'success', `Article created: ${article.id}`);
        res.status(201).json(article);
    }
    catch (err) {
        console.error('[ingest] POST / error:', err);
        await logIngestion(parsed.data.sourceUrl, 'failure', `Internal error: ${err.message}`);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to ingest article' },
        });
    }
});
// ─── Ingestion logging helper ────────────────────────────────────────────────
async function logIngestion(sourceUrl, status, message) {
    try {
        await prisma_1.prisma.ingestionLog.create({
            data: { sourceUrl, status, message },
        });
    }
    catch (err) {
        console.error('[ingest] Failed to write ingestion log:', err);
    }
}
exports.default = router;
//# sourceMappingURL=ingest.js.map
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const sharp_1 = __importDefault(require("sharp"));
const path_1 = __importDefault(require("path"));
const promises_1 = __importDefault(require("fs/promises"));
const crypto_1 = __importDefault(require("crypto"));
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const router = (0, express_1.Router)();
// ─── Configuration ───────────────────────────────────────────────────────────
const UPLOAD_PATH = process.env.MEDIA_UPLOAD_PATH || './uploads';
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const VARIANTS = [
    { name: 'thumbnail', width: 150 },
    { name: 'medium', width: 600 },
    { name: 'large', width: 1200 },
];
// ─── Multer setup ────────────────────────────────────────────────────────────
const upload = (0, multer_1.default)({
    storage: multer_1.default.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE },
    fileFilter: (_req, file, cb) => {
        if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
            cb(null, true);
        }
        else {
            cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: JPEG, PNG, WebP, AVIF`));
        }
    },
});
// ─── Helpers ─────────────────────────────────────────────────────────────────
async function ensureDir(dir) {
    await promises_1.default.mkdir(dir, { recursive: true });
}
function getExtension(mimeType) {
    const map = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
        'image/avif': 'avif',
    };
    return map[mimeType] || 'bin';
}
// ─── GET / — List all media (authenticated) ─────────────────────────────────
router.get('/', auth_1.requireAuth, async (_req, res) => {
    try {
        const media = await prisma_1.prisma.media.findMany({
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                filename: true,
                originalUrl: true,
                thumbnailUrl: true,
                mediumUrl: true,
                largeUrl: true,
                mimeType: true,
                size: true,
                createdAt: true,
            },
        });
        res.json(media);
    }
    catch (err) {
        console.error('[media] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to list media' },
        });
    }
});
// ─── POST /upload — Media upload (Author+ role) ─────────────────────────────
router.post('/upload', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR', 'AUTHOR'), (req, res, next) => {
    upload.single('file')(req, res, (err) => {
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
    try {
        const file = req.file;
        if (!file) {
            res.status(400).json({
                error: { code: 'NO_FILE', message: 'No file provided' },
            });
            return;
        }
        const uniqueId = crypto_1.default.randomUUID();
        const ext = getExtension(file.mimetype);
        const baseFilename = `${uniqueId}.${ext}`;
        // Ensure upload directories exist
        await ensureDir(path_1.default.join(UPLOAD_PATH, 'original'));
        // Save original
        const originalPath = path_1.default.join(UPLOAD_PATH, 'original', baseFilename);
        await promises_1.default.writeFile(originalPath, file.buffer);
        const originalUrl = `/uploads/original/${baseFilename}`;
        // Generate resized variants
        const urls = {};
        for (const variant of VARIANTS) {
            const variantDir = path_1.default.join(UPLOAD_PATH, variant.name);
            await ensureDir(variantDir);
            const variantFilename = `${uniqueId}-${variant.name}.${ext}`;
            const variantPath = path_1.default.join(variantDir, variantFilename);
            await (0, sharp_1.default)(file.buffer)
                .resize(variant.width, undefined, { withoutEnlargement: true })
                .toFile(variantPath);
            urls[variant.name] = `/uploads/${variant.name}/${variantFilename}`;
        }
        // Create Media record in DB
        const articleId = req.body?.articleId || null;
        const media = await prisma_1.prisma.media.create({
            data: {
                filename: file.originalname,
                originalUrl,
                thumbnailUrl: urls.thumbnail,
                mediumUrl: urls.medium,
                largeUrl: urls.large,
                mimeType: file.mimetype,
                size: file.size,
                articleId,
            },
        });
        res.status(201).json(media);
    }
    catch (err) {
        console.error('[media] POST /upload error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to process upload' },
        });
    }
});
// ─── GET /:id/image — Serve image bytes from DB ─────────────────────────────
router.get('/:id/image', async (req, res) => {
    try {
        const id = req.params.id;
        const media = await prisma_1.prisma.media.findUnique({
            where: { id },
            select: { imageData: true, mimeType: true, filename: true },
        });
        if (!media || !media.imageData) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Image not found' },
            });
            return;
        }
        res.set('Content-Type', media.mimeType);
        res.set('Cache-Control', 'public, max-age=86400');
        res.set('Cross-Origin-Resource-Policy', 'cross-origin');
        res.send(Buffer.from(media.imageData));
    }
    catch (err) {
        console.error('[media] GET /:id/image error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to serve image' },
        });
    }
});
// ─── DELETE /:id — Delete media (Admin/Editor) ──────────────────────────────
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN', 'EDITOR'), async (req, res) => {
    try {
        const id = req.params.id;
        const media = await prisma_1.prisma.media.findUnique({ where: { id } });
        if (!media) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'Media not found' },
            });
            return;
        }
        // Delete files from disk
        const filesToDelete = [];
        if (media.originalUrl)
            filesToDelete.push(path_1.default.join(UPLOAD_PATH, media.originalUrl.replace('/uploads/', '')));
        if (media.thumbnailUrl)
            filesToDelete.push(path_1.default.join(UPLOAD_PATH, media.thumbnailUrl.replace('/uploads/', '')));
        if (media.mediumUrl)
            filesToDelete.push(path_1.default.join(UPLOAD_PATH, media.mediumUrl.replace('/uploads/', '')));
        if (media.largeUrl)
            filesToDelete.push(path_1.default.join(UPLOAD_PATH, media.largeUrl.replace('/uploads/', '')));
        for (const filePath of filesToDelete) {
            await promises_1.default.unlink(filePath).catch(() => { });
        }
        await prisma_1.prisma.media.delete({ where: { id } });
        res.json({ message: 'Media deleted successfully' });
    }
    catch (err) {
        console.error('[media] DELETE /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to delete media' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=media.js.map
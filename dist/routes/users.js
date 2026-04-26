"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const bcrypt_1 = __importDefault(require("bcrypt"));
const prisma_1 = require("../lib/prisma");
const client_1 = require("@prisma/client");
const auth_1 = require("../lib/auth");
const slug_1 = require("../lib/slug");
const router = (0, express_1.Router)();
// ─── Zod Schemas ─────────────────────────────────────────────────────────────
const createUserSchema = zod_1.z.object({
    email: zod_1.z.string().email('Valid email is required'),
    password: zod_1.z.string().min(8, 'Password must be at least 8 characters'),
    name: zod_1.z.string().min(1, 'Name is required'),
    role: zod_1.z.enum(['ADMIN', 'EDITOR', 'AUTHOR']).optional(),
    bio: zod_1.z.string().optional(),
    profileImage: zod_1.z.string().optional(),
    socialLinks: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
});
const updateUserSchema = zod_1.z.object({
    email: zod_1.z.string().email().optional(),
    password: zod_1.z.string().min(8).optional(),
    name: zod_1.z.string().min(1).optional(),
    role: zod_1.z.enum(['ADMIN', 'EDITOR', 'AUTHOR']).optional(),
    bio: zod_1.z.string().nullable().optional(),
    profileImage: zod_1.z.string().nullable().optional(),
    socialLinks: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).nullable().optional(),
});
const BCRYPT_COST = 10;
// ─── POST / — Create user (Admin only) ──────────────────────────────────────
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = createUserSchema.safeParse(req.body);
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
        const { email, password, name, role, bio, profileImage, socialLinks } = parsed.data;
        // Check for duplicate email
        const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (existing) {
            res.status(409).json({
                error: { code: 'DUPLICATE_EMAIL', message: 'A user with this email already exists' },
            });
            return;
        }
        const passwordHash = await bcrypt_1.default.hash(password, BCRYPT_COST);
        const slug = await (0, slug_1.generateUniqueSlug)(name, 'user');
        const user = await prisma_1.prisma.user.create({
            data: {
                email,
                passwordHash,
                name,
                slug,
                role: role ?? 'AUTHOR',
                bio: bio ?? null,
                profileImage: profileImage ?? null,
                socialLinks: socialLinks ?? client_1.Prisma.JsonNull,
            },
            select: {
                id: true, email: true, name: true, slug: true, role: true,
                bio: true, profileImage: true, socialLinks: true, createdAt: true, updatedAt: true,
            },
        });
        res.status(201).json(user);
    }
    catch (err) {
        console.error('[users] POST / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to create user' },
        });
    }
});
// ─── GET / — List users (Admin only), paginated ─────────────────────────────
router.get('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize) || 10));
        const skip = (page - 1) * pageSize;
        const [data, total] = await Promise.all([
            prisma_1.prisma.user.findMany({
                select: {
                    id: true, email: true, name: true, slug: true, role: true,
                    bio: true, profileImage: true, socialLinks: true, createdAt: true, updatedAt: true,
                },
                orderBy: { createdAt: 'desc' },
                skip,
                take: pageSize,
            }),
            prisma_1.prisma.user.count(),
        ]);
        const totalPages = Math.ceil(total / pageSize);
        res.json({ data, total, page, pageSize, totalPages });
    }
    catch (err) {
        console.error('[users] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch users' },
        });
    }
});
// ─── PUT /:id — Update user (Admin only) ────────────────────────────────────
router.put('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = updateUserSchema.safeParse(req.body);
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
        const existing = await prisma_1.prisma.user.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'User not found' },
            });
            return;
        }
        const { email, password, name, role, bio, profileImage, socialLinks } = parsed.data;
        // Check email uniqueness if changing
        if (email && email !== existing.email) {
            const dup = await prisma_1.prisma.user.findUnique({ where: { email } });
            if (dup) {
                res.status(409).json({
                    error: { code: 'DUPLICATE_EMAIL', message: 'A user with this email already exists' },
                });
                return;
            }
        }
        let newSlug;
        if (name && name !== existing.name) {
            newSlug = await (0, slug_1.generateUniqueSlug)(name, 'user');
        }
        let passwordHash;
        if (password) {
            passwordHash = await bcrypt_1.default.hash(password, BCRYPT_COST);
        }
        const user = await prisma_1.prisma.user.update({
            where: { id },
            data: {
                ...(email !== undefined && { email }),
                ...(passwordHash && { passwordHash }),
                ...(name !== undefined && { name }),
                ...(newSlug && { slug: newSlug }),
                ...(role !== undefined && { role }),
                ...(bio !== undefined && { bio }),
                ...(profileImage !== undefined && { profileImage }),
                ...(socialLinks !== undefined && { socialLinks: socialLinks === null ? client_1.Prisma.JsonNull : socialLinks }),
            },
            select: {
                id: true, email: true, name: true, slug: true, role: true,
                bio: true, profileImage: true, socialLinks: true, createdAt: true, updatedAt: true,
            },
        });
        res.json(user);
    }
    catch (err) {
        console.error('[users] PUT /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to update user' },
        });
    }
});
// ─── DELETE /:id — Delete user (Admin only) ──────────────────────────────────
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await prisma_1.prisma.user.findUnique({
            where: { id },
            include: { _count: { select: { articles: true } } },
        });
        if (!existing) {
            res.status(404).json({
                error: { code: 'NOT_FOUND', message: 'User not found' },
            });
            return;
        }
        // Prevent deleting users with articles (referential integrity)
        if (existing._count.articles > 0) {
            res.status(409).json({
                error: {
                    code: 'HAS_ARTICLES',
                    message: `Cannot delete user with ${existing._count.articles} associated article(s). Reassign or delete them first.`,
                },
            });
            return;
        }
        await prisma_1.prisma.user.delete({ where: { id } });
        res.json({ message: 'User deleted successfully' });
    }
    catch (err) {
        console.error('[users] DELETE /:id error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to delete user' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=users.js.map
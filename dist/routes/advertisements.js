"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const router = (0, express_1.Router)();
const createSchema = zod_1.z.object({
    title: zod_1.z.string().min(1),
    description: zod_1.z.string().optional(),
    imageUrl: zod_1.z.string().optional(),
    linkUrl: zod_1.z.string().optional(),
    position: zod_1.z.enum(['sidebar', 'banner']).optional(),
    active: zod_1.z.boolean().optional(),
    order: zod_1.z.number().optional(),
});
// GET / — List ads (public: only active; admin: all)
router.get('/', async (req, res) => {
    try {
        const isAdmin = req.headers.authorization?.startsWith('Bearer ');
        const where = isAdmin ? {} : { active: true };
        const ads = await prisma_1.prisma.advertisement.findMany({
            where,
            orderBy: { order: 'asc' },
        });
        res.json(ads);
    }
    catch (err) {
        console.error('[ads] GET / error:', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch ads' } });
    }
});
// GET /:id — Get single ad
router.get('/:id', async (req, res) => {
    try {
        const ad = await prisma_1.prisma.advertisement.findUnique({ where: { id: req.params.id } });
        if (!ad) {
            res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Ad not found' } });
            return;
        }
        res.json(ad);
    }
    catch (err) {
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch ad' } });
    }
});
// POST / — Create ad (Admin only)
router.post('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid data', details: parsed.error.flatten().fieldErrors } });
        return;
    }
    try {
        const ad = await prisma_1.prisma.advertisement.create({ data: parsed.data });
        res.status(201).json(ad);
    }
    catch (err) {
        console.error('[ads] POST / error:', err);
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to create ad' } });
    }
});
// PUT /:id — Update ad (Admin only)
router.put('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = createSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid data' } });
        return;
    }
    try {
        const ad = await prisma_1.prisma.advertisement.update({ where: { id: req.params.id }, data: parsed.data });
        res.json(ad);
    }
    catch (err) {
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to update ad' } });
    }
});
// DELETE /:id — Delete ad (Admin only)
router.delete('/:id', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    try {
        await prisma_1.prisma.advertisement.delete({ where: { id: req.params.id } });
        res.json({ message: 'Ad deleted' });
    }
    catch (err) {
        res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Failed to delete ad' } });
    }
});
exports.default = router;
//# sourceMappingURL=advertisements.js.map
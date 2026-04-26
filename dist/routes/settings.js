"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../lib/prisma");
const auth_1 = require("../lib/auth");
const cache_1 = require("../lib/cache");
const revalidate_1 = require("../lib/revalidate");
const router = (0, express_1.Router)();
const SETTINGS_CACHE_KEY = 'settings:all';
const PUBLIC_SETTINGS_CACHE_KEY = 'settings:public';
// Keys that are safe to expose publicly (no analytics IDs, secrets, etc.)
const PUBLIC_SETTING_KEYS = [
    'siteTitle',
    'siteDescription',
    'siteTagline',
    'socialLinks',
    'homeLayout',
    'heroConfig',
    'headerLogo',
    'footerLogo',
    'themeColors',
];
// ─── Zod Schema ──────────────────────────────────────────────────────────────
const updateSettingsSchema = zod_1.z.object({
    siteTitle: zod_1.z.string().min(1).optional(),
    siteDescription: zod_1.z.string().optional(),
    siteTagline: zod_1.z.string().optional(),
    socialLinks: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
    analyticsId: zod_1.z.string().optional(),
    // Generic key/value for custom settings like homeLayout
    key: zod_1.z.string().optional(),
    value: zod_1.z.string().optional(),
});
// ─── GET /public — Get non-sensitive settings (no auth) ──────────────────────
router.get('/public', async (_req, res) => {
    try {
        const cached = await (0, cache_1.getCached)(PUBLIC_SETTINGS_CACHE_KEY);
        if (cached) {
            res.json(cached);
            return;
        }
        const rows = await prisma_1.prisma.siteSetting.findMany({
            where: { key: { in: PUBLIC_SETTING_KEYS } },
        });
        const settings = {};
        for (const row of rows) {
            settings[row.key] = row.value;
        }
        await (0, cache_1.setCached)(PUBLIC_SETTINGS_CACHE_KEY, settings, cache_1.SETTINGS_TTL);
        res.json(settings);
    }
    catch (err) {
        console.error('[settings] GET /public error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch public settings' },
        });
    }
});
// ─── GET / — Get all settings (Admin only) ───────────────────────────────────
router.get('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (_req, res) => {
    try {
        const rows = await prisma_1.prisma.siteSetting.findMany();
        const result = rows.map((row) => ({ key: row.key, value: row.value }));
        res.json(result);
    }
    catch (err) {
        console.error('[settings] GET / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch settings' },
        });
    }
});
// ─── PUT / — Update settings (Admin only) ────────────────────────────────────
router.put('/', auth_1.requireAuth, (0, auth_1.requireRole)('ADMIN'), async (req, res) => {
    const parsed = updateSettingsSchema.safeParse(req.body);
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
        const entries = [];
        if (parsed.data.siteTitle !== undefined) {
            entries.push({ key: 'siteTitle', value: parsed.data.siteTitle });
        }
        if (parsed.data.siteDescription !== undefined) {
            entries.push({ key: 'siteDescription', value: parsed.data.siteDescription });
        }
        if (parsed.data.siteTagline !== undefined) {
            entries.push({ key: 'siteTagline', value: parsed.data.siteTagline });
        }
        if (parsed.data.socialLinks !== undefined) {
            entries.push({ key: 'socialLinks', value: JSON.stringify(parsed.data.socialLinks) });
        }
        if (parsed.data.analyticsId !== undefined) {
            entries.push({ key: 'analyticsId', value: parsed.data.analyticsId });
        }
        // Handle generic key/value pairs (e.g., homeLayout)
        if (parsed.data.key && parsed.data.value !== undefined) {
            entries.push({ key: parsed.data.key, value: parsed.data.value });
        }
        // Upsert each setting
        for (const { key, value } of entries) {
            await prisma_1.prisma.siteSetting.upsert({
                where: { key },
                update: { value },
                create: { key, value },
            });
        }
        // Invalidate settings cache
        await (0, cache_1.invalidateByPattern)('settings:*');
        (0, revalidate_1.revalidateFrontend)();
        // Return updated settings
        const rows = await prisma_1.prisma.siteSetting.findMany();
        const result = rows.map((row) => ({ key: row.key, value: row.value }));
        res.json(result);
    }
    catch (err) {
        console.error('[settings] PUT / error:', err);
        res.status(500).json({
            error: { code: 'INTERNAL_ERROR', message: 'Failed to update settings' },
        });
    }
});
exports.default = router;
//# sourceMappingURL=settings.js.map
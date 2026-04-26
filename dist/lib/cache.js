"use strict";
// In-memory cache — no Redis dependency needed.
// Same API as the previous Redis-based implementation.
Object.defineProperty(exports, "__esModule", { value: true });
exports.SETTINGS_TTL = exports.SEARCH_TTL = exports.AUTHOR_TTL = exports.BREAKING_TTL = exports.TAG_TTL = exports.CATEGORY_TTL = exports.ARTICLE_TTL = void 0;
exports.getCached = getCached;
exports.setCached = setCached;
exports.addTagsToKey = addTagsToKey;
exports.invalidateByPattern = invalidateByPattern;
exports.invalidateByTags = invalidateByTags;
exports.getClient = getClient;
exports.disconnectCache = disconnectCache;
// TTL constants (in seconds)
exports.ARTICLE_TTL = 300;
exports.CATEGORY_TTL = 600;
exports.TAG_TTL = 600;
exports.BREAKING_TTL = 60;
exports.AUTHOR_TTL = 600;
exports.SEARCH_TTL = 120;
exports.SETTINGS_TTL = 3600;
const store = new Map();
const tagSets = new Map(); // tag → set of cache keys
function isExpired(entry) {
    return Date.now() > entry.expiresAt;
}
// Lazy cleanup: evict expired entries periodically
let cleanupTimer = null;
function ensureCleanup() {
    if (cleanupTimer)
        return;
    cleanupTimer = setInterval(() => {
        for (const [key, entry] of store) {
            if (isExpired(entry))
                store.delete(key);
        }
    }, 60000); // every 60s
    if (cleanupTimer.unref)
        cleanupTimer.unref(); // don't keep process alive
}
// ─── Public API (same signatures as before) ──────────────────────────────────
async function getCached(key) {
    const entry = store.get(key);
    if (!entry)
        return null;
    if (isExpired(entry)) {
        store.delete(key);
        return null;
    }
    return JSON.parse(entry.value);
}
async function setCached(key, value, ttl = exports.ARTICLE_TTL) {
    ensureCleanup();
    store.set(key, {
        value: JSON.stringify(value),
        expiresAt: Date.now() + ttl * 1000,
    });
}
async function addTagsToKey(key, tags) {
    for (const tag of tags) {
        let set = tagSets.get(tag);
        if (!set) {
            set = new Set();
            tagSets.set(tag, set);
        }
        set.add(key);
    }
}
async function invalidateByPattern(pattern) {
    // Convert glob pattern to regex (simple: * → .*)
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    for (const key of store.keys()) {
        if (regex.test(key))
            store.delete(key);
    }
}
async function invalidateByTags(tags) {
    for (const tag of tags) {
        const keys = tagSets.get(tag);
        if (keys) {
            for (const key of keys)
                store.delete(key);
            tagSets.delete(tag);
        }
    }
}
function getClient() {
    return null;
}
async function disconnectCache() {
    store.clear();
    tagSets.clear();
    if (cleanupTimer) {
        clearInterval(cleanupTimer);
        cleanupTimer = null;
    }
}
//# sourceMappingURL=cache.js.map
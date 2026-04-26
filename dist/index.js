"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const helmet_1 = __importDefault(require("helmet"));
const path_1 = __importDefault(require("path"));
const dotenv_1 = __importDefault(require("dotenv"));
const auth_1 = __importDefault(require("./routes/auth"));
const articles_1 = __importDefault(require("./routes/articles"));
const categories_1 = __importDefault(require("./routes/categories"));
const tags_1 = __importDefault(require("./routes/tags"));
const search_1 = __importDefault(require("./routes/search"));
const authors_1 = __importDefault(require("./routes/authors"));
const sitemap_1 = __importDefault(require("./routes/sitemap"));
const feed_1 = __importDefault(require("./routes/feed"));
const users_1 = __importDefault(require("./routes/users"));
const comments_1 = __importDefault(require("./routes/comments"));
const media_1 = __importDefault(require("./routes/media"));
const ingest_1 = __importDefault(require("./routes/ingest"));
const settings_1 = __importDefault(require("./routes/settings"));
const obituaries_1 = __importDefault(require("./routes/obituaries"));
const visitors_1 = __importDefault(require("./routes/visitors"));
const advertisements_1 = __importDefault(require("./routes/advertisements"));
const rateLimiter_1 = require("./middleware/rateLimiter");
dotenv_1.default.config();
const app = (0, express_1.default)();
const PORT = process.env.PORT || 4000;
// Security middleware
app.use((0, helmet_1.default)());
// CORS configuration
const corsOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';
app.use((0, cors_1.default)({
    origin: corsOrigin.includes(',') ? corsOrigin.split(',').map(s => s.trim()) : corsOrigin,
    credentials: true,
}));
// Body parsing
app.use(express_1.default.json({ limit: '10mb' }));
app.use(express_1.default.urlencoded({ extended: true }));
// Rate limiting — public limiter on all /api/* routes
app.use('/api', rateLimiter_1.publicRateLimiter);
// Serve uploaded media files — allow cross-origin access for images
const uploadPath = process.env.MEDIA_UPLOAD_PATH || './uploads';
app.use('/uploads', (_req, res, next) => {
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
}, express_1.default.static(path_1.default.resolve(uploadPath)));
// Routes
app.use('/api/auth', auth_1.default);
app.use('/api/articles', articles_1.default);
app.use('/api/categories', categories_1.default);
app.use('/api/tags', tags_1.default);
app.use('/api/search', search_1.default);
app.use('/api/authors', authors_1.default);
app.use('/api/sitemap', sitemap_1.default);
app.use('/api/feed', feed_1.default);
app.use('/api/users', users_1.default);
app.use('/api/comments', comments_1.default);
app.use('/api/media', media_1.default);
app.use('/api/ingest', ingest_1.default);
app.use('/api/settings', settings_1.default);
app.use('/api/obituaries', obituaries_1.default);
app.use('/api/visitors', visitors_1.default);
app.use('/api/ads', advertisements_1.default);
// Health check
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
app.listen(PORT, () => {
    console.log(`Tamil News Backend running on port ${PORT}`);
});
exports.default = app;
//# sourceMappingURL=index.js.map
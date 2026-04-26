/**
 * Feed generator — produces RSS 2.0 and JSON Feed 1.1 from article data.
 */
export interface FeedArticle {
    id: string;
    title: string;
    slug: string;
    content: string;
    excerpt: string | null;
    publishedAt: Date | string | null;
    author: {
        id: string;
        name: string;
        slug: string;
    };
    category: {
        id: string;
        name: string;
        slug: string;
    };
    tags: Array<{
        id: string;
        name: string;
        slug: string;
    }>;
    featuredImage?: string | null;
}
export interface ArticleMetadata {
    title: string;
    link: string;
    description: string;
    author: string;
    pubDate: string;
    categories: string[];
}
/**
 * Generate RSS 2.0 XML from a list of articles.
 */
export declare function generateRssFeed(articles: FeedArticle[]): string;
/**
 * Parse RSS 2.0 XML and extract article metadata.
 * Simple regex-based parser for round-trip testing.
 */
export declare function parseRssFeed(xml: string): ArticleMetadata[];
/**
 * Generate JSON Feed 1.1 from a list of articles.
 */
export declare function generateJsonFeed(articles: FeedArticle[]): string;
//# sourceMappingURL=feed.d.ts.map
/**
 * Article Serializer / Deserializer
 *
 * Converts Prisma Article objects (with relations) to JSON-safe SerializedArticle
 * and back to ArticleInput-like objects for round-trip data integrity.
 */
export interface SerializedArticle {
    id: string;
    title: string;
    slug: string;
    content: string;
    excerpt: string | null;
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    publishedAt: string | null;
    isBreaking: boolean;
    featuredImage: string | null;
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
    createdAt: string;
    updatedAt: string;
}
/** Shape of a Prisma Article with included relations */
export interface ArticleWithRelations {
    id: string;
    title: string;
    slug: string;
    content: string;
    excerpt: string | null;
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    publishedAt: Date | null;
    isBreaking: boolean;
    featuredImage: string | null;
    createdAt: Date;
    updatedAt: Date;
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
        tag: {
            id: string;
            name: string;
            slug: string;
        };
    }>;
}
/** Shape returned by deserializeArticle — an ArticleInput-like object */
export interface DeserializedArticle {
    id: string;
    title: string;
    slug: string;
    content: string;
    excerpt: string | null;
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    publishedAt: Date | null;
    isBreaking: boolean;
    featuredImage: string | null;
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
    createdAt: Date;
    updatedAt: Date;
}
/**
 * Serialize a Prisma Article (with relations) to a JSON-safe SerializedArticle.
 * Converts Date objects to ISO strings and flattens the ArticleTag junction.
 */
export declare function serializeArticle(article: ArticleWithRelations): SerializedArticle;
/**
 * Deserialize a SerializedArticle JSON back to an ArticleInput-like object.
 * Converts ISO date strings back to Date objects.
 */
export declare function deserializeArticle(json: SerializedArticle): DeserializedArticle;
//# sourceMappingURL=serializer.d.ts.map
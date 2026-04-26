export declare const ARTICLE_TTL = 300;
export declare const CATEGORY_TTL = 600;
export declare const TAG_TTL = 600;
export declare const BREAKING_TTL = 60;
export declare const AUTHOR_TTL = 600;
export declare const SEARCH_TTL = 120;
export declare const SETTINGS_TTL = 3600;
export declare function getCached<T>(key: string): Promise<T | null>;
export declare function setCached<T>(key: string, value: T, ttl?: number): Promise<void>;
export declare function addTagsToKey(key: string, tags: string[]): Promise<void>;
export declare function invalidateByPattern(pattern: string): Promise<void>;
export declare function invalidateByTags(tags: string[]): Promise<void>;
export declare function getClient(): null;
export declare function disconnectCache(): Promise<void>;
//# sourceMappingURL=cache.d.ts.map
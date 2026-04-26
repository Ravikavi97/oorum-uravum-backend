/**
 * Transliterate Tamil text to Latin characters.
 * Handles vowels, consonants, consonant+vowel-sign combinations, and pulli (virama).
 */
export declare function transliterateTamil(text: string): string;
/**
 * Convert any text to a URL-safe slug.
 * Lowercases, replaces non-alphanumeric chars with hyphens, collapses multiple hyphens,
 * and trims leading/trailing hyphens.
 */
export declare function generateSlug(text: string): string;
/**
 * Generate a URL-safe slug from a Tamil (or mixed) title.
 * First transliterates Tamil characters to Latin, then generates a slug.
 * Falls back to percent-encoded Unicode if transliteration produces an empty result.
 */
export declare function generateTamilSlug(title: string): string;
type SlugModel = 'article' | 'category' | 'tag' | 'user';
/**
 * Generate a unique slug by checking the database for existing slugs.
 * Appends -1, -2, etc. if the base slug already exists.
 */
export declare function generateUniqueSlug(title: string, model: SlugModel): Promise<string>;
/**
 * Validate that a slug contains only URL-safe characters:
 * lowercase letters, digits, hyphens, and percent-encoded sequences.
 */
export declare function isValidSlug(slug: string): boolean;
export {};
//# sourceMappingURL=slug.d.ts.map
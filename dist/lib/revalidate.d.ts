/**
 * Notify the frontend to revalidate cached pages after CMS mutations.
 * Fire-and-forget — failures are logged but don't block the response.
 */
export declare function revalidateFrontend(path?: string): Promise<void>;
//# sourceMappingURL=revalidate.d.ts.map
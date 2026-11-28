/**
 * Authenticated dashboard client.
 *
 * The implementation is split by concern under `lib/admin/` (transport,
 * session, content, messages, media, analytics, settings). This barrel keeps
 * the existing `@/lib/admin` import path stable.
 */
export * from "./admin/index";

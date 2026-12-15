import ENV_VARS from "../config/env.config.js";

/**
 * Normalizes a single origin or wildcard pattern (e.g. stripping trailing
 * slashes or paths so Better Auth and CORS exact-origin checks succeed).
 */
export function normalizeOrigin(value: string): string | null {
    const trimmed = value.trim().replace(/\/+$/, "");
    if (!trimmed) return null;

    if (trimmed.includes("*") || trimmed.includes("?")) {
        return trimmed;
    }

    try {
        return new URL(trimmed).origin;
    } catch {
        return trimmed;
    }
}

function parseOriginList(raw?: string): string[] {
    if (!raw) return [];
    return raw
        .split(",")
        .map(normalizeOrigin)
        .filter((origin): origin is string => Boolean(origin));
}

/**
 * Origins allowed by Express CORS (frontend origins from CLIENT_URL / TRUSTED_ORIGINS).
 */
export function getCorsOrigins(): string[] {
    const origins = new Set<string>([
        ...parseOriginList(ENV_VARS.CLIENT_URL),
        ...parseOriginList(ENV_VARS.TRUSTED_ORIGINS),
    ]);
    return Array.from(origins);
}

/**
 * Origins trusted by Better Auth for Origin checks and OAuth callbackURL validation.
 */
export function getAuthTrustedOrigins(): string[] {
    const origins = new Set<string>(getCorsOrigins());

    const authOrigin = ENV_VARS.BETTER_AUTH_URL
        ? normalizeOrigin(ENV_VARS.BETTER_AUTH_URL)
        : null;
    if (authOrigin) {
        origins.add(authOrigin);
    }

    if (ENV_VARS.NODE_ENV !== "production") {
        origins.add("http://localhost:3000");
    }

    return Array.from(origins);
}
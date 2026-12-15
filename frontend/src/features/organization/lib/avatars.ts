import { Avatar, Style } from "@dicebear/core";
import stackDefinition from "@dicebear/styles/stack.json";

export const ORG_AVATAR_SEEDS = [
  "Delia",
  "Ingrid",
  "Carla",
  "Edda",
  "Boris",
  "Elba",
  "Anton",
  "Roman",
] as const;

export type OrgAvatarSeed = (typeof ORG_AVATAR_SEEDS)[number];

const DICEBEAR_STACK_PREFIX = "dicebear:stack:";

const stackStyle = new Style(stackDefinition);
const svgCache = new Map<OrgAvatarSeed, string>();
const dataUriCache = new Map<OrgAvatarSeed, string>();

export function toOrgLogoValue(seed: OrgAvatarSeed): string {
  return `${DICEBEAR_STACK_PREFIX}${seed}`;
}

export function parseOrgAvatarSeed(logo?: string | null): OrgAvatarSeed | null {
  if (!logo?.startsWith(DICEBEAR_STACK_PREFIX)) {
    return null;
  }

  const candidate = logo.slice(DICEBEAR_STACK_PREFIX.length);
  return (ORG_AVATAR_SEEDS as readonly string[]).includes(candidate)
    ? (candidate as OrgAvatarSeed)
    : null;
}

export function getDicebearStackSvg(seed: OrgAvatarSeed): string {
  const cached = svgCache.get(seed);
  if (cached) {
    return cached;
  }

  const svg = new Avatar(stackStyle, { seed }).toString();
  svgCache.set(seed, svg);
  return svg;
}

export function getDicebearStackDataUri(seed: OrgAvatarSeed): string {
  const cached = dataUriCache.get(seed);
  if (cached) {
    return cached;
  }

  const uri = `data:image/svg+xml;utf8,${encodeURIComponent(getDicebearStackSvg(seed))}`;
  dataUriCache.set(seed, uri);
  return uri;
}

export function getOrgAvatarSrc(logo?: string | null): string | undefined {
  if (!logo) {
    return undefined;
  }

  const seed = parseOrgAvatarSeed(logo);
  if (seed) {
    return getDicebearStackDataUri(seed);
  }

  return logo;
}

export function getOrgInitials(name?: string | null): string {
  const trimmed = name?.trim();
  if (!trimmed) {
    return "O";
  }

  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length > 0) {
    return parts
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }

  return trimmed[0]?.toUpperCase() ?? "O";
}

import {
  ImageKitAbortError,
  ImageKitInvalidRequestError,
  ImageKitServerError,
  ImageKitUploadNetworkError,
  upload,
} from "@imagekit/next";

export function getUserInitials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length > 0) {
    return parts
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase();
  }
  return (email.trim()[0] ?? "U").toUpperCase();
}

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

interface UploadAuthParams {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
}

export function validateAvatarFile(file: File): void {
  if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
    throw new Error("Please select a PNG, JPG, or WebP image.");
  }

  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error("Image must be 5MB or smaller.");
  }
}

async function fetchUploadAuthParams(
  signal?: AbortSignal,
): Promise<UploadAuthParams> {
  const response = await fetch("/api/upload-auth", { signal });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      payload?.error ?? "Unable to authorize profile photo upload.",
    );
  }

  return (await response.json()) as UploadAuthParams;
}

export async function uploadProfileAvatar({
  file,
  userId,
  onProgress,
  abortSignal,
}: {
  file: File;
  userId: string;
  onProgress?: (percent: number) => void;
  abortSignal?: AbortSignal;
}): Promise<string> {
  validateAvatarFile(file);

  const authParams = await fetchUploadAuthParams(abortSignal);

  try {
    const result = await upload({
      file,
      fileName: `avatar-${userId}-${file.name}`,
      folder: "/avatars",
      useUniqueFileName: true,
      token: authParams.token,
      expire: authParams.expire,
      signature: authParams.signature,
      publicKey: authParams.publicKey,
      abortSignal,
      onProgress: (event) => {
        if (event.total > 0) {
          onProgress?.(Math.round((event.loaded / event.total) * 100));
        }
      },
    });

    if (!result.url) {
      throw new Error("ImageKit did not return an image URL.");
    }

    return result.url;
  } catch (error) {
    if (error instanceof ImageKitAbortError) {
      throw new Error("Upload was cancelled.");
    }
    if (error instanceof ImageKitInvalidRequestError) {
      throw new Error(error.message || "Invalid image upload request.");
    }
    if (error instanceof ImageKitUploadNetworkError) {
      throw new Error("Network error while uploading image.");
    }
    if (error instanceof ImageKitServerError) {
      throw new Error("ImageKit server error while uploading image.");
    }
    throw error;
  }
}

export function parseUserAgentSummary(userAgent?: string | null): {
  title: string;
  deviceType: "mobile" | "desktop" | "unknown";
} {
  if (!userAgent) {
    return { title: "Unknown browser", deviceType: "unknown" };
  }

  const isMobile = /Mobile|Android|iPhone|iPad|iPod/i.test(userAgent);

  let browser = "Browser";
  if (/Edg\//i.test(userAgent)) {
    browser = "Microsoft Edge";
  } else if (/OPR\/|Opera/i.test(userAgent)) {
    browser = "Opera";
  } else if (/Chrome\//i.test(userAgent) && !/Chromium/i.test(userAgent)) {
    browser = "Chrome";
  } else if (/Firefox\//i.test(userAgent)) {
    browser = "Firefox";
  } else if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) {
    browser = "Safari";
  }

  let os = "";
  if (/Windows/i.test(userAgent)) {
    os = "Windows";
  } else if (/iPhone|iPad|iPod/i.test(userAgent)) {
    os = "iOS";
  } else if (/Android/i.test(userAgent)) {
    os = "Android";
  } else if (/Mac OS X|Macintosh/i.test(userAgent)) {
    os = "macOS";
  } else if (/Linux/i.test(userAgent)) {
    os = "Linux";
  }

  return {
    title: os ? `${browser} on ${os}` : browser,
    deviceType: isMobile ? "mobile" : "desktop",
  };
}

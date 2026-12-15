export const PROFILE_LINK_URL_LIMIT = 2048;
export const PROFILE_LINK_TEXT_LIMIT = 80;

export function getProfileLinkUrl(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const url = input.trim();
  if (url.length > PROFILE_LINK_URL_LIMIT || !/^https?:\/\/[^/?#]/i.test(url) || /[\s\\\p{Cc}]/u.test(url)) {
    return null;
  }
  try {
    const parsed = new URL(url);
    return parsed.hostname && !parsed.username && !parsed.password ? url : null;
  } catch {
    return null;
  }
}

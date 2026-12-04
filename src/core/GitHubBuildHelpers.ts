const GITHUB_SEGMENT_RE = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,98}[A-Za-z0-9])?$/;
const ALLOWED_GITHUB_HOSTS = new Set([
  'github.com',
  'api.github.com',
  'objects.githubusercontent.com',
]);

export function isValidGitHubSegment(value: string): boolean {
  if (!value || value.includes('..') || value.includes('/') || value.includes('\\')) {
    return false;
  }
  return GITHUB_SEGMENT_RE.test(value);
}

export interface ParsedGitHubRepoInput {
  owner?: string;
  repo: string;
}

export function parseGitHubRepoInput(raw: string): ParsedGitHubRepoInput | null {
  let cleaned = raw.trim();
  if (!cleaned) return null;

  // Strip full https://github.com/... URL if user pasted a repo URL
  if (/^https?:\/\//i.test(cleaned)) {
    try {
      const parsedUrl = new URL(cleaned);
      if (parsedUrl.hostname.toLowerCase() !== 'github.com') {
        return null;
      }
      cleaned = parsedUrl.pathname.replace(/^\/+|\/+$/g, '');
    } catch {
      return null;
    }
  }

  cleaned = cleaned.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  if (!cleaned) return null;

  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length === 1) {
    return isValidGitHubSegment(parts[0]) ? { repo: parts[0] } : null;
  }
  if (parts.length === 2) {
    const [owner, repo] = parts;
    if (!isValidGitHubSegment(owner) || !isValidGitHubSegment(repo)) {
      return null;
    }
    return { owner, repo };
  }
  return null;
}

export function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const match = authHeader.match(/^Bearer\s+(\S+)$/i);
  if (!match) return null;
  const token = match[1].trim();
  if (!token || /[\r\n\0]/.test(token)) return null;
  return token;
}

export function isTrustedGitHubUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    return url.protocol === 'https:' && ALLOWED_GITHUB_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function redactSecret(text: string, secret: string): string {
  if (!secret) return text;
  return text.split(secret).join('[REDACTED]');
}

import {
  MediaAttachment,
  MediaTriggerOutcome,
  SocialLinkPlatform,
} from '../types/planner';

export interface SocialEmbedInfo {
  platform: SocialLinkPlatform;
  originalUrl: string;
  hostname: string;
  embedUrl: string | null;
  thumbnailUrl: string | null;
  isVerticalEmbed: boolean;
  directMediaKind?: 'image' | 'video' | 'audio';
}

export function normalizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (
      !parsed.hostname ||
      (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function detectSocialPlatform(url: string): SocialLinkPlatform {
  try {
    const host = new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    if (
      host === 'youtube.com' ||
      host.endsWith('.youtube.com') ||
      host === 'youtu.be' ||
      host === 'youtube-nocookie.com'
    ) {
      return 'youtube';
    }
    if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
      return 'tiktok';
    }
    if (
      host === 'instagram.com' ||
      host.endsWith('.instagram.com') ||
      host === 'instagr.am'
    ) {
      return 'instagram';
    }
    if (
      host === 'x.com' ||
      host.endsWith('.x.com') ||
      host === 'twitter.com' ||
      host.endsWith('.twitter.com') ||
      host === 'vxtwitter.com' ||
      host === 'fxtwitter.com' ||
      host === 'fixupx.com'
    ) {
      return 'x';
    }
    return 'link';
  } catch {
    return 'link';
  }
}

export function getPlatformDisplayName(platform: SocialLinkPlatform): string {
  switch (platform) {
    case 'youtube':
      return 'YouTube';
    case 'tiktok':
      return 'TikTok';
    case 'instagram':
      return 'Instagram';
    case 'x':
      return 'X';
    default:
      return 'Link';
  }
}

export function isSocialLinkAttachment(att: MediaAttachment): boolean {
  return (
    att.kind === 'link' ||
    Boolean(att.externalUrl) ||
    att.type === 'text/uri-list' ||
    att.type.startsWith('link/') ||
    /^https?:\/\//i.test(att.dataUrl)
  );
}

export function getExternalLinkUrl(att: MediaAttachment): string {
  return att.externalUrl || att.dataUrl;
}

function parseYouTubeStartSeconds(rawT: string | null): number | null {
  if (!rawT) return null;
  if (/^\d+$/.test(rawT)) return Number(rawT);
  const match = rawT.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/i);
  if (!match) return null;
  const h = Number(match[1] || 0);
  const m = Number(match[2] || 0);
  const s = Number(match[3] || 0);
  const total = h * 3600 + m * 60 + s;
  return total > 0 ? total : null;
}

function extractYouTubeId(parsed: URL): {
  id: string | null;
  isShort: boolean;
  startSeconds: number | null;
} {
  const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
  const segments = parsed.pathname.split('/').filter(Boolean);
  const startSeconds = parseYouTubeStartSeconds(
    parsed.searchParams.get('t') || parsed.searchParams.get('start')
  );

  if (host === 'youtu.be' && segments[0]) {
    return { id: segments[0], isShort: false, startSeconds };
  }

  if (segments[0] === 'watch' || parsed.pathname === '/watch') {
    const v = parsed.searchParams.get('v');
    return { id: v, isShort: false, startSeconds };
  }

  if (segments[0] === 'shorts' && segments[1]) {
    return { id: segments[1], isShort: true, startSeconds };
  }

  if (
    (segments[0] === 'live' || segments[0] === 'embed' || segments[0] === 'v') &&
    segments[1]
  ) {
    return { id: segments[1], isShort: false, startSeconds };
  }

  return { id: null, isShort: false, startSeconds };
}

export function getSocialEmbedInfo(rawUrl: string): SocialEmbedInfo {
  const normalized = normalizeExternalUrl(rawUrl) ?? rawUrl;
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      platform: 'link',
      originalUrl: rawUrl,
      hostname: rawUrl,
      embedUrl: null,
      thumbnailUrl: null,
      isVerticalEmbed: false,
    };
  }

  const platform = detectSocialPlatform(parsed.toString());
  const hostname = parsed.hostname.replace(/^www\./, '');
  const pathLower = parsed.pathname.toLowerCase();

  // Direct media files hosted via URL
  if (/\.(mp4|webm|mov|m4v)$/i.test(pathLower)) {
    return {
      platform,
      originalUrl: parsed.toString(),
      hostname,
      embedUrl: null,
      thumbnailUrl: null,
      isVerticalEmbed: false,
      directMediaKind: 'video',
    };
  }
  if (/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(pathLower)) {
    return {
      platform,
      originalUrl: parsed.toString(),
      hostname,
      embedUrl: null,
      thumbnailUrl: null,
      isVerticalEmbed: false,
      directMediaKind: 'audio',
    };
  }
  if (/\.(gif|png|jpg|jpeg|webp|svg)$/i.test(pathLower)) {
    return {
      platform,
      originalUrl: parsed.toString(),
      hostname,
      embedUrl: null,
      thumbnailUrl: parsed.toString(),
      isVerticalEmbed: false,
      directMediaKind: 'image',
    };
  }

  if (platform === 'youtube') {
    const { id, isShort, startSeconds } = extractYouTubeId(parsed);
    if (id) {
      const cleanId = id.replace(/[^a-zA-Z0-9_-]/g, '');
      const startParam = startSeconds ? `&start=${startSeconds}` : '';
      return {
        platform,
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://www.youtube.com/embed/${cleanId}?autoplay=1&playsinline=1&rel=0${startParam}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`,
        isVerticalEmbed: isShort,
      };
    }
  }

  if (platform === 'tiktok') {
    const match = parsed.pathname.match(/\/(?:video|photo)\/(\d+)/);
    if (match?.[1]) {
      return {
        platform,
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://www.tiktok.com/player/v1/${match[1]}?autoplay=1&music_info=1`,
        thumbnailUrl: null,
        isVerticalEmbed: true,
      };
    }
  }

  if (platform === 'instagram') {
    const match = parsed.pathname.match(
      /\/(?:share\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/
    );
    if (match?.[1] && match?.[2]) {
      const kind = match[1] === 'reels' ? 'reel' : match[1];
      return {
        platform,
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://www.instagram.com/${kind}/${match[2]}/embed/captioned/`,
        thumbnailUrl: null,
        isVerticalEmbed: kind === 'reel',
      };
    }
  }

  if (platform === 'x') {
    const match = parsed.pathname.match(/\/status\/(\d+)/);
    if (match?.[1]) {
      return {
        platform,
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://platform.twitter.com/embed/Tweet.html?id=${match[1]}&theme=dark`,
        thumbnailUrl: null,
        isVerticalEmbed: false,
      };
    }
  }

  // Vimeo embed
  if (hostname === 'vimeo.com' || hostname.endsWith('.vimeo.com')) {
    const vimeoMatch = parsed.pathname.match(/\/(\d+)/);
    if (vimeoMatch?.[1]) {
      return {
        platform: 'link',
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`,
        thumbnailUrl: null,
        isVerticalEmbed: false,
      };
    }
  }

  // Spotify embed
  if (hostname === 'open.spotify.com') {
    const spotifyMatch = parsed.pathname.match(
      /\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/
    );
    if (spotifyMatch?.[1] && spotifyMatch?.[2]) {
      return {
        platform: 'link',
        originalUrl: parsed.toString(),
        hostname,
        embedUrl: `https://open.spotify.com/embed/${spotifyMatch[1]}/${spotifyMatch[2]}`,
        thumbnailUrl: null,
        isVerticalEmbed: false,
      };
    }
  }

  return {
    platform,
    originalUrl: parsed.toString(),
    hostname,
    embedUrl: null,
    thumbnailUrl: null,
    isVerticalEmbed: false,
  };
}

export function canPlayLinkInApp(att: MediaAttachment): boolean {
  if (!isSocialLinkAttachment(att)) return true;
  const info = getSocialEmbedInfo(getExternalLinkUrl(att));
  return Boolean(info.embedUrl || info.directMediaKind);
}

/**
 * Opens an external link directly without browser/window.open approval popups
 * by clicking a transient anchor element inside the current user gesture.
 */
export function openExternalUrlDirectly(rawUrl: string): boolean {
  if (typeof document === 'undefined') return false;
  const safeUrl = normalizeExternalUrl(rawUrl);
  if (!safeUrl) return false;

  const anchor = document.createElement('a');
  anchor.href = safeUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  try {
    anchor.click();
    return true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(anchor);
  }
}

export function deriveLinkDisplayTitle(
  rawUrl: string,
  customTitle?: string
): string {
  const trimmedTitle = customTitle?.trim();
  if (trimmedTitle) return trimmedTitle;

  const info = getSocialEmbedInfo(rawUrl);
  if (info.platform !== 'link') {
    return `${getPlatformDisplayName(info.platform)} · ${info.hostname}`;
  }
  return info.hostname;
}

export function createLinkAttachment(options: {
  url: string;
  title?: string;
  triggerOn?: MediaTriggerOutcome;
}): MediaAttachment | null {
  const normalized = normalizeExternalUrl(options.url);
  if (!normalized) return null;

  const platform = detectSocialPlatform(normalized);
  const name = deriveLinkDisplayTitle(normalized, options.title);

  return {
    id: `link-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    type: `link/${platform}`,
    size: 0,
    dataUrl: normalized,
    externalUrl: normalized,
    kind: 'link',
    platform,
    createdAt: new Date().toISOString(),
    triggerOn: options.triggerOn ?? 'always',
  };
}

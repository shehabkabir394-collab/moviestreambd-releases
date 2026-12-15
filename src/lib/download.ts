import type { AppEdition } from '../data/releases';

export function getApkFilename(
  url: string,
  tag: string,
  edition: AppEdition
): string {
  try {
    const cleanPath = url.split('?')[0].split('#')[0];
    const lastSegment = cleanPath.split('/').pop() || '';
    if (/\.apk$/i.test(lastSegment)) {
      return lastSegment;
    }
  } catch {
    // Fallback to generated name
  }
  const cleanTag = tag.replace(/[^a-zA-Z0-9._-]/g, '_') || 'latest';
  return edition === 'tv'
    ? `MovieStreamBD-TV-${cleanTag}.apk`
    : `MovieStreamBD-${cleanTag}.apk`;
}

export function resolveAbsoluteUrl(url: string): string {
  try {
    return new URL(url, window.location.href).href;
  } catch {
    return url;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === 'function'
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback for older TV browsers
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

import React, { useState } from 'react';
import type { SoftwareApp } from '../types.ts';

function getSafeHttpsUrl(url?: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

function getExternalFaviconUrl(officialUrl?: string): string | null {
  const safe = getSafeHttpsUrl(officialUrl);
  if (!safe) return null;
  try {
    const { hostname } = new URL(safe);
    if (!hostname) return null;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(hostname)}&sz=128`;
  } catch {
    return null;
  }
}

function renderBrandEmblem(name: string): React.ReactNode | null {
  const lower = name.toLowerCase();

  if (lower.includes('autocad')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#B91C1C" />
        <path d="M20 7L31 32H25.2L23 26.6H17L14.8 32H9L20 7Z" fill="#FFFFFF" />
        <path d="M18.6 22H21.4L20 17.6L18.6 22Z" fill="#B91C1C" />
        <path d="M9 32L14 25L17 26.6L14.8 32H9Z" fill="#FCA5A5" />
      </svg>
    );
  }

  if (lower.includes('revit')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#1D4ED8" />
        <path
          d="M12 9H22.5C26.5 9 29 11.4 29 15C29 17.8 27.3 19.9 24.6 20.6L29.6 31H24L19.8 21.4H16.8V31H12V9ZM16.8 13V17.6H21.8C23.4 17.6 24.3 16.7 24.3 15.3C24.3 13.8 23.4 13 21.8 13H16.8Z"
          fill="#FFFFFF"
        />
        <path d="M12 27L20 31H12V27Z" fill="#93C5FD" />
      </svg>
    );
  }

  if (lower.includes('sketchup')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#DC2626" />
        <polygon points="20,8 32,14 20,20 8,14" fill="#FFFFFF" />
        <polygon points="8,14 20,20 20,33 8,27" fill="#FCA5A5" />
        <polygon points="20,20 32,14 32,27 20,33" fill="#FECACA" />
        <polygon points="15,15 25,15 20,18" fill="#DC2626" />
      </svg>
    );
  }

  if (lower.includes('rhino')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#14171A" />
        <path
          d="M10 26C10 19 14 14 21 14C24.5 14 27 15.6 29 18L32 12L31 20C32 21.8 31.5 24 29.5 25.5L26 26.5V30H22V25.5H16V30H12V26H10Z"
          fill="#FFFFFF"
        />
        <circle cx="25.5" cy="19.5" r="1.3" fill="#14171A" />
      </svg>
    );
  }

  if (lower.includes('d5')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0F172A" />
        <polygon points="20,7 31,13.5 31,26.5 20,33 9,26.5 9,13.5" fill="none" stroke="#38BDF8" strokeWidth="2.2" />
        <path d="M14 14H19C22.2 14 24.4 16.3 24.4 20C24.4 23.7 22.2 26 19 26H14V14Z" fill="#FFFFFF" />
        <path d="M17.2 17V23H19C20.5 23 21.3 21.8 21.3 20C21.3 18.2 20.5 17 19 17H17.2Z" fill="#0F172A" />
      </svg>
    );
  }

  if (lower.includes('blender')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#FFF7ED" stroke="#FDBA74" />
        <circle cx="21" cy="22" r="7.5" fill="none" stroke="#EA580C" strokeWidth="3.2" />
        <circle cx="21" cy="22" r="3" fill="#2563EB" />
        <path d="M16 14L23 14.5M11 20L15 18M12 27L16.5 24" stroke="#EA580C" strokeWidth="2.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (lower.includes('archicad')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0284C7" />
        <path d="M20 8L30 30H24.5L20 19.5L15.5 30H10L20 8Z" fill="#FFFFFF" />
        <circle cx="20" cy="27" r="2.2" fill="#BAE6FD" />
      </svg>
    );
  }

  if (lower.includes('lumion')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0D9488" />
        <path d="M13 10H18V25H28V30H13V10Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (lower.includes('3ds') || lower.includes('max')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0F766E" />
        <path d="M12 12H25L18 20L26 28H12L19 20L12 12Z" fill="#FFFFFF" />
      </svg>
    );
  }

  if (lower.includes('qgis')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#166534" />
        <circle cx="19" cy="19" r="9" fill="none" stroke="#86EFAC" strokeWidth="4" />
        <path d="M21 21L31 31" stroke="#FFFFFF" strokeWidth="4.2" strokeLinecap="round" />
        <path d="M23 19L30 26" stroke="#FACC15" strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (lower.includes('infraworks')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#0369A1" />
        <path d="M9 28L17 12L23 21L27 15L32 28H9Z" fill="#FFFFFF" />
        <path d="M9 28H32" stroke="#7DD3FC" strokeWidth="2.4" />
      </svg>
    );
  }

  if (lower.includes('cityengine') || lower.includes('arcgis')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#1E3A8A" />
        <rect x="9" y="18" width="6" height="13" fill="#93C5FD" />
        <rect x="17" y="10" width="6" height="21" fill="#FFFFFF" />
        <rect x="25" y="15" width="6" height="16" fill="#38BDF8" />
      </svg>
    );
  }

  if (lower.includes('depthmap')) {
    return (
      <svg viewBox="0 0 40 40" className="w-full h-full" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill="#334155" />
        <path d="M9 12H31M9 20H31M9 28H31M14 9V31M26 9V31" stroke="#64748B" strokeWidth="1.4" />
        <path d="M10 28L20 14L30 22" stroke="#F97316" strokeWidth="2.8" fill="none" strokeLinecap="round" />
        <circle cx="20" cy="14" r="2.5" fill="#EF4444" />
      </svg>
    );
  }

  return null;
}

export const SoftwareLogo: React.FC<{
  sw: Pick<SoftwareApp, 'name' | 'monogram' | 'officialUrl' | 'logoUrl'>;
  size?: 'sm' | 'md';
}> = ({ sw, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const explicitLogo = getSafeHttpsUrl(sw.logoUrl);
  const autoFavicon = getExternalFaviconUrl(sw.officialUrl);
  const brandEmblem = renderBrandEmblem(sw.name);

  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';

  // Priority 1: Explicit external logo URL configured by admin
  if (explicitLogo && !imgFailed) {
    return (
      <div
        className={`${boxSize} rounded-lg border border-[#E2E5E9] bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden`}
      >
        <img
          src={explicitLogo}
          alt={sw.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  // Priority 2: Recognizable flagship architectural software emblem
  if (brandEmblem) {
    return (
      <div className={`${boxSize} rounded-lg shrink-0 overflow-hidden shadow-xs`}>
        {brandEmblem}
      </div>
    );
  }

  // Priority 3: Automatic external website favicon/logo from officialUrl
  if (autoFavicon && !imgFailed) {
    return (
      <div
        className={`${boxSize} rounded-lg border border-[#E2E5E9] bg-white p-1.5 flex items-center justify-center shrink-0 overflow-hidden`}
      >
        <img
          src={autoFavicon}
          alt={sw.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  // Priority 4: Monogram fallback
  return (
    <div
      className={`${boxSize} rounded-lg bg-[#14171A] text-white font-mono font-bold text-xs flex items-center justify-center shrink-0`}
    >
      {sw.monogram}
    </div>
  );
};

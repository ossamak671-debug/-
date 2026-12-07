import React, { useEffect, useState } from 'react';
import { ExternalLink, X, Check, Tag } from 'lucide-react';
import type { SponsorSlot } from '../types.ts';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

const ADSENSE_CLIENT_RE = /^ca-pub-\d{10,20}$/;
const ADSENSE_SLOT_RE = /^\d{6,20}$/;

function getSafeHref(url?: string): string {
  if (!url) return '#offer';
  const trimmed = url.trim();
  if (trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return '#offer';
  }
  return '#offer';
}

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

function getSafeImageUrl(url?: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return null;
  }
  return null;
}

export const SponsorSlotCard: React.FC<{
  sponsor: SponsorSlot;
}> = ({ sponsor }) => {
  const [dismissed, setDismissed] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const adType = sponsor.adType || 'direct';
  const validClient =
    sponsor.adClient && ADSENSE_CLIENT_RE.test(sponsor.adClient.trim())
      ? sponsor.adClient.trim()
      : null;
  const validSlot =
    sponsor.adSlot && ADSENSE_SLOT_RE.test(sponsor.adSlot.trim())
      ? sponsor.adSlot.trim()
      : null;

  useEffect(() => {
    if (dismissed || adType !== 'adsense' || !validClient || !validSlot) return;

    const scriptId = `adsense-script-${validClient}`;
    const existingScript =
      document.getElementById(scriptId) ||
      document.querySelector(
        `script[src*="adsbygoogle.js?client=${encodeURIComponent(validClient)}"]`
      );
    if (!existingScript) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(validClient)}`;
      script.crossOrigin = 'anonymous';
      document.head.appendChild(script);
    }

    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // AdSense script initializes asynchronously once domain is approved
    }
  }, [dismissed, adType, validClient, validSlot]);

  if (dismissed) {
    return (
      <div className="border border-dashed border-[#E2E5E9] rounded-lg px-4 py-2.5 flex items-center justify-between text-xs text-[#4A525D] bg-white/60">
        <span>تم إخفاء المساحة الإعلانية ({sponsor.sponsorName})</span>
        <button
          type="button"
          onClick={() => setDismissed(false)}
          className="text-[#1D4ED8] hover:underline font-medium cursor-pointer"
        >
          إظهار مجدداً
        </button>
      </div>
    );
  }

  // 1. Google AdSense Unit
  if (adType === 'adsense' && validClient && validSlot) {
    return (
      <aside
        aria-label={`مساحة Google AdSense: ${sponsor.sponsorName}`}
        className="bg-white border border-[#E2E5E9] rounded-xl p-4"
      >
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex items-center gap-2 text-[11px] text-[#4A525D]">
            <span>إعلان</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Google AdSense</span>
            <span aria-hidden="true">·</span>
            <span>{sponsor.sponsorName}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="إخفاء هذا الإعلان"
            className="text-xs text-[#4A525D] hover:text-[#14171A] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>إخفاء</span>
          </button>
        </div>

        <div className="min-h-[100px] bg-[#F8F9FA] border border-dashed border-[#E2E5E9] rounded-lg flex flex-col items-center justify-center p-2 overflow-hidden">
          <ins
            className="adsbygoogle"
            style={{ display: 'block', width: '100%' }}
            data-ad-client={validClient}
            data-ad-slot={validSlot}
            data-ad-format={sponsor.adFormat || 'auto'}
            data-full-width-responsive="true"
          />
          <div className="text-[11px] text-[#4A525D] mt-1 font-mono" dir="ltr">
            AdSense Unit: {validClient} / {validSlot}
          </div>
        </div>
      </aside>
    );
  }

  // 2. External Ad Network (Sandboxed Iframe or Network Banner)
  if (adType === 'external_network') {
    const safeEmbed = getSafeHttpsUrl(sponsor.embedUrl);
    const safeBanner = getSafeImageUrl(sponsor.imageUrl);
    const safeHref = getSafeHref(sponsor.ctaUrl);

    if (safeEmbed) {
      return (
        <aside
          aria-label={`مساحة شبكة إعلانية: ${sponsor.sponsorName}`}
          className="bg-white border border-[#E2E5E9] rounded-xl p-4"
        >
          <div className="flex items-center justify-between gap-3 mb-2.5">
            <div className="flex items-center gap-2 text-[11px] text-[#4A525D]">
              <span>إعلان شبكة خارجية</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#14171A]">{sponsor.sponsorName}</span>
            </div>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              aria-label="إخفاء هذا الإعلان"
              className="text-xs text-[#4A525D] hover:text-[#14171A] inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>إخفاء</span>
            </button>
          </div>
          <div className="rounded-lg overflow-hidden border border-[#E2E5E9] bg-[#F8F9FA]">
            <iframe
              src={safeEmbed}
              title={sponsor.title}
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-36 border-0 bg-white"
            />
          </div>
        </aside>
      );
    }

    return (
      <aside
        aria-label={`إعلان شبكة خارجية: ${sponsor.sponsorName}`}
        className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden"
      >
        <div className="flex flex-col md:flex-row items-stretch">
          {safeBanner && (
            <div className="md:w-64 shrink-0 bg-[#F8F9FA] overflow-hidden">
              <img
                src={safeBanner}
                alt={sponsor.title}
                referrerPolicy="no-referrer"
                loading="lazy"
                className="w-full h-44 md:h-full object-cover"
              />
            </div>
          )}
          <div className="flex-1 p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-4 mb-1.5">
                <div className="flex items-center gap-2 text-xs text-[#4A525D]">
                  <span>إعلان خارجي</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#14171A]">{sponsor.sponsorName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissed(true)}
                  aria-label="إخفاء هذا الإعلان"
                  className="text-xs text-[#4A525D] hover:text-[#14171A] inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>إخفاء</span>
                </button>
              </div>
              <h3 className="text-base font-semibold text-[#14171A] mb-1">{sponsor.title}</h3>
              <p className="text-sm text-[#4A525D]">{sponsor.description}</p>
            </div>
            <div>
              <a
                href={safeHref}
                target={safeHref.startsWith('https://') ? '_blank' : undefined}
                rel={safeHref.startsWith('https://') ? 'noopener noreferrer sponsored' : undefined}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1D4ED8] border border-[#1D4ED8]/30 rounded-lg hover:bg-[#1D4ED8]/5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>{sponsor.ctaLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // 3. Direct Sponsor Card
  const handleCopyCode = async () => {
    if (!sponsor.offerCode) return;
    try {
      await navigator.clipboard.writeText(sponsor.offerCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const safeHref = getSafeHref(sponsor.ctaUrl);
  const safeImage = getSafeImageUrl(sponsor.imageUrl);

  return (
    <aside
      aria-label={`إعلان مدعوم من ${sponsor.sponsorName}`}
      className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden transition-colors"
    >
      <div className="flex flex-col md:flex-row items-stretch">
        {safeImage && (
          <div className="md:w-64 shrink-0 bg-[#F8F9FA] overflow-hidden">
            <img
              src={safeImage}
              alt={sponsor.title}
              referrerPolicy="no-referrer"
              loading="lazy"
              className="w-full h-44 md:h-full object-cover"
            />
          </div>
        )}

        <div className="flex-1 p-5 md:p-6 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-4 mb-2">
              <div className="flex items-center gap-2 text-xs text-[#4A525D]">
                <span>إعلان مدعوم</span>
                <span aria-hidden="true">·</span>
                <span>شريك تعليمي للطلبة</span>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[#14171A]">{sponsor.sponsorName}</span>
              </div>
              <button
                type="button"
                onClick={() => setDismissed(true)}
                aria-label="إخفاء هذا الإعلان"
                className="text-xs text-[#4A525D] hover:text-[#14171A] inline-flex items-center gap-1 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
                <span>إخفاء</span>
              </button>
            </div>

            <h3 className="text-base md:text-lg font-semibold text-[#14171A] mb-1.5">
              {sponsor.title}
            </h3>
            <p className="text-sm text-[#4A525D] leading-relaxed max-w-2xl">
              {sponsor.description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {sponsor.offerCode && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-mono font-medium border border-[#E2E5E9] rounded-lg bg-[#F8F9FA] hover:border-[#1D4ED8] text-[#14171A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>تم نسخ الكود: {sponsor.offerCode}</span>
                  </>
                ) : (
                  <>
                    <Tag className="w-3.5 h-3.5 text-[#4A525D]" />
                    <span>كود الطالب: {sponsor.offerCode}</span>
                  </>
                )}
              </button>
            )}
            <a
              href={safeHref}
              target={safeHref.startsWith('https://') ? '_blank' : undefined}
              rel={safeHref.startsWith('https://') ? 'noopener noreferrer sponsored' : undefined}
              onClick={(e) => {
                if (safeHref.startsWith('#')) {
                  e.preventDefault();
                  void handleCopyCode();
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#1D4ED8] border border-[#1D4ED8]/30 rounded-lg hover:bg-[#1D4ED8]/5 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{sponsor.ctaLabel}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
};

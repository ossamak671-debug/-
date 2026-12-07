import React, { useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Megaphone,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { BLUEPRINT_LIMITS, sanitizeId } from '../data/catalog.ts';
import { SoftwareLogo } from './SoftwareLogo.tsx';
import type {
  AdType,
  BlockItem,
  ExternalLibrary,
  PdfCategory,
  PdfResource,
  SoftwareApp,
  SponsorSlot,
  StudentProject,
} from '../types.ts';

interface AdminConsoleProps {
  userUid: string;
  sponsors: SponsorSlot[];
  firestoreSponsorIds: Set<string>;
  software: SoftwareApp[];
  firestoreSoftwareIds: Set<string>;
  externalLibraries: ExternalLibrary[];
  firestoreLibraryIds: Set<string>;
  pdfs: PdfResource[];
  firestorePdfIds: Set<string>;
  projects: StudentProject[];
  firestoreProjectIds: Set<string>;
  blocks: BlockItem[];
  firestoreBlockIds: Set<string>;
}

type AdminTab = 'ads' | 'software' | 'libraries' | 'pdfs' | 'moderation';

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  userUid,
  sponsors,
  firestoreSponsorIds,
  software,
  firestoreSoftwareIds,
  externalLibraries,
  firestoreLibraryIds,
  pdfs,
  firestorePdfIds,
  projects,
  firestoreProjectIds,
  blocks,
  firestoreBlockIds,
}) => {
  const [tab, setTab] = useState<AdminTab>('ads');
  const [statusMsg, setStatusMsg] = useState('');

  // Ad Form
  const [adType, setAdType] = useState<AdType>('adsense');
  const [adPlacement, setAdPlacement] = useState<SponsorSlot['placement']>('blocks-inline');
  const [adSponsor, setAdSponsor] = useState('');
  const [adTitle, setAdTitle] = useState('');
  const [adDesc, setAdDesc] = useState('');
  const [adCtaLabel, setAdCtaLabel] = useState('معاينة العرض');
  const [adCtaUrl, setAdCtaUrl] = useState('https://');
  const [adCode, setAdCode] = useState('');
  const [adImageUrl, setAdImageUrl] = useState('');
  const [adClient, setAdClient] = useState('ca-pub-6905486206670848');
  const [adSlot, setAdSlot] = useState('');
  const [adFormat, setAdFormat] = useState<'auto' | 'horizontal' | 'rectangle'>('auto');
  const [adEmbedUrl, setAdEmbedUrl] = useState('');
  const [adError, setAdError] = useState('');

  // Software Form
  const [swName, setSwName] = useState('');
  const [swSubtitle, setSwSubtitle] = useState('');
  const [swVendor, setSwVendor] = useState('');
  const [swVersion, setSwVersion] = useState('2026 Edu');
  const [swSize, setSwSize] = useState('2.4 GB');
  const [swOs, setSwOs] = useState('Windows / macOS');
  const [swLicense, setSwLicense] = useState('مجاني للطلبة');
  const [swCategory, setSwCategory] = useState<SoftwareApp['category']>('CAD & 2D');
  const [swUrl, setSwUrl] = useState('https://');
  const [swLogoUrl, setSwLogoUrl] = useState('');
  const [swMonogram, setSwMonogram] = useState('AR');

  // External Library Form
  const [libName, setLibName] = useState('');
  const [libUrl, setLibUrl] = useState('https://');
  const [libCategory, setLibCategory] = useState('بلوكات CAD مجانية');
  const [libTags, setLibTags] = useState('AutoCAD, Revit');
  const [libDesc, setLibDesc] = useState('');

  // PDF Form
  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfCategory, setPdfCategory] = useState<PdfCategory>('معايير وتصميم');
  const [pdfPages, setPdfPages] = useState(16);
  const [pdfSize, setPdfSize] = useState('2.0 MB');
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfDesc, setPdfDesc] = useState('');

  const flash = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdError('');

    const trimmedClient = adClient.trim();
    const trimmedSlot = adSlot.trim();
    const trimmedEmbed = adEmbedUrl.trim();
    const trimmedCta = adCtaUrl.trim();

    if (adType === 'adsense') {
      if (!/^ca-pub-\d{10,20}$/.test(trimmedClient)) {
        setAdError('معرّف ناشر AdSense يجب أن يبدأ بـ ca-pub- متبوعاً بـ 10 إلى 20 رقماً.');
        return;
      }
      if (!/^\d{6,20}$/.test(trimmedSlot)) {
        setAdError('معرّف الوحدة الإعلانية (Ad Slot ID) يجب أن يكون أرقاماً فقط (6 إلى 20 رقماً).');
        return;
      }
    } else if (adType === 'external_network') {
      if (trimmedEmbed && !/^https:\/\/.+/.test(trimmedEmbed)) {
        setAdError('رابط التضمين (Iframe/Widget) يجب أن يبدأ بـ https://');
        return;
      }
      if (!trimmedEmbed && !/^https:\/\/.+/.test(trimmedCta)) {
        setAdError('أدخل رابط تضمين https:// أو رابط بانر خارجي يبدأ بـ https://');
        return;
      }
    } else if (trimmedCta && !/^https:\/\/.+/.test(trimmedCta) && !/^#.+/.test(trimmedCta)) {
      setAdError('الرابط الإلكتروني يجب أن يبدأ بـ https://');
      return;
    }

    const id = sanitizeId('ad');
    const path = `sponsors/${id}`;
    const resolvedSponsor =
      adSponsor.trim() || (adType === 'adsense' ? 'Google AdSense' : 'شبكة إعلانية');
    const resolvedTitle =
      adTitle.trim() ||
      (adType === 'adsense'
        ? `وحدة AdSense (${trimmedSlot})`
        : `مساحة إعلانية — ${resolvedSponsor}`);
    const resolvedDesc =
      adDesc.trim() ||
      (adType === 'adsense'
        ? 'وحدة إعلانية مدمجة عبر Google AdSense قابلة للإدارة والإيقاف من لوحة المشرف.'
        : 'إعلان شبكة خارجية يديره مشرف المنصة.');

    try {
      await setDoc(doc(db, 'sponsors', id), {
        id,
        adType,
        placement: adPlacement,
        sponsorName: resolvedSponsor.slice(0, 100),
        title: resolvedTitle.slice(0, 160),
        description: resolvedDesc.slice(0, 400),
        ctaLabel: adCtaLabel.trim().slice(0, 60) || 'تصفح',
        ctaUrl:
          adType === 'adsense'
            ? 'https://www.google.com/adsense'
            : (trimmedCta.slice(0, 500) || '#offer'),
        ...(adImageUrl.trim() ? { imageUrl: adImageUrl.trim().slice(0, 240000) } : {}),
        offerCode: adCode.trim().slice(0, 40),
        adClient: adType === 'adsense' ? trimmedClient : '',
        adSlot: adType === 'adsense' ? trimmedSlot : '',
        adFormat: adType === 'adsense' ? adFormat : 'auto',
        embedUrl: adType === 'external_network' ? trimmedEmbed.slice(0, 500) : '',
        active: true,
        visibility: 'public',
        authorId: userUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAdSponsor('');
      setAdTitle('');
      setAdDesc('');
      setAdCode('');
      setAdImageUrl('');
      setAdClient('ca-pub-6905486206670848');
      setAdSlot('');
      setAdEmbedUrl('');
      flash('تمت إضافة الوحدة الإعلانية ونشرها.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  };

  const handleToggleAd = async (ad: SponsorSlot) => {
    if (!firestoreSponsorIds.has(ad.id)) return;
    try {
      await updateDoc(doc(db, 'sponsors', ad.id), {
        active: !(ad.active ?? true),
        updatedAt: serverTimestamp(),
      });
      flash('تم تحديث حالة الإعلان.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `sponsors/${ad.id}`);
    }
  };

  const handleDeleteDoc = async (col: string, id: string) => {
    try {
      await deleteDoc(doc(db, col, id));
      flash('تم الحذف بنجاح.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${col}/${id}`);
    }
  };

  const handleCreateSoftware = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLogo = swLogoUrl.trim();
    if (trimmedLogo && !/^https:\/\/.+/.test(trimmedLogo)) {
      flash('رابط شعار البرنامج يجب أن يبدأ بـ https://');
      return;
    }
    const id = sanitizeId('sw');
    try {
      await setDoc(doc(db, 'software', id), {
        id,
        name: swName.trim().slice(0, 100),
        subtitle: swSubtitle.trim().slice(0, 240),
        vendor: swVendor.trim().slice(0, 100) || 'Educational Partner',
        version: swVersion.trim().slice(0, 40) || '2026',
        size: swSize.trim().slice(0, 32) || '1.5 GB',
        os: swOs.trim().slice(0, 60) || 'Windows / macOS',
        license: swLicense.trim().slice(0, 120) || 'مجاني للطلبة',
        category: swCategory,
        ram: '16 GB RAM',
        gpu: '4 GB VRAM',
        storage: '10 GB SSD',
        highlights: ['نسخة مهيأة للطلبة ومشاريع التخرج', 'متوافق مع قوالب المنصة'],
        officialUrl: swUrl.trim().slice(0, 500),
        directPackageFile: `${id}_Setup.txt`,
        monogram: (swMonogram.trim() || 'AR').slice(0, 4).toUpperCase(),
        logoUrl: trimmedLogo.slice(0, 500),
        downloadsCount: 0,
        visibility: 'public',
        authorId: userUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSwName('');
      setSwSubtitle('');
      setSwVendor('');
      setSwLogoUrl('');
      flash('تمت إضافة البرنامج لقائمة التحميل.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `software/${id}`);
    }
  };

  const handleCreateExternalLibrary = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = sanitizeId('ext');
    const tags = libTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 6);
    try {
      await setDoc(doc(db, 'externalLibraries', id), {
        id,
        name: libName.trim().slice(0, 100),
        url: libUrl.trim().slice(0, 500),
        softwareTags: tags.length > 0 ? tags : ['AutoCAD'],
        category: libCategory.trim().slice(0, 80) || 'مكتبة مجانية',
        description: libDesc.trim().slice(0, 300),
        isFree: true,
        visibility: 'public',
        authorId: userUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setLibName('');
      setLibDesc('');
      flash('تمت إضافة الموقع إلى دليل المكتبات المجانية.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `externalLibraries/${id}`);
    }
  };

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 320 * 1024) {
      flash('للملفات أكبر من 320 كيلوبايت، يُرجى لصق رابط PDF مباشر.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (result.length <= BLUEPRINT_LIMITS.PDF_URL_MAX) {
        setPdfUrl(result);
        setPdfSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreatePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = sanitizeId('pdf');
    try {
      await setDoc(doc(db, 'pdfs', id), {
        id,
        title: pdfTitle.trim().slice(0, 140),
        category: pdfCategory,
        authorName: 'إدارة المنصة',
        university: 'منصة مِقياس',
        pages: Math.max(1, Math.min(2000, Number(pdfPages) || 1)),
        fileSize: pdfSize.trim().slice(0, 24) || '1.5 MB',
        pdfUrl:
          pdfUrl.trim() ||
          `/api/download/pdf/${id}?title=${encodeURIComponent(pdfTitle)}&category=${encodeURIComponent(pdfCategory)}`,
        description: pdfDesc.trim().slice(0, 500),
        downloadsCount: 0,
        visibility: 'public',
        authorId: userUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPdfTitle('');
      setPdfUrl('');
      setPdfDesc('');
      flash('تم نشر ملف PDF في المكتبة.');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `pdfs/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#14171A]">لوحة تحكم مشرف التطبيق</h2>
          <p className="text-xs text-[#4A525D] mt-0.5">
            التحكم الكامل بالإعلانات، إضافة البرامج، المكتبات المجانية الخارجية، ملفات PDF، ومراجعة أعمال الطلبة.
          </p>
        </div>

        {statusMsg && (
          <div className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#1D4ED8]/10 text-[#1D4ED8] text-xs font-medium rounded-lg">
            <Check className="w-4 h-4" />
            <span>{statusMsg}</span>
          </div>
        )}
      </div>

      {/* Admin Sub-tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto w-fit max-w-full">
        {[
          { id: 'ads', label: 'إدارة الإعلانات', icon: Megaphone },
          { id: 'software', label: 'إضافة البرامج', icon: Package },
          { id: 'libraries', label: 'المواقع المجانية', icon: Globe },
          { id: 'pdfs', label: 'ملفات PDF', icon: FileText },
          { id: 'moderation', label: 'البوسترات والبلوكات', icon: Eye },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#4A525D] hover:text-[#14171A]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ADS CONTROL */}
      {tab === 'ads' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateAd}
            className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              إضافة إعلان (مباشر / AdSense / شبكة أخرى)
            </h3>

            <div>
              <label className="block text-xs text-[#4A525D] mb-1.5">مصدر الإعلان</label>
              <div className="grid grid-cols-3 gap-1.5 bg-[#F8F9FA] p-1 rounded-lg border border-[#E2E5E9]">
                {[
                  { id: 'direct', label: 'رعاية مباشرة' },
                  { id: 'adsense', label: 'Google AdSense' },
                  { id: 'external_network', label: 'شبكة أخرى' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setAdType(opt.id as AdType);
                      setAdError('');
                    }}
                    className={`py-1.5 px-2 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
                      adType === opt.id
                        ? 'bg-[#1D4ED8] text-white'
                        : 'text-[#4A525D] hover:text-[#14171A]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#4A525D] mb-1">موقع الظهور في التطبيق</label>
              <select
                value={adPlacement}
                onChange={(e) => setAdPlacement(e.target.value as SponsorSlot['placement'])}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              >
                <option value="workspace-home">الرئيسية — الاستوديو</option>
                <option value="blocks-inline">قسم مكتبة البلوكات</option>
                <option value="software-footer">قسم تحميل البرامج</option>
                <option value="gallery-interstitial">معرض بوسترات الطلبة</option>
              </select>
            </div>

            {adType === 'adsense' ? (
              <>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">
                    اسم التعريف (مثال: AdSense - الرئيسية)
                  </label>
                  <input
                    type="text"
                    required
                    value={adSponsor}
                    onChange={(e) => setAdSponsor(e.target.value)}
                    maxLength={100}
                    placeholder="Google AdSense - Blocks"
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#4A525D] mb-1">
                      Publisher ID (ca-pub-...)
                    </label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={adClient}
                      onChange={(e) => setAdClient(e.target.value)}
                      placeholder="ca-pub-1234567890123456"
                      className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#4A525D] mb-1">Ad Slot ID</label>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      value={adSlot}
                      onChange={(e) => setAdSlot(e.target.value)}
                      placeholder="9876543210"
                      className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">تنسيق الوحدة الإعلانية</label>
                  <select
                    value={adFormat}
                    onChange={(e) =>
                      setAdFormat(e.target.value as 'auto' | 'horizontal' | 'rectangle')
                    }
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                  >
                    <option value="auto">متجاوب تلقائي (Auto)</option>
                    <option value="horizontal">شريط أفقي (Horizontal)</option>
                    <option value="rectangle">مستطيل (Rectangle)</option>
                  </select>
                </div>
                {adClient.trim().startsWith('ca-pub-') && (
                  <div className="p-2.5 bg-[#F8F9FA] border border-[#E2E5E9] rounded-lg text-[11px] text-[#4A525D] space-y-1">
                    <div>سطر التحقق المطلوب في ملف ads.txt على نطاقك الخاص:</div>
                    <div className="font-mono text-[10px] text-[#14171A] select-all" dir="ltr">
                      google.com, {adClient.trim().replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">
                    {adType === 'external_network' ? 'اسم الشبكة الإعلانية / الشريك' : 'اسم الجهة المعلنة'}
                  </label>
                  <input
                    type="text"
                    required
                    value={adSponsor}
                    onChange={(e) => setAdSponsor(e.target.value)}
                    maxLength={100}
                    placeholder={
                      adType === 'external_network'
                        ? 'مثال: Carbon Ads / Ezoic / Partner'
                        : 'مثال: مكتبة الهندسة المعمارية'
                    }
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">عنوان الإعلان</label>
                  <input
                    type="text"
                    required
                    value={adTitle}
                    onChange={(e) => setAdTitle(e.target.value)}
                    maxLength={160}
                    placeholder="خصم 30% للطلبة على طباعة لوحات A0"
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">الوصف المختصر</label>
                  <textarea
                    rows={2}
                    required
                    value={adDesc}
                    onChange={(e) => setAdDesc(e.target.value)}
                    maxLength={400}
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs resize-none"
                  />
                </div>

                {adType === 'external_network' && (
                  <div>
                    <label className="block text-xs text-[#4A525D] mb-1">
                      رابط تضمين الوحدة الإعلانية Iframe (اختياري — HTTPS فقط)
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={adEmbedUrl}
                      onChange={(e) => setAdEmbedUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#4A525D] mb-1">نص الزر</label>
                    <input
                      type="text"
                      required
                      value={adCtaLabel}
                      onChange={(e) => setAdCtaLabel(e.target.value)}
                      maxLength={60}
                      className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#4A525D] mb-1">
                      {adType === 'external_network' ? 'رابط صورة البانر (اختياري)' : 'كود الخصم (اختياري)'}
                    </label>
                    {adType === 'external_network' ? (
                      <input
                        type="url"
                        dir="ltr"
                        value={adImageUrl}
                        onChange={(e) => setAdImageUrl(e.target.value)}
                        placeholder="https://.../banner.jpg"
                        className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                      />
                    ) : (
                      <input
                        type="text"
                        dir="ltr"
                        value={adCode}
                        onChange={(e) => setAdCode(e.target.value)}
                        maxLength={40}
                        placeholder="ARCH30"
                        className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                      />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-[#4A525D] mb-1">
                    الرابط الإلكتروني المستهدف (HTTPS)
                  </label>
                  <input
                    type="url"
                    required={adType === 'direct' || !adEmbedUrl.trim()}
                    dir="ltr"
                    value={adCtaUrl}
                    onChange={(e) => setAdCtaUrl(e.target.value)}
                    maxLength={500}
                    className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                  />
                </div>
              </>
            )}

            {adError && (
              <div className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {adError}
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>نشر الوحدة الإعلانية</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {sponsors.length === 0 ? (
              <div className="bg-white border border-[#E2E5E9] rounded-xl p-6 text-center space-y-2">
                <div className="text-sm font-semibold text-[#14171A]">
                  إعلانات Google AdSense التلقائية مفعّلة في الموقع
                </div>
                <p className="text-xs text-[#4A525D] leading-relaxed max-w-md mx-auto">
                  تمت إزالة الإعلانات الافتراضية والاعتماد على AdSense (
                  <span className="font-mono" dir="ltr">
                    ca-pub-6905486206670848
                  </span>
                  ). يمكنك إضافة وحدات Ad Slot محددة من النموذج الجانبي متى شئت.
                </p>
              </div>
            ) : (
              sponsors.map((ad) => {
              const isCloud = firestoreSponsorIds.has(ad.id);
              const isActive = ad.active ?? true;
              const typeLabel =
                ad.adType === 'adsense'
                  ? 'AdSense'
                  : ad.adType === 'external_network'
                    ? 'شبكة خارجية'
                    : 'مباشر';
              return (
                <div
                  key={ad.id}
                  className="bg-white border border-[#E2E5E9] rounded-xl p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-[11px] font-mono text-[#4A525D]">
                      {typeLabel} · {ad.placement} · {ad.sponsorName} · {isActive ? 'نشط' : 'متوقف'}
                    </div>
                    <h4 className="text-sm font-semibold text-[#14171A]">{ad.title}</h4>
                    <p className="text-xs text-[#4A525D]">
                      {ad.adType === 'adsense' && ad.adClient
                        ? `${ad.adClient} / ${ad.adSlot}`
                        : ad.description}
                    </p>
                  </div>
                  {isCloud ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAd(ad)}
                        className="px-2.5 py-1.5 border border-[#E2E5E9] rounded-lg text-xs inline-flex items-center gap-1 hover:border-[#1D4ED8] cursor-pointer"
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isActive ? 'إيقاف' : 'تفعيل'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc('sponsors', ad.id)}
                        aria-label="حذف الإعلان"
                        className="p-1.5 border border-[#E2E5E9] rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#4A525D] shrink-0">افتراضي</span>
                  )}
                </div>
              );
            })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SOFTWARE CONTROL */}
      {tab === 'software' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateSoftware}
            className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              إضافة برنامج معماري للتحميل
            </h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-[#4A525D] mb-1">اسم البرنامج</label>
                <input
                  type="text"
                  required
                  value={swName}
                  onChange={(e) => setSwName(e.target.value)}
                  maxLength={100}
                  placeholder="Archicad 28 Edu"
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">الرمز</label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={swMonogram}
                  onChange={(e) => setSwMonogram(e.target.value)}
                  maxLength={4}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الوصف المختصر</label>
              <input
                type="text"
                required
                value={swSubtitle}
                onChange={(e) => setSwSubtitle(e.target.value)}
                maxLength={240}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">التصنيف</label>
                <select
                  value={swCategory}
                  onChange={(e) => setSwCategory(e.target.value as SoftwareApp['category'])}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                >
                  <option value="CAD & 2D">CAD & 2D</option>
                  <option value="BIM">BIM</option>
                  <option value="3D Modeling">3D Modeling</option>
                  <option value="Rendering">Rendering</option>
                  <option value="Urbanism & GIS">Urbanism & GIS</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">الإصدار والحجم</label>
                <input
                  type="text"
                  dir="ltr"
                  value={swSize}
                  onChange={(e) => setSwSize(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">الشركة</label>
                <input
                  type="text"
                  value={swVendor}
                  onChange={(e) => setSwVendor(e.target.value)}
                  placeholder="Graphisoft"
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">نظام التشغيل</label>
                <input
                  type="text"
                  dir="ltr"
                  value={swOs}
                  onChange={(e) => setSwOs(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الترخيص</label>
              <input
                type="text"
                value={swLicense}
                onChange={(e) => setSwLicense(e.target.value)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">رابط التحميل المباشر / الرسمي</label>
              <input
                type="url"
                required
                dir="ltr"
                value={swUrl}
                onChange={(e) => setSwUrl(e.target.value)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">
                رابط شعار البرنامج الخارجي (اختياري — يُجلب تلقائياً من الموقع إن تُرك فارغاً)
              </label>
              <input
                type="url"
                dir="ltr"
                value={swLogoUrl}
                onChange={(e) => setSwLogoUrl(e.target.value)}
                placeholder="https://.../logo.png"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة البرنامج</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {software.map((sw) => (
              <div
                key={sw.id}
                className="bg-white border border-[#E2E5E9] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <SoftwareLogo sw={sw} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#14171A] truncate">{sw.name}</div>
                    <div className="text-xs font-mono text-[#4A525D] truncate">
                      {sw.category} · {sw.version} · {sw.size}
                    </div>
                  </div>
                </div>
                {firestoreSoftwareIds.has(sw.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('software', sw.id)}
                    className="p-2 border border-[#E2E5E9] rounded-lg text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[#4A525D] shrink-0">افتراضي</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EXTERNAL FREE LIBRARIES */}
      {tab === 'libraries' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateExternalLibrary}
            className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              إضافة منصة بلوكات مجانية خارجية
            </h3>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">اسم المنصة / الموقع</label>
              <input
                type="text"
                required
                value={libName}
                onChange={(e) => setLibName(e.target.value)}
                maxLength={100}
                placeholder="مثال: First In Architecture"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الرابط الإلكتروني للمكتبة</label>
              <input
                type="url"
                required
                dir="ltr"
                value={libUrl}
                onChange={(e) => setLibUrl(e.target.value)}
                maxLength={500}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">البرامج المدعومة (مفصولة بفاصلة)</label>
              <input
                type="text"
                required
                dir="ltr"
                value={libTags}
                onChange={(e) => setLibTags(e.target.value)}
                placeholder="AutoCAD, Revit, SketchUp"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">التصنيف</label>
              <input
                type="text"
                required
                value={libCategory}
                onChange={(e) => setLibCategory(e.target.value)}
                maxLength={80}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">وصف المحتوى</label>
              <textarea
                rows={2}
                required
                value={libDesc}
                onChange={(e) => setLibDesc(e.target.value)}
                maxLength={300}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة إلى دليل المكتبات</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {externalLibraries.map((lib) => (
              <div
                key={lib.id}
                className="bg-white border border-[#E2E5E9] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#14171A]">{lib.name}</div>
                  <div className="text-xs font-mono text-[#1D4ED8] truncate" dir="ltr">
                    {lib.url}
                  </div>
                </div>
                {firestoreLibraryIds.has(lib.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('externalLibraries', lib.id)}
                    className="p-2 border border-[#E2E5E9] rounded-lg text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[#4A525D] shrink-0">افتراضي</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: PDFs */}
      {tab === 'pdfs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreatePdf}
            className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3.5 h-fit"
          >
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              إضافة مرجع أو بوستر PDF
            </h3>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">عنوان الملف</label>
              <input
                type="text"
                required
                value={pdfTitle}
                onChange={(e) => setPdfTitle(e.target.value)}
                maxLength={140}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">التصنيف</label>
                <select
                  value={pdfCategory}
                  onChange={(e) => setPdfCategory(e.target.value as PdfCategory)}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
                >
                  <option value="معايير وتصميم">معايير وتصميم</option>
                  <option value="تفاصيل تنفيذية">تفاصيل تنفيذية</option>
                  <option value="بورتفوليو تخرج">بورتفوليو تخرج</option>
                  <option value="دليل برامج">دليل برامج</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#4A525D] mb-1">عدد الصفحات</label>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={pdfPages}
                  onChange={(e) => setPdfPages(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">
                رفع ملف PDF صغير (حتى 320 KB) أو لصق رابط PDF
              </label>
              <input
                type="file"
                accept="application/pdf"
                onChange={handlePdfUpload}
                className="block w-full text-xs text-[#4A525D] mb-2"
              />
              <input
                type="text"
                dir="ltr"
                value={pdfUrl.startsWith('data:') ? 'تم إرفاق ملف PDF مضمّن' : pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="https://... (اختياري)"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">وصف المحتوى</label>
              <textarea
                rows={2}
                required
                value={pdfDesc}
                onChange={(e) => setPdfDesc(e.target.value)}
                maxLength={500}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs resize-none"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة ملف PDF</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {pdfs.map((pdf) => (
              <div
                key={pdf.id}
                className="bg-white border border-[#E2E5E9] rounded-xl p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-bold text-[#14171A]">{pdf.title}</div>
                  <div className="text-xs text-[#4A525D]">
                    {pdf.category} · {pdf.pages} صفحة · {pdf.fileSize}
                  </div>
                </div>
                {firestorePdfIds.has(pdf.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('pdfs', pdf.id)}
                    className="p-2 border border-[#E2E5E9] rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[#4A525D]">افتراضي</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: MODERATION OF POSTERS & BLOCKS */}
      {tab === 'moderation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              البوسترات والمشاريع المنشورة ({projects.length})
            </h3>
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 py-2 border-b border-[#E2E5E9]/60 last:border-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#14171A] truncate">{p.title}</div>
                  <div className="text-[11px] text-[#4A525D]">{p.studentName} · {p.kind}</div>
                </div>
                {firestoreProjectIds.has(p.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('projects', p.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[#4A525D] shrink-0">افتراضي</span>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              البلوكات المنشورة ({blocks.length})
            </h3>
            {blocks.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 py-2 border-b border-[#E2E5E9]/60 last:border-0"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#14171A] truncate">{b.title}</div>
                  <div className="text-[11px] text-[#4A525D]">{b.software} · {b.authorName}</div>
                </div>
                {firestoreBlockIds.has(b.id) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDoc('blocks', b.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-[#4A525D] shrink-0">افتراضي</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

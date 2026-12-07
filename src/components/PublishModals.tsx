import React, { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { BLUEPRINT_LIMITS, sanitizeId } from '../data/catalog.ts';
import type {
  BlockCategory,
  BlockSvgKind,
  DiagramKind,
  PdfCategory,
  ProjectKind,
  SoftwareName,
  StudioProfile,
} from '../types.ts';

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذّر قراءة الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('تنسيق الصورة غير مدعوم'));
      img.onload = () => {
        const maxDim = 960;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas غير متاح'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        if (dataUrl.length > BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
          resolve(canvas.toDataURL('image/jpeg', 0.45));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const PublishProjectModal: React.FC<{
  userUid: string;
  profile: StudioProfile;
  isOfficialVerified?: boolean;
  onClose: () => void;
  onPublished: () => void;
}> = ({ userUid, profile, isOfficialVerified = false, onClose, onPublished }) => {
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<ProjectKind>('بوستر عرض');
  const [studentName, setStudentName] = useState(profile.name);
  const [university, setUniversity] = useState(profile.university);
  const [academicYear, setAcademicYear] = useState(profile.academicYear);
  const [softwareList, setSoftwareList] = useState<string[]>(['Revit', 'AutoCAD']);
  const [concept, setConcept] = useState('');
  const [scale, setScale] = useState('1:100');
  const [area, setArea] = useState('2,400 m²');
  const [diagramKind, setDiagramKind] = useState<DiagramKind>('courtyard_sun');
  const [imageUrl, setImageUrl] = useState('');
  const [pdfUrl, setPdfUrl] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const softwareOptions = ['AutoCAD', 'Revit', 'SketchUp', 'Rhino 3D', 'D5 Render', 'Lumion', 'Blender'];

  const toggleSoftware = (name: string) => {
    setSoftwareList((prev) => {
      if (prev.includes(name)) {
        return prev.length > 1 ? prev.filter((item) => item !== name) : prev;
      }
      if (prev.length >= BLUEPRINT_LIMITS.SOFTWARE_LIST_MAX) return prev;
      return [...prev, name];
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressImageToDataUrl(file);
      if (compressed.length > BLUEPRINT_LIMITS.IMAGE_URL_MAX) {
        setErrorMsg('حجم الصورة كبير جداً، يرجى اختيار صورة أصغر أو استخدام لوحة الرسم التخطيطي.');
        return;
      }
      setImageUrl(compressed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذّر معالجة الصورة');
    }
  };

  const handleProjectPdfChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (file.size > 320 * 1024) {
      setErrorMsg('للملفات أكبر من 320 كيلوبايت يرجى لصق رابط PDF مباشر.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      if (res.length <= BLUEPRINT_LIMITS.PDF_URL_MAX) {
        setPdfUrl(res);
      } else {
        setErrorMsg('ملف PDF يتجاوز الحد المسموح به، استخدم رابطاً خارجياً.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanName = studentName.trim();
    const cleanUniv = university.trim();
    const cleanYear = academicYear.trim();
    const cleanConcept = concept.trim();

    if (cleanTitle.length < BLUEPRINT_LIMITS.TITLE_MIN || cleanTitle.length > BLUEPRINT_LIMITS.TITLE_MAX) {
      setErrorMsg('عنوان المشروع يجب أن يكون بين 3 و 140 حرفاً.');
      return;
    }
    if (cleanName.length < BLUEPRINT_LIMITS.NAME_MIN || cleanUniv.length < 2) {
      setErrorMsg('يرجى إدخال اسم الطالب والجامعة بشكل صحيح.');
      return;
    }
    if (cleanConcept.length < BLUEPRINT_LIMITS.CONCEPT_MIN || cleanConcept.length > BLUEPRINT_LIMITS.CONCEPT_MAX) {
      setErrorMsg('وصف الفكرة المعمارية يجب أن يكون بين 10 و 800 حرف.');
      return;
    }

    setSaving(true);
    const projectId = sanitizeId('prj');
    const path = `projects/${projectId}`;

    try {
      await setDoc(doc(db, 'projects', projectId), {
        id: projectId,
        title: cleanTitle,
        kind,
        studentName: cleanName.slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        university: cleanUniv.slice(0, BLUEPRINT_LIMITS.UNIVERSITY_MAX),
        academicYear: cleanYear.slice(0, BLUEPRINT_LIMITS.YEAR_MAX),
        softwareUsed: softwareList.slice(0, BLUEPRINT_LIMITS.SOFTWARE_LIST_MAX),
        concept: cleanConcept,
        imageUrl,
        ...(pdfUrl.trim() ? { pdfUrl: pdfUrl.trim().slice(0, BLUEPRINT_LIMITS.PDF_URL_MAX) } : {}),
        ...(imageUrl ? {} : { diagramKind }),
        scale: scale.trim().slice(0, 24) || '1:100',
        area: area.trim().slice(0, 32) || '1,000 m²',
        authorId: userUid,
        authorVerified: isOfficialVerified,
        visibility: 'public',
        likesCount: 0,
        bookmarksCount: 0,
        commentsCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onPublished();
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="نشر مشروع أو بوستر معماري"
      className="fixed inset-0 z-50 bg-[#14171A]/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E5E9] mb-6">
          <div>
            <h2 className="text-lg font-bold text-[#14171A]">نشر مشروع أو بوستر جديد</h2>
            <p className="text-xs text-[#4A525D] mt-0.5">
              يظهر المشروع فوراً لجميع الطلبة المتصلين بالمنصة لتبادل الأفكار والنقد البنّاء.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-[#4A525D] hover:bg-[#F8F9FA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">عنوان المشروع</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.TITLE_MAX}
                placeholder="مثال: متحف التراث الحضري — مشروع السنة الرابعة"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">نوع العرض</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ProjectKind)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
              >
                <option value="بوستر عرض">بوستر عرض</option>
                <option value="مشروع ستوديو">مشروع ستوديو</option>
                <option value="فكرة تصميمية">فكرة تصميمية</option>
                <option value="مقطع وتفاصيل">مقطع وتفاصيل</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">المستوى الأكاديمي</label>
              <input
                type="text"
                required
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.YEAR_MAX}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">اسم الطالب</label>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">الجامعة / الكلية</label>
              <input
                type="text"
                required
                value={university}
                onChange={(e) => setUniversity(e.target.value)}
                maxLength={BLUEPRINT_LIMITS.UNIVERSITY_MAX}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">مقياس الرسم</label>
              <input
                type="text"
                value={scale}
                onChange={(e) => setScale(e.target.value)}
                maxLength={24}
                dir="ltr"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">المساحة التقديرية</label>
              <input
                type="text"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                maxLength={32}
                dir="ltr"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">البرامج المستخدمة</label>
            <div className="flex flex-wrap gap-2">
              {softwareOptions.map((sw) => {
                const active = softwareList.includes(sw);
                return (
                  <button
                    key={sw}
                    type="button"
                    onClick={() => toggleSoftware(sw)}
                    className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                        : 'bg-[#F8F9FA] text-[#4A525D] border-[#E2E5E9] hover:border-[#1D4ED8]'
                    }`}
                  >
                    {sw}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">الفكرة المعمارية (Concept)</label>
            <textarea
              rows={3}
              required
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.CONCEPT_MAX}
              placeholder="اشرح باختصار فكرة التشكيل الكتلي، الإضاءة الطبيعية، والعلاقة مع الموقع..."
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8] focus:bg-white resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">
                إرفاق صورة البوستر (اختياري)
              </label>
              <label className="flex items-center justify-center gap-2 border border-dashed border-[#E2E5E9] rounded-lg px-4 py-3 text-xs text-[#4A525D] hover:border-[#1D4ED8] cursor-pointer bg-[#F8F9FA]">
                <Upload className="w-4 h-4 text-[#1D4ED8]" />
                <span>{imageUrl ? 'تم تجهيز صورة البوستر' : 'اختر صورة JPG / PNG'}</span>
                <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              </label>
            </div>

            {!imageUrl && (
              <div>
                <label className="block text-xs font-medium text-[#14171A] mb-1.5">
                  أو اختر مخطط رسم بديل
                </label>
                <select
                  value={diagramKind}
                  onChange={(e) => setDiagramKind(e.target.value as DiagramKind)}
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
                >
                  <option value="courtyard_sun">دراسة فناء وإضاءة شمسية</option>
                  <option value="parametric_shell">قشرة بارامترية ومقطع</option>
                  <option value="pavilion_grid">شبكة جناح معماري</option>
                  <option value="urban_axon">تحليل كتلي حضري</option>
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">
                إرفاق بوستر أو كتيب PDF (اختياري)
              </label>
              <label className="flex items-center justify-center gap-2 border border-dashed border-[#E2E5E9] rounded-lg px-4 py-2.5 text-xs text-[#4A525D] hover:border-[#1D4ED8] cursor-pointer bg-[#F8F9FA]">
                <Upload className="w-4 h-4 text-[#1D4ED8]" />
                <span>{pdfUrl.startsWith('data:') ? 'تم إرفاق ملف PDF' : 'رفع ملف PDF (<= 320 KB)'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleProjectPdfChange}
                  className="hidden"
                />
              </label>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">
                أو رابط ملف PDF خارجي (اختياري)
              </label>
              <input
                type="url"
                dir="ltr"
                value={pdfUrl.startsWith('data:') ? '' : pdfUrl}
                onChange={(e) => setPdfUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-xs font-mono"
              />
            </div>
          </div>

          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E5E9]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#4A525D] hover:text-[#14171A] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-medium rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'جارٍ النشر...' : 'نشر في المعرض'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const PublishBlockModal: React.FC<{
  userUid: string;
  profile: StudioProfile;
  isOfficialVerified?: boolean;
  onClose: () => void;
  onPublished: () => void;
}> = ({ userUid, profile, isOfficialVerified = false, onClose, onPublished }) => {
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [software, setSoftware] = useState<SoftwareName>('AutoCAD');
  const [category, setCategory] = useState<BlockCategory>('أثاث');
  const [scale, setScale] = useState('1:50');
  const [svgKind, setSvgKind] = useState<BlockSvgKind>('desk_studio');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanTitle = title.trim();
    const cleanTitleEn = titleEn.trim();
    if (cleanTitle.length < 3 || cleanTitleEn.length < 3) {
      setErrorMsg('يرجى إدخال اسم البلوك بالعربية والإنجليزية (3 أحرف على الأقل).');
      return;
    }

    const format =
      software === 'AutoCAD'
        ? 'DWG / DXF'
        : software === 'Revit'
          ? 'RFA / DXF'
          : software === 'Rhino 3D'
            ? '3DM / OBJ'
            : 'SKP / OBJ';

    setSaving(true);
    const blockId = sanitizeId('blk');
    const path = `blocks/${blockId}`;

    try {
      await setDoc(doc(db, 'blocks', blockId), {
        id: blockId,
        title: cleanTitle.slice(0, BLUEPRINT_LIMITS.BLOCK_TITLE_MAX),
        titleEn: cleanTitleEn.slice(0, BLUEPRINT_LIMITS.BLOCK_TITLE_MAX),
        software,
        category,
        format,
        scale: scale.trim().slice(0, 24) || '1:50',
        fileSize: '1.6 MB',
        svgKind,
        authorName: profile.name.slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        university: profile.university.slice(0, BLUEPRINT_LIMITS.UNIVERSITY_MAX),
        authorId: userUid,
        authorVerified: isOfficialVerified,
        visibility: 'public',
        downloadsCount: 0,
        likesCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onPublished();
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إضافة بلوك للمكتبة"
      className="fixed inset-0 z-50 bg-[#14171A]/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-2xl w-full max-w-lg p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E5E9] mb-5">
          <h2 className="text-lg font-bold text-[#14171A]">مشاركة بلوك في المكتبة</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-[#4A525D] hover:bg-[#F8F9FA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">اسم البلوك (عربي)</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BLOCK_TITLE_MAX}
              placeholder="مثال: طاولة اجتماعات دائرية مع 8 كراسي"
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">الاسم التقني للملف (English)</label>
            <input
              type="text"
              required
              dir="ltr"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              maxLength={BLUEPRINT_LIMITS.BLOCK_TITLE_MAX}
              placeholder="Conference_Table_8_Seats"
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">البرنامج</label>
              <select
                value={software}
                onChange={(e) => setSoftware(e.target.value as SoftwareName)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm"
              >
                <option value="AutoCAD">AutoCAD</option>
                <option value="Revit">Revit</option>
                <option value="SketchUp">SketchUp</option>
                <option value="Rhino 3D">Rhino 3D</option>
                <option value="3ds Max">3ds Max</option>
                <option value="Lumion">Lumion</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BlockCategory)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm"
              >
                <option value="أثاث">أثاث</option>
                <option value="لاندسكيب">لاندسكيب</option>
                <option value="أشخاص ومركبات">أشخاص ومركبات</option>
                <option value="إنشائي وتفاصيل">إنشائي وتفاصيل</option>
                <option value="صحية وإضاءة">صحية وإضاءة</option>
                <option value="كتل حضرية">كتل حضرية</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">نوع المعاينة الهندسية</label>
              <select
                value={svgKind}
                onChange={(e) => setSvgKind(e.target.value as BlockSvgKind)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm"
              >
                <option value="desk_studio">مكتب وطاولة مرسم</option>
                <option value="sofa_set">مفروشات وجلوس</option>
                <option value="spiral_stair">درج حلزوني</option>
                <option value="curtain_wall">تفصيل واجهة زجاجية</option>
                <option value="palm_tree">أشجار ونباتات</option>
                <option value="car_plan">مركبة وموقف</option>
                <option value="truss_roof">جملون إنشائي</option>
                <option value="urban_mass">كتل حضرية</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">المقياس</label>
              <input
                type="text"
                dir="ltr"
                value={scale}
                onChange={(e) => setScale(e.target.value)}
                maxLength={24}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>

          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E5E9]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-[#4A525D] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-medium rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جارٍ الإضافة...' : 'إضافة للمكتبة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const PublishPdfModal: React.FC<{
  userUid: string;
  profile: StudioProfile;
  isOfficialVerified?: boolean;
  onClose: () => void;
  onPublished: () => void;
}> = ({ userUid, profile, isOfficialVerified = false, onClose, onPublished }) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PdfCategory>('بورتفوليو تخرج');
  const [pages, setPages] = useState(12);
  const [fileSize, setFileSize] = useState('2.4 MB');
  const [pdfUrl, setPdfUrl] = useState('');
  const [description, setDescription] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    if (file.size > 320 * 1024) {
      setErrorMsg('للملفات أكبر من 320 كيلوبايت، يرجى إدخال رابط PDF مباشر.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      if (res.length <= BLUEPRINT_LIMITS.PDF_URL_MAX) {
        setPdfUrl(res);
        setFileSize(`${Math.max(1, Math.round(file.size / 1024))} KB`);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (title.trim().length < 3 || description.trim().length < 5) {
      setErrorMsg('يرجى إدخال عنوان الملف ووصف مختصر.');
      return;
    }

    setSaving(true);
    const id = sanitizeId('pdf');
    try {
      await setDoc(doc(db, 'pdfs', id), {
        id,
        title: title.trim().slice(0, 140),
        category,
        authorName: profile.name.slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        university: profile.university.slice(0, BLUEPRINT_LIMITS.UNIVERSITY_MAX),
        pages: Math.max(1, Math.min(2000, Number(pages) || 1)),
        fileSize: fileSize.trim().slice(0, 24) || '1.5 MB',
        pdfUrl:
          pdfUrl.trim() ||
          `/api/download/pdf/${id}?title=${encodeURIComponent(title)}&category=${encodeURIComponent(category)}`,
        description: description.trim().slice(0, 500),
        downloadsCount: 0,
        visibility: 'public',
        authorId: userUid,
        authorVerified: isOfficialVerified,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      onPublished();
      onClose();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `pdfs/${id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إضافة ملف PDF معماري"
      className="fixed inset-0 z-50 bg-[#14171A]/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-2xl w-full max-w-lg p-6 md:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4 border-b border-[#E2E5E9] mb-5">
          <h2 className="text-lg font-bold text-[#14171A]">مشاركة ملف PDF معماري</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-[#4A525D] hover:bg-[#F8F9FA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">عنوان الملف</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              placeholder="مثال: بورتفوليو مشروع التخرج الكامل — PDF"
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as PdfCategory)}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm"
              >
                <option value="بورتفوليو تخرج">بورتفوليو تخرج</option>
                <option value="معايير وتصميم">معايير وتصميم</option>
                <option value="تفاصيل تنفيذية">تفاصيل تنفيذية</option>
                <option value="دليل برامج">دليل برامج</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#14171A] mb-1.5">عدد الصفحات</label>
              <input
                type="number"
                min={1}
                max={2000}
                value={pages}
                onChange={(e) => setPages(Number(e.target.value))}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">رفع ملف PDF أو لصق رابط</label>
            <input type="file" accept="application/pdf" onChange={handleFile} className="block w-full text-xs mb-2" />
            <input
              type="url"
              dir="ltr"
              value={pdfUrl.startsWith('data:') ? '' : pdfUrl}
              onChange={(e) => setPdfUrl(e.target.value)}
              placeholder="https://..."
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#14171A] mb-1.5">وصف مختصر</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm resize-none"
            />
          </div>

          {errorMsg && <p className="text-xs text-red-600">{errorMsg}</p>}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E2E5E9]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-[#4A525D] cursor-pointer">
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#1D4ED8] text-white text-sm font-medium rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'جارٍ النشر...' : 'نشر الملف'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


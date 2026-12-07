import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Check,
  LogIn,
  LogOut,
  Save,
  Settings,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { BLUEPRINT_LIMITS } from '../data/catalog.ts';
import { VerifiedBadge } from './VerifiedBadge.tsx';
import type { PublicArchitect, StudentProject, StudioProfile } from '../types.ts';

interface ProfileSettingsViewProps {
  user: User | null;
  profile: StudioProfile;
  isOfficialVerified: boolean;
  architects: PublicArchitect[];
  followingIds: Set<string>;
  bookmarkedProjects: StudentProject[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveProfile: (next: StudioProfile) => Promise<void>;
  onDeleteAccount: () => Promise<void>;
  onToggleFollow: (targetUid: string, targetName?: string) => Promise<void>;
  onOpenProject: (project: StudentProject) => void;
}

type ProfileTab = 'info' | 'network' | 'security';

export const ProfileSettingsView: React.FC<ProfileSettingsViewProps> = ({
  user,
  profile,
  isOfficialVerified,
  architects,
  followingIds,
  bookmarkedProjects,
  onSignIn,
  onSignOut,
  onSaveProfile,
  onDeleteAccount,
  onToggleFollow,
  onOpenProject,
}) => {
  const [tab, setTab] = useState<ProfileTab>('info');
  const [draft, setDraft] = useState<StudioProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteConfirmWord, setDeleteConfirmWord] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice('');
    try {
      await onSaveProfile(draft);
      setSavedNotice('تم حفظ تحديثات الملف الشخصي بنجاح.');
      setTimeout(() => setSavedNotice(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirmWord.trim() !== 'حذف') {
      setDeleteError('يرجى كتابة كلمة "حذف" لتأكيد حذف الحساب نهائياً.');
      return;
    }
    setDeleteError('');
    setDeleting(true);
    try {
      await onDeleteAccount();
      setConfirmDeleteOpen(false);
      setDeleteConfirmWord('');
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'تعذّر إتمام حذف الحساب. تأكد من إعادة تسجيل الدخول ثم حاول مجدداً.'
      );
    } finally {
      setDeleting(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-[#E2E5E9] rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#1D4ED8]/10 text-[#1D4ED8] flex items-center justify-center mx-auto">
          <Settings className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-bold text-[#14171A]">الإعدادات والملف الشخصي</h1>
        <p className="text-sm text-[#4A525D] leading-relaxed">
          سجّل دخولك بحساب Google لتعديل معلوماتك الأكاديمية، متابعة زملائك المعماريين، حفظ
          المشاريع المرجعية، أو إدارة وحذف حسابك في أي وقت.
        </p>
        <button
          type="button"
          onClick={() => void onSignIn()}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
        >
          <LogIn className="w-4 h-4" />
          <span>تسجيل الدخول بحساب Google</span>
        </button>
      </div>
    );
  }

  const verifiedFlag = isOfficialVerified || Boolean(profile.verified);
  const initialLetter = (profile.name || 'م').trim().charAt(0).toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header Identity Card */}
      <section className="bg-white border border-[#E2E5E9] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#14171A] text-white font-bold text-xl flex items-center justify-center shrink-0">
            {initialLetter}
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#14171A]">{profile.name}</h1>
              {verifiedFlag && <VerifiedBadge size="md" showLabel />}
            </div>
            <div className="text-xs text-[#4A525D]">
              {profile.university} · {profile.academicYear}
              {profile.specialty ? ` · ${profile.specialty}` : ''}
            </div>
            {user.email && (
              <div className="text-[11px] font-mono text-[#4A525D]" dir="ltr">
                {user.email}
              </div>
            )}
            {profile.bio && (
              <p className="text-xs text-[#14171A] pt-1 max-w-xl leading-relaxed">
                {profile.bio}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <div className="flex items-center gap-5 px-4 py-2.5 bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl">
            <div className="text-center">
              <div className="text-base font-bold font-mono tabular-nums text-[#14171A]">
                {profile.followersCount ?? 0}
              </div>
              <div className="text-[11px] text-[#4A525D]">متابِعون</div>
            </div>
            <div className="w-px h-7 bg-[#E2E5E9]" />
            <div className="text-center">
              <div className="text-base font-bold font-mono tabular-nums text-[#1D4ED8]">
                {followingIds.size}
              </div>
              <div className="text-[11px] text-[#4A525D]">تتابِع</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#E2E5E9] hover:border-[#14171A] rounded-lg text-xs font-medium text-[#14171A] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </section>

      {/* Sub-Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto w-fit max-w-full">
        {[
          { id: 'info', label: 'تعديل المعلومات الشخصية', icon: Settings },
          { id: 'network', label: `المتابَعة والمحفوظات (${architects.length})`, icon: Users },
          { id: 'security', label: 'إدارة الحساب وحذفه', icon: AlertTriangle },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ProfileTab)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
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

      {/* TAB 1: EDIT PROFILE */}
      {tab === 'info' && (
        <form
          onSubmit={handleSubmitProfile}
          className="bg-white border border-[#E2E5E9] rounded-xl p-6 max-w-2xl space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E2E5E9] pb-3">
            <h2 className="text-sm font-bold text-[#14171A]">تحديث بيانات الاستوديو</h2>
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                <Check className="w-3.5 h-3.5" />
                <span>{savedNotice}</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الاسم الكامل</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.NAME_MAX}
                value={draft.name}
                onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الجامعة أو الكلية</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.UNIVERSITY_MAX}
                value={draft.university}
                onChange={(e) => setDraft((d) => ({ ...d, university: e.target.value }))}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#4A525D] mb-1">السنة / المستوى الدراسي</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={BLUEPRINT_LIMITS.YEAR_MAX}
                value={draft.academicYear}
                onChange={(e) => setDraft((d) => ({ ...d, academicYear: e.target.value }))}
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs text-[#4A525D] mb-1">الاهتمام المعماري</label>
              <input
                type="text"
                maxLength={80}
                value={draft.specialty || ''}
                onChange={(e) => setDraft((d) => ({ ...d, specialty: e.target.value }))}
                placeholder="مثال: BIM، التصميم البيئي، الإظهار الثلاثي"
                className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#4A525D] mb-1">نبذة مختصرة</label>
            <textarea
              rows={3}
              maxLength={240}
              value={draft.bio || ''}
              onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
              placeholder="اكتب نبذة قصيرة عن مشاريعك أو البرامج التي تتقنها..."
              className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3 py-2 text-xs resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </form>
      )}

      {/* TAB 2: FOLLOW NETWORK & BOOKMARKS */}
      {tab === 'network' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9]">
              طلبة ومعماريون في المنصة ({architects.length})
            </h2>

            {architects.length === 0 ? (
              <p className="text-xs text-[#4A525D] py-4">
                لا يوجد حسابات إضافية مسجّلة بعد. يمكنك متابعة أصحاب المشاريع من معرض الأعمال مباشرة.
              </p>
            ) : (
              <div className="space-y-3">
                {architects.map((arch) => {
                  const isSelf = arch.uid === user.uid;
                  const isFollowing = followingIds.has(arch.uid);
                  return (
                    <div
                      key={arch.uid}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E5E9] bg-[#F8F9FA]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-semibold text-[#14171A] truncate">
                            {arch.displayName}
                          </span>
                          {arch.verified && <VerifiedBadge size="xs" />}
                        </div>
                        <div className="text-xs text-[#4A525D] truncate">
                          {arch.university} · {arch.academicYear}
                        </div>
                        <div className="text-[11px] font-mono text-[#4A525D] mt-0.5 tabular-nums">
                          {arch.followersCount} متابِع
                          {arch.specialty ? ` · ${arch.specialty}` : ''}
                        </div>
                      </div>

                      {isSelf ? (
                        <span className="text-[11px] text-[#4A525D] shrink-0">حسابك</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void onToggleFollow(arch.uid, arch.displayName)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors shrink-0 cursor-pointer ${
                            isFollowing
                              ? 'bg-[#14171A] text-white border-[#14171A]'
                              : 'bg-white text-[#1D4ED8] border-[#1D4ED8]/40 hover:bg-[#1D4ED8]/5'
                          }`}
                        >
                          {isFollowing ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>متابَع</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-3.5 h-3.5" />
                              <span>متابعة</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E5E9] rounded-xl p-5 space-y-4 h-fit">
            <h2 className="text-sm font-bold text-[#14171A] pb-2 border-b border-[#E2E5E9] flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#1D4ED8]" />
              <span>المشاريع المحفوظة ({bookmarkedProjects.length})</span>
            </h2>
            {bookmarkedProjects.length === 0 ? (
              <p className="text-xs text-[#4A525D] py-3">
                اضغط على أيقونة الحفظ في أي مشروع أو بوستر ليظهر هنا كمرجع سريع.
              </p>
            ) : (
              <div className="space-y-2.5">
                {bookmarkedProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => onOpenProject(proj)}
                    className="w-full text-right p-3 rounded-lg border border-[#E2E5E9] hover:border-[#1D4ED8] bg-[#F8F9FA] transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-[#14171A] truncate">{proj.title}</div>
                    <div className="text-[11px] text-[#4A525D] mt-0.5 truncate">
                      {proj.studentName} · {proj.kind}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ACCOUNT ACTIONS & DELETE ACCOUNT */}
      {tab === 'security' && (
        <div className="max-w-2xl space-y-5">
          <div className="bg-white border border-[#E2E5E9] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-bold text-[#14171A]">تسجيل الخروج من الجلسة</h2>
              <p className="text-xs text-[#4A525D] mt-1">
                يمكنك تسجيل الخروج الآن والعودة في أي وقت عبر حسابك في Google.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-[#E2E5E9] hover:border-[#14171A] rounded-lg text-xs font-medium text-[#14171A] shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>

          <div className="bg-white border border-red-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-red-700">حذف الحساب نهائياً</h2>
                <p className="text-xs text-[#4A525D] mt-1 leading-relaxed">
                  سيتم حذف بيانات ملفك الشخصي وحساب الدخول المرتبط بالمنصة نهائياً ولا يمكن التراجع عن
                  هذا الإجراء.
                </p>
              </div>
            </div>

            {!confirmDeleteOpen ? (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>طلب حذف الحساب</span>
              </button>
            ) : (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-3">
                <p className="text-xs font-medium text-red-800">
                  للتأكيد، اكتب كلمة <span className="font-bold">حذف</span> ثم اضغط على زر التأكيد:
                </p>
                <input
                  type="text"
                  value={deleteConfirmWord}
                  onChange={(e) => setDeleteConfirmWord(e.target.value)}
                  placeholder='اكتب "حذف" هنا'
                  className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs"
                />
                {deleteError && <p className="text-xs text-red-700">{deleteError}</p>}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={deleting}
                    onClick={() => void handleConfirmDelete()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white text-xs font-medium rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{deleting ? 'جارٍ حذف الحساب...' : 'تأكيد حذف الحساب نهائياً'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmDeleteOpen(false);
                      setDeleteConfirmWord('');
                      setDeleteError('');
                    }}
                    className="px-4 py-2 bg-white border border-[#E2E5E9] text-xs font-medium text-[#4A525D] rounded-lg cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

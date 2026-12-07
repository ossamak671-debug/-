import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Download,
  FileText,
  Heart,
  Maximize2,
  MessageSquare,
  Minimize2,
  Send,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import { BLUEPRINT_LIMITS, sanitizeId } from '../data/catalog.ts';
import { ArchitecturalDiagramBoard } from './CadBlockPreview.tsx';
import { VerifiedBadge } from './VerifiedBadge.tsx';
import type { ProjectComment, StudentProject, StudioProfile } from '../types.ts';

interface ProjectLightboxProps {
  project: StudentProject;
  isFirestoreDoc: boolean;
  userUid: string | null;
  profile: StudioProfile;
  isOfficialVerified?: boolean;
  isLiked: boolean;
  isBookmarked: boolean;
  isFollowingAuthor?: boolean;
  onClose: () => void;
  onToggleLike: (project: StudentProject) => Promise<void>;
  onToggleBookmark: (project: StudentProject) => Promise<void>;
  onToggleFollowAuthor?: (authorId: string, authorName: string) => Promise<void>;
  onRequireSignIn: () => void;
}

export const ProjectLightbox: React.FC<ProjectLightboxProps> = ({
  project,
  isFirestoreDoc,
  userUid,
  profile,
  isOfficialVerified = false,
  isLiked,
  isBookmarked,
  isFollowingAuthor = false,
  onClose,
  onToggleLike,
  onToggleBookmark,
  onToggleFollowAuthor,
  onRequireSignIn,
}) => {
  const [zoomed, setZoomed] = useState(false);
  const [comments, setComments] = useState<ProjectComment[]>(project.comments || []);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [commentError, setCommentError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!isFirestoreDoc) {
      setComments(project.comments || []);
      return;
    }

    const commentsPath = `projects/${project.id}/comments`;
    const q = query(
      collection(db, commentsPath),
      where('visibility', '==', 'public'),
      limit(25)
    );

    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const loaded: ProjectComment[] = snap.docs.map((d) => {
          const data = d.data();
          const created =
            typeof data.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString();
          return {
            id: d.id,
            authorId: data.authorId ? String(data.authorId) : undefined,
            authorVerified: Boolean(data.authorVerified),
            authorName: String(data.authorName || 'طالب عمارة'),
            university: String(data.university || 'كلية الهندسة المعمارية'),
            text: String(data.text || ''),
            createdAt: created,
          };
        });
        loaded.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setComments(loaded.length > 0 ? loaded : project.comments || []);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, commentsPath);
      }
    );

    return unsubscribe;
  }, [isFirestoreDoc, project.id, project.comments]);

  const handleDownloadBrief = () => {
    const briefContent = [
      `مِقياس — بطاقة مشروع معماري`,
      `====================================`,
      `العنوان: ${project.title}`,
      `التصنيف: ${project.kind}`,
      `الطالب: ${project.studentName}`,
      `الجامعة: ${project.university}`,
      `السنة الدراسية: ${project.academicYear}`,
      `المقياس: ${project.scale} | المساحة: ${project.area}`,
      `البرامج المستخدمة: ${project.softwareUsed.join(' · ')}`,
      ``,
      `الفكرة المعمارية:`,
      project.concept,
    ].join('\n');

    const blob = new Blob([briefContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.id}_brief.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError('');

    if (!userUid) {
      onRequireSignIn();
      return;
    }

    const trimmed = commentText.trim();
    if (trimmed.length < BLUEPRINT_LIMITS.COMMENT_MIN || trimmed.length > BLUEPRINT_LIMITS.COMMENT_MAX) {
      setCommentError(`يجب أن يكون التعليق بين ${BLUEPRINT_LIMITS.COMMENT_MIN} و ${BLUEPRINT_LIMITS.COMMENT_MAX} حرفاً.`);
      return;
    }

    if (!isFirestoreDoc) {
      setComments((prev) => [
        {
          id: sanitizeId('cmt'),
          authorName: profile.name,
          university: profile.university,
          text: trimmed,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      setCommentText('');
      return;
    }

    setSubmitting(true);
    const commentId = sanitizeId('cmt');
    const commentPath = `projects/${project.id}/comments/${commentId}`;
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'projects', project.id, 'comments', commentId), {
        id: commentId,
        authorId: userUid,
        authorVerified: isOfficialVerified,
        authorName: profile.name.slice(0, BLUEPRINT_LIMITS.NAME_MAX),
        university: profile.university.slice(0, BLUEPRINT_LIMITS.UNIVERSITY_MAX),
        text: trimmed,
        visibility: 'public',
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'projects', project.id), {
        commentsCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setCommentText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, commentPath);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={project.title}
      className="fixed inset-0 z-50 bg-[#14171A]/75 backdrop-blur-xs flex items-center justify-center p-3 md:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white border border-[#E2E5E9] rounded-2xl w-full max-w-6xl max-h-[92vh] overflow-hidden flex flex-col lg:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Right/Primary Poster Canvas */}
        <div className="lg:w-3/5 bg-[#F1F3F5] relative flex items-center justify-center overflow-auto min-h-[320px] lg:min-h-[600px] border-b lg:border-b-0 lg:border-l border-[#E2E5E9]">
          <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              className="px-3 py-1.5 bg-white/95 border border-[#E2E5E9] rounded-lg text-xs font-medium text-[#14171A] hover:border-[#1D4ED8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              {zoomed ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              <span>{zoomed ? 'تصغير المعاينة' : 'تكبير اللوحة'}</span>
            </button>
          </div>

          {project.imageUrl ? (
            <img
              src={project.imageUrl}
              alt={project.title}
              referrerPolicy="no-referrer"
              className={`transition-transform duration-200 ${
                zoomed ? 'w-auto max-w-none scale-125 cursor-zoom-out p-8' : 'max-h-[84vh] w-auto object-contain p-4 cursor-zoom-in'
              }`}
              onClick={() => setZoomed((z) => !z)}
            />
          ) : (
            <div className="w-full h-full min-h-[420px] p-6 flex items-center justify-center">
              <div className="w-full max-w-md aspect-[3/4] border border-[#E2E5E9] rounded-lg overflow-hidden bg-white">
                <ArchitecturalDiagramBoard
                  diagramKind={project.diagramKind}
                  title={project.title}
                  scale={project.scale}
                  area={project.area}
                />
              </div>
            </div>
          )}
        </div>

        {/* Left/Sidebar Project Metadata, Student Info & Critique */}
        <div className="lg:w-2/5 flex flex-col max-h-[55vh] lg:max-h-[92vh] bg-white">
          <div className="px-6 py-4 border-b border-[#E2E5E9] flex items-center justify-between gap-4">
            <div className="text-xs text-[#4A525D] flex items-center gap-2">
              <span>{project.kind}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.scale}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{project.area}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المعاينة"
              className="p-2 rounded-lg text-[#4A525D] hover:text-[#14171A] hover:bg-[#F8F9FA] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[#14171A] leading-snug mb-2">
                {project.title}
              </h2>
              <p className="text-sm text-[#4A525D] leading-relaxed">{project.concept}</p>
            </div>

            {/* Student Attribution */}
            <div className="py-4 border-y border-[#E2E5E9] space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#4A525D]">الطالب المصمّم</span>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-[#14171A] truncate">
                    {project.studentName}
                  </span>
                  {project.authorVerified && <VerifiedBadge size="xs" />}
                  {onToggleFollowAuthor &&
                    (project.authorId || project.studentName) &&
                    project.authorId !== userUid && (
                      <button
                        type="button"
                        onClick={() =>
                          void onToggleFollowAuthor(
                            project.authorId || `author:${project.studentName}`,
                            project.studentName
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer shrink-0 ${
                          isFollowingAuthor
                            ? 'bg-[#14171A] text-white border-[#14171A]'
                            : 'bg-white text-[#1D4ED8] border-[#1D4ED8]/40 hover:bg-[#1D4ED8]/5'
                        }`}
                      >
                        {isFollowingAuthor ? (
                          <>
                            <UserCheck className="w-3 h-3" />
                            <span>متابَع</span>
                          </>
                        ) : (
                          <>
                            <UserPlus className="w-3 h-3" />
                            <span>متابعة</span>
                          </>
                        )}
                      </button>
                    )}
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#4A525D] shrink-0">الجامعة / الكلية</span>
                <span className="text-[#14171A] text-left truncate">{project.university}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#4A525D]">المستوى الأكاديمي</span>
                <span className="text-[#14171A]">{project.academicYear}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[#4A525D] shrink-0">البرامج المستخدمة</span>
                <span className="font-mono text-xs text-[#14171A]" dir="ltr">
                  {project.softwareUsed.join(' · ')}
                </span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleLike(project)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isLiked
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-white text-[#14171A] border-[#E2E5E9] hover:border-[#1D4ED8]'
                }`}
              >
                <Heart className="w-3.5 h-3.5" />
                <span>إعجاب</span>
                <span className="font-mono tabular-nums">
                  ({project.likes + (!isFirestoreDoc && isLiked ? 1 : 0)})
                </span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(project)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  isBookmarked
                    ? 'bg-[#14171A] text-white border-[#14171A]'
                    : 'bg-white text-[#14171A] border-[#E2E5E9] hover:border-[#14171A]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>حفظ كمرجع</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadBrief}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#E2E5E9] bg-[#F8F9FA] text-[#14171A] hover:border-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل البطاقة</span>
              </button>

              {project.pdfUrl && (
                <a
                  href={project.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={project.pdfUrl.startsWith('data:') ? `${project.id}.pdf` : undefined}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border border-[#1D4ED8]/30 bg-[#1D4ED8]/5 text-[#1D4ED8] hover:bg-[#1D4ED8]/10 transition-colors whitespace-nowrap shrink-0"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>فتح ملف PDF</span>
                </a>
              )}
            </div>

            {/* Student Critique Comments */}
            <div className="space-y-4 pt-2">
              <div className="flex items-center justify-between text-sm font-semibold text-[#14171A]">
                <span className="inline-flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#4A525D]" />
                  <span>نقد وملاحظات الطلبة</span>
                </span>
                <span className="font-mono text-xs text-[#4A525D] tabular-nums">
                  {comments.length}
                </span>
              </div>

              <form onSubmit={handleSubmitComment} className="space-y-2">
                <textarea
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  maxLength={BLUEPRINT_LIMITS.COMMENT_MAX}
                  placeholder={
                    userUid
                      ? 'اكتب ملاحظة معمارية بناءة حول الكتلة، المقياس، أو الإخراج...'
                      : 'سجّل الدخول بحساب Google لإضافة نقد معماري...'
                  }
                  className="w-full rounded-lg border border-[#E2E5E9] bg-[#F8F9FA] px-3.5 py-2.5 text-sm text-[#14171A] focus:outline-none focus:border-[#1D4ED8] focus:bg-white resize-none"
                />
                {commentError && <p className="text-xs text-red-600">{commentError}</p>}
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-[#4A525D] tabular-nums">
                    {commentText.length}/{BLUEPRINT_LIMITS.COMMENT_MAX}
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? 'جارٍ الإرسال...' : 'إرسال الملاحظة'}</span>
                  </button>
                </div>
              </form>

              <div className="space-y-3 pt-1">
                {comments.length === 0 ? (
                  <p className="text-xs text-[#4A525D] py-3 border-t border-[#E2E5E9]">
                    لا توجد ملاحظات بعد. كن أول من يشارك رأيه المعماري.
                  </p>
                ) : (
                  comments.map((cmt) => (
                    <div
                      key={cmt.id}
                      className="pt-3 border-t border-[#E2E5E9] text-sm space-y-1"
                    >
                      <div className="flex items-center gap-2 text-xs text-[#4A525D]">
                        <span className="font-semibold text-[#14171A]">{cmt.authorName}</span>
                        {cmt.authorVerified && <VerifiedBadge size="xs" />}
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{cmt.university}</span>
                      </div>
                      <p className="text-sm text-[#14171A] leading-relaxed">{cmt.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

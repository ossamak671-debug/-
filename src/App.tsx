import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  Bookmark,
  Box,
  Check,
  Database,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  MessageSquare,
  Package,
  Plus,
  Search,
  Settings,
  User as UserIcon,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  type DocumentSnapshot,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  deleteFirebaseAuthAccount,
  handleFirestoreError,
  isOfficialAdminEmail,
  OperationType,
  reauthenticateUserPopup,
  signInWithGooglePopup,
  signOutUser,
  testConnection,
} from './lib/firebase.ts';
import {
  BLUEPRINT_LIMITS,
  STARTER_BLOCKS,
  STARTER_EXTERNAL_LIBRARIES,
  STARTER_PDFS,
  STARTER_PROJECTS,
  STARTER_SOFTWARE,
  STARTER_SPONSORS,
} from './data/catalog.ts';
import {
  ArchitecturalDiagramBoard,
  CadBlockPreview,
} from './components/CadBlockPreview.tsx';
import { SponsorSlotCard } from './components/SponsorSlotCard.tsx';
import { ProjectLightbox } from './components/ProjectLightbox.tsx';
import {
  PublishBlockModal,
  PublishPdfModal,
  PublishProjectModal,
} from './components/PublishModals.tsx';
import { AdminConsole } from './components/AdminConsole.tsx';
import { SoftwareLogo } from './components/SoftwareLogo.tsx';
import { VerifiedBadge } from './components/VerifiedBadge.tsx';
import { ProfileSettingsView } from './components/ProfileSettingsView.tsx';
import type {
  AppSectionView,
  BlockItem,
  ExternalLibrary,
  PdfCategory,
  PdfResource,
  ProjectKind,
  PublicArchitect,
  SoftwareApp,
  SoftwareName,
  SponsorSlot,
  StudentProject,
  StudioProfile,
} from './types.ts';

const DEFAULT_PROFILE: StudioProfile = {
  name: 'طالب عمارة',
  university: 'كلية الهندسة المعمارية',
  academicYear: 'السنة الرابعة',
  specialty: '',
  bio: '',
  verified: false,
  followersCount: 0,
  followingCount: 0,
};

export default function App() {
  // Active App Workspace View
  const [activeView, setActiveView] = useState<AppSectionView>('overview');
  const [blocksSubTab, setBlocksSubTab] = useState<'local' | 'external'>('local');

  // Auth & Profile State
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudioProfile>(DEFAULT_PROFILE);
  const [authNotice, setAuthNotice] = useState('');

  // Cloud Collections State
  const [cloudBlocks, setCloudBlocks] = useState<BlockItem[]>([]);
  const [firestoreBlockIds, setFirestoreBlockIds] = useState<Set<string>>(new Set());

  const [cloudProjects, setCloudProjects] = useState<StudentProject[]>([]);
  const [firestoreProjectIds, setFirestoreProjectIds] = useState<Set<string>>(new Set());
  const [lastProjectSnap, setLastProjectSnap] = useState<DocumentSnapshot | null>(null);
  const [hasMoreProjects, setHasMoreProjects] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [cloudSponsors, setCloudSponsors] = useState<SponsorSlot[]>([]);
  const [firestoreSponsorIds, setFirestoreSponsorIds] = useState<Set<string>>(new Set());

  const [cloudSoftware, setCloudSoftware] = useState<SoftwareApp[]>([]);
  const [firestoreSoftwareIds, setFirestoreSoftwareIds] = useState<Set<string>>(new Set());

  const [cloudLibraries, setCloudLibraries] = useState<ExternalLibrary[]>([]);
  const [firestoreLibraryIds, setFirestoreLibraryIds] = useState<Set<string>>(new Set());

  const [cloudPdfs, setCloudPdfs] = useState<PdfResource[]>([]);
  const [firestorePdfIds, setFirestorePdfIds] = useState<Set<string>>(new Set());

  const [architects, setArchitects] = useState<PublicArchitect[]>([]);
  const [firestoreUserIds, setFirestoreUserIds] = useState<Set<string>>(new Set());
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());

  // Admin One-Time Seed State
  const [isSeeded, setIsSeeded] = useState(true);
  const [seedingBusy, setSeedingBusy] = useState(false);

  // User Interactions
  const [likedProjects, setLikedProjects] = useState<Set<string>>(new Set());
  const [bookmarkedProjects, setBookmarkedProjects] = useState<Set<string>>(new Set());
  const [likedBlocks, setLikedBlocks] = useState<Set<string>>(new Set());
  const [localDownloadDelta, setLocalDownloadDelta] = useState<Record<string, number>>({});
  const [downloadedFeedbackId, setDownloadedFeedbackId] = useState<string | null>(null);

  // Filters
  const [blockSearch, setBlockSearch] = useState('');
  const [blockSoftwareFilter, setBlockSoftwareFilter] = useState<'الكل' | SoftwareName>('الكل');
  const [blockCategoryFilter, setBlockCategoryFilter] = useState<string>('الكل');
  const [externalSoftwareFilter, setExternalSoftwareFilter] = useState<string>('الكل');
  const [externalSearch, setExternalSearch] = useState('');
  const [softwareCategoryFilter, setSoftwareCategoryFilter] = useState<string>('الكل');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectKindFilter, setProjectKindFilter] = useState<'الكل' | ProjectKind>('الكل');
  const [pdfCategoryFilter, setPdfCategoryFilter] = useState<'الكل' | PdfCategory>('الكل');
  const [pdfSearch, setPdfSearch] = useState('');

  // Modals
  const [selectedProject, setSelectedProject] = useState<StudentProject | null>(null);
  const [showPublishProject, setShowPublishProject] = useState(false);
  const [showPublishBlock, setShowPublishBlock] = useState(false);
  const [showPublishPdf, setShowPublishPdf] = useState(false);

  const isAdmin = Boolean(user && user.emailVerified && isOfficialAdminEmail(user.email));

  // 1. Auth + User Profile Sync
  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser) {
        const officialAdmin = Boolean(
          firebaseUser.emailVerified && isOfficialAdminEmail(firebaseUser.email)
        );
        const nextDefault: StudioProfile = {
          name: firebaseUser.displayName?.slice(0, BLUEPRINT_LIMITS.NAME_MAX) || 'طالب عمارة',
          university: DEFAULT_PROFILE.university,
          academicYear: DEFAULT_PROFILE.academicYear,
          specialty: '',
          bio: '',
          verified: officialAdmin,
          followersCount: 0,
          followingCount: 0,
        };

        try {
          const userRef = doc(db, 'users', firebaseUser.uid);
          const snap = await getDoc(userRef);
          if (snap.exists()) {
            const data = snap.data();
            const isVerifiedProfile = officialAdmin || Boolean(data.verified);
            const needsPatch =
              firebaseUser.emailVerified &&
              ((officialAdmin && data.verified !== true) || data.visibility !== 'public');
            if (needsPatch) {
              await updateDoc(userRef, {
                ...(officialAdmin ? { verified: true } : {}),
                visibility: 'public',
                updatedAt: serverTimestamp(),
              });
            }
            const loaded: StudioProfile = {
              name: String(data.displayName || nextDefault.name),
              university: String(data.university || nextDefault.university),
              academicYear: String(data.academicYear || nextDefault.academicYear),
              specialty: data.specialty ? String(data.specialty) : '',
              bio: data.bio ? String(data.bio) : '',
              verified: isVerifiedProfile,
              followersCount: Number(data.followersCount || 0),
              followingCount: Number(data.followingCount || 0),
            };
            setProfile(loaded);
          } else {
            setProfile(nextDefault);
            if (firebaseUser.emailVerified) {
              const batch = writeBatch(db);
              batch.set(userRef, {
                uid: firebaseUser.uid,
                displayName: nextDefault.name,
                university: nextDefault.university,
                academicYear: nextDefault.academicYear,
                specialty: '',
                bio: '',
                verified: officialAdmin,
                followersCount: 0,
                followingCount: 0,
                visibility: 'public',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              batch.set(doc(db, 'users', firebaseUser.uid, 'private', 'info'), {
                uid: firebaseUser.uid,
                email: firebaseUser.email || '',
                updatedAt: serverTimestamp(),
              });
              await batch.commit();
            }
          }

          if (officialAdmin) {
            const sentinelSnap = await getDoc(doc(db, 'meta', 'studio_init'));
            setIsSeeded(sentinelSnap.exists());
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        setProfile(DEFAULT_PROFILE);
        setFollowingIds(new Set());
      }
    });
    return unsub;
  }, []);

  // 1b. Live Public Architects Directory + Current User's Following List
  useEffect(() => {
    const usersQ = query(
      collection(db, 'users'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    return onSnapshot(
      usersQ,
      (snap) => {
        const ids = new Set<string>();
        const list: PublicArchitect[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            uid: d.id,
            displayName: String(data.displayName || 'طالب عمارة'),
            university: String(data.university || 'كلية العمارة'),
            academicYear: String(data.academicYear || ''),
            specialty: data.specialty ? String(data.specialty) : undefined,
            bio: data.bio ? String(data.bio) : undefined,
            verified: Boolean(data.verified),
            followersCount: Number(data.followersCount || 0),
            followingCount: Number(data.followingCount || 0),
          };
        });
        list.sort((a, b) => {
          if (Boolean(b.verified) !== Boolean(a.verified)) return b.verified ? 1 : -1;
          return b.followersCount - a.followersCount;
        });
        setFirestoreUserIds(ids);
        setArchitects(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'users')
    );
  }, []);

  useEffect(() => {
    if (!user) return;
    const followingQ = query(
      collection(db, 'users', user.uid, 'following'),
      where('userId', '==', user.uid),
      limit(100)
    );
    return onSnapshot(
      followingQ,
      (snap) => {
        setFollowingIds((prev) => {
          const next = new Set<string>();
          for (const key of prev) {
            if (key.startsWith('author:')) next.add(key);
          }
          for (const d of snap.docs) next.add(d.id);
          return next;
        });
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `users/${user.uid}/following`)
    );
  }, [user]);

  // 2. Live Firestore Subscription: Blocks
  useEffect(() => {
    const q = query(collection(db, 'blocks'), where('visibility', '==', 'public'), limit(24));
    return onSnapshot(
      q,
      (snap) => {
        const ids = new Set<string>();
        const parsed: BlockItem[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            titleEn: String(data.titleEn || ''),
            software: (data.software as SoftwareName) || 'AutoCAD',
            category: data.category || 'أثاث',
            format: String(data.format || 'DWG / DXF'),
            scale: String(data.scale || '1:50'),
            fileSize: String(data.fileSize || '1.5 MB'),
            svgKind: data.svgKind || 'desk_studio',
            authorName: String(data.authorName || 'طالب'),
            university: String(data.university || ''),
            authorId: data.authorId ? String(data.authorId) : undefined,
            authorVerified: Boolean(data.authorVerified),
            downloads: Number(data.downloadsCount || 0),
            likes: Number(data.likesCount || 0),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          };
        });
        parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setFirestoreBlockIds(ids);
        setCloudBlocks(parsed);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'blocks')
    );
  }, []);

  // 3. Live Firestore Subscription: Student Projects (Cursor Paginated)
  useEffect(() => {
    const q = query(collection(db, 'projects'), where('visibility', '==', 'public'), limit(12));
    return onSnapshot(
      q,
      (snap) => {
        const ids = new Set<string>();
        const parsed: StudentProject[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            kind: (data.kind as ProjectKind) || 'بوستر عرض',
            studentName: String(data.studentName || ''),
            university: String(data.university || ''),
            academicYear: String(data.academicYear || ''),
            authorId: data.authorId ? String(data.authorId) : undefined,
            authorVerified: Boolean(data.authorVerified),
            softwareUsed: Array.isArray(data.softwareUsed) ? data.softwareUsed.map(String) : ['AutoCAD'],
            concept: String(data.concept || ''),
            imageUrl: String(data.imageUrl || ''),
            pdfUrl: data.pdfUrl ? String(data.pdfUrl) : undefined,
            diagramKind: data.diagramKind,
            scale: String(data.scale || '1:100'),
            area: String(data.area || '1,000 m²'),
            likes: Number(data.likesCount || 0),
            bookmarks: Number(data.bookmarksCount || 0),
            comments: [],
            commentsCount: Number(data.commentsCount || 0),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          };
        });
        parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setFirestoreProjectIds(ids);
        setCloudProjects(parsed);
        setLastProjectSnap(snap.docs[snap.docs.length - 1] ?? null);
        setHasMoreProjects(snap.docs.length === 12);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'projects')
    );
  }, []);

  // 4. Live Firestore Subscriptions: Sponsors, Software, External Libraries, PDFs
  useEffect(() => {
    const sponsorsQ = isAdmin
      ? query(collection(db, 'sponsors'), where('visibility', '==', 'public'), limit(20))
      : query(collection(db, 'sponsors'), where('active', '==', true), limit(10));

    return onSnapshot(
      sponsorsQ,
      (snap) => {
        const ids = new Set<string>();
        const parsed: SponsorSlot[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            adType:
              data.adType === 'adsense' || data.adType === 'external_network'
                ? data.adType
                : 'direct',
            placement: data.placement || 'blocks-inline',
            sponsorName: String(data.sponsorName || ''),
            title: String(data.title || ''),
            description: String(data.description || ''),
            ctaLabel: String(data.ctaLabel || 'تصفح'),
            ctaUrl: String(data.ctaUrl || '#'),
            imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
            offerCode: data.offerCode ? String(data.offerCode) : undefined,
            adClient: data.adClient ? String(data.adClient) : undefined,
            adSlot: data.adSlot ? String(data.adSlot) : undefined,
            adFormat:
              data.adFormat === 'horizontal' || data.adFormat === 'rectangle'
                ? data.adFormat
                : 'auto',
            embedUrl: data.embedUrl ? String(data.embedUrl) : undefined,
            active: Boolean(data.active),
          };
        });
        setFirestoreSponsorIds(ids);
        setCloudSponsors(parsed);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'sponsors')
    );
  }, [isAdmin]);

  useEffect(() => {
    const q = query(collection(db, 'software'), where('visibility', '==', 'public'), limit(20));
    return onSnapshot(
      q,
      (snap) => {
        const ids = new Set<string>();
        const parsed: SoftwareApp[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            subtitle: String(data.subtitle || ''),
            vendor: String(data.vendor || ''),
            version: String(data.version || ''),
            size: String(data.size || ''),
            os: String(data.os || ''),
            license: String(data.license || ''),
            category: data.category || 'CAD & 2D',
            requirements: {
              ram: String(data.ram || '16 GB RAM'),
              gpu: String(data.gpu || '4 GB VRAM'),
              storage: String(data.storage || '10 GB SSD'),
            },
            highlights: Array.isArray(data.highlights) ? data.highlights.map(String) : [],
            officialUrl: String(data.officialUrl || ''),
            directPackageFile: String(data.directPackageFile || `${d.id}.txt`),
            downloads: Number(data.downloadsCount || 0),
            monogram: String(data.monogram || 'AR'),
            logoUrl: data.logoUrl ? String(data.logoUrl) : undefined,
          };
        });
        setFirestoreSoftwareIds(ids);
        setCloudSoftware(parsed);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'software')
    );
  }, []);

  useEffect(() => {
    const q = query(
      collection(db, 'externalLibraries'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    return onSnapshot(
      q,
      (snap) => {
        const ids = new Set<string>();
        const parsed: ExternalLibrary[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name || ''),
            url: String(data.url || ''),
            softwareTags: Array.isArray(data.softwareTags) ? data.softwareTags.map(String) : ['AutoCAD'],
            category: String(data.category || ''),
            description: String(data.description || ''),
            isFree: Boolean(data.isFree),
          };
        });
        setFirestoreLibraryIds(ids);
        setCloudLibraries(parsed);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'externalLibraries')
    );
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'pdfs'), where('visibility', '==', 'public'), limit(24));
    return onSnapshot(
      q,
      (snap) => {
        const ids = new Set<string>();
        const parsed: PdfResource[] = snap.docs.map((d) => {
          ids.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            category: (data.category as PdfCategory) || 'معايير وتصميم',
            authorName: String(data.authorName || ''),
            university: String(data.university || ''),
            authorId: data.authorId ? String(data.authorId) : undefined,
            authorVerified: Boolean(data.authorVerified),
            pages: Number(data.pages || 1),
            fileSize: String(data.fileSize || '1 MB'),
            pdfUrl: String(data.pdfUrl || ''),
            description: String(data.description || ''),
            downloads: Number(data.downloadsCount || 0),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          };
        });
        parsed.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setFirestorePdfIds(ids);
        setCloudPdfs(parsed);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'pdfs')
    );
  }, []);

  // Merged Collections (Cloud + Starter Fallback)
  const allBlocks = useMemo(() => {
    const map = new Map<string, BlockItem>();
    for (const b of cloudBlocks) map.set(b.id, b);
    for (const s of STARTER_BLOCKS) if (!map.has(s.id)) map.set(s.id, s);
    return Array.from(map.values());
  }, [cloudBlocks]);

  const allProjects = useMemo(() => {
    const map = new Map<string, StudentProject>();
    for (const p of cloudProjects) map.set(p.id, p);
    for (const s of STARTER_PROJECTS) if (!map.has(s.id)) map.set(s.id, s);
    return Array.from(map.values());
  }, [cloudProjects]);

  const allSoftware = useMemo(() => {
    const map = new Map<string, SoftwareApp>();
    for (const s of cloudSoftware) map.set(s.id, s);
    for (const s of STARTER_SOFTWARE) if (!map.has(s.id)) map.set(s.id, s);
    return Array.from(map.values());
  }, [cloudSoftware]);

  const allSponsors = useMemo(() => {
    const map = new Map<string, SponsorSlot>();
    for (const s of cloudSponsors) map.set(s.id, s);
    for (const s of STARTER_SPONSORS) if (!map.has(s.id)) map.set(s.id, s);
    return Array.from(map.values());
  }, [cloudSponsors]);

  const activeSponsors = useMemo(
    () => allSponsors.filter((s) => s.active !== false),
    [allSponsors]
  );

  const allExternalLibraries = useMemo(() => {
    const map = new Map<string, ExternalLibrary>();
    for (const l of cloudLibraries) map.set(l.id, l);
    for (const l of STARTER_EXTERNAL_LIBRARIES) if (!map.has(l.id)) map.set(l.id, l);
    return Array.from(map.values());
  }, [cloudLibraries]);

  const allPdfs = useMemo(() => {
    const map = new Map<string, PdfResource>();
    for (const p of cloudPdfs) map.set(p.id, p);
    for (const p of STARTER_PDFS) if (!map.has(p.id)) map.set(p.id, p);
    return Array.from(map.values());
  }, [cloudPdfs]);

  // Filtered Views
  const filteredBlocks = useMemo(() => {
    return allBlocks.filter((b) => {
      const matchSoftware = blockSoftwareFilter === 'الكل' || b.software === blockSoftwareFilter;
      const matchCat = blockCategoryFilter === 'الكل' || b.category === blockCategoryFilter;
      const q = blockSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.titleEn.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q);
      return matchSoftware && matchCat && matchSearch;
    });
  }, [allBlocks, blockSoftwareFilter, blockCategoryFilter, blockSearch]);

  const filteredExternalLibraries = useMemo(() => {
    return allExternalLibraries.filter((lib) => {
      const matchSw =
        externalSoftwareFilter === 'الكل' || lib.softwareTags.includes(externalSoftwareFilter);
      const q = externalSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        lib.name.toLowerCase().includes(q) ||
        lib.category.toLowerCase().includes(q) ||
        lib.description.toLowerCase().includes(q);
      return matchSw && matchSearch;
    });
  }, [allExternalLibraries, externalSoftwareFilter, externalSearch]);

  const filteredSoftware = useMemo(() => {
    if (softwareCategoryFilter === 'الكل') return allSoftware;
    return allSoftware.filter((s) => s.category === softwareCategoryFilter);
  }, [allSoftware, softwareCategoryFilter]);

  const filteredProjects = useMemo(() => {
    return allProjects.filter((p) => {
      const matchKind = projectKindFilter === 'الكل' || p.kind === projectKindFilter;
      const q = projectSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.studentName.toLowerCase().includes(q) ||
        p.university.toLowerCase().includes(q) ||
        p.concept.toLowerCase().includes(q);
      return matchKind && matchSearch;
    });
  }, [allProjects, projectKindFilter, projectSearch]);

  const filteredPdfs = useMemo(() => {
    return allPdfs.filter((pdf) => {
      const matchCat = pdfCategoryFilter === 'الكل' || pdf.category === pdfCategoryFilter;
      const q = pdfSearch.trim().toLowerCase();
      const matchSearch =
        !q ||
        pdf.title.toLowerCase().includes(q) ||
        pdf.description.toLowerCase().includes(q) ||
        pdf.authorName.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [allPdfs, pdfCategoryFilter, pdfSearch]);

  const activeLightboxProject = useMemo(() => {
    if (!selectedProject) return null;
    return allProjects.find((p) => p.id === selectedProject.id) ?? selectedProject;
  }, [allProjects, selectedProject]);

  const totalDownloads = useMemo(() => {
    const blockSum = allBlocks.reduce((acc, b) => acc + b.downloads + (localDownloadDelta[b.id] || 0), 0);
    const swSum = allSoftware.reduce((acc, s) => acc + s.downloads + (localDownloadDelta[s.id] || 0), 0);
    const pdfSum = allPdfs.reduce((acc, p) => acc + p.downloads + (localDownloadDelta[p.id] || 0), 0);
    return blockSum + swSum + pdfSum;
  }, [allBlocks, allSoftware, allPdfs, localDownloadDelta]);

  // Handlers
  const handleSignIn = async () => {
    setAuthNotice('');
    try {
      await signInWithGooglePopup();
    } catch (error) {
      setAuthNotice(error instanceof Error ? error.message : 'تعذّر تسجيل الدخول');
    }
  };

  const persistProfileUpdates = async (next: StudioProfile) => {
    if (!user) return;
    const clean: StudioProfile = {
      name: next.name.trim().slice(0, BLUEPRINT_LIMITS.NAME_MAX) || 'طالب عمارة',
      university:
        next.university.trim().slice(0, BLUEPRINT_LIMITS.UNIVERSITY_MAX) || 'كلية العمارة',
      academicYear:
        next.academicYear.trim().slice(0, BLUEPRINT_LIMITS.YEAR_MAX) || 'السنة الرابعة',
      specialty: (next.specialty || '').trim().slice(0, 80),
      bio: (next.bio || '').trim().slice(0, 240),
      verified: isAdmin || Boolean(profile.verified),
      followersCount: profile.followersCount ?? 0,
      followingCount: profile.followingCount ?? 0,
    };
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        displayName: clean.name,
        university: clean.university,
        academicYear: clean.academicYear,
        specialty: clean.specialty || '',
        bio: clean.bio || '',
        verified: isAdmin,
        visibility: 'public',
        updatedAt: serverTimestamp(),
      });
      setProfile(clean);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    const uid = user.uid;
    try {
      await deleteDoc(doc(db, 'users', uid, 'private', 'info'));
    } catch {
      // Ignore if private info doc was already removed
    }
    try {
      await deleteDoc(doc(db, 'users', uid));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
    }

    try {
      await deleteFirebaseAuthAccount(user);
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/requires-recent-login') {
        await reauthenticateUserPopup(user);
        await deleteFirebaseAuthAccount(user);
      } else {
        throw error;
      }
    }

    setUser(null);
    setProfile(DEFAULT_PROFILE);
    setFollowingIds(new Set());
    setActiveView('overview');
  };

  const handleToggleFollow = async (targetUid: string, _targetName?: string) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    if (!targetUid || targetUid === user.uid) return;

    const currentlyFollowing = followingIds.has(targetUid);
    if (!firestoreUserIds.has(targetUid)) {
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (currentlyFollowing) next.delete(targetUid);
        else next.add(targetUid);
        return next;
      });
      return;
    }

    const followPath = `users/${targetUid}/followers/${user.uid}`;
    try {
      const batch = writeBatch(db);
      if (currentlyFollowing) {
        batch.delete(doc(db, 'users', targetUid, 'followers', user.uid));
        batch.delete(doc(db, 'users', user.uid, 'following', targetUid));
        batch.update(doc(db, 'users', targetUid), {
          followersCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', user.uid), {
          followingCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'users', targetUid, 'followers', user.uid), {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'users', user.uid, 'following', targetUid), {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', targetUid), {
          followersCount: increment(1),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'users', user.uid), {
          followingCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setFollowingIds((prev) => {
        const next = new Set(prev);
        if (currentlyFollowing) next.delete(targetUid);
        else next.add(targetUid);
        return next;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, followPath);
    }
  };

  const handleAdminSeed = async () => {
    if (!user || !isOfficialAdminEmail(user.email) || seedingBusy) return;
    setSeedingBusy(true);
    try {
      const batch = writeBatch(db);
      for (const proj of STARTER_PROJECTS.slice(0, 4)) {
        batch.set(doc(db, 'projects', proj.id), {
          id: proj.id,
          title: proj.title,
          kind: proj.kind,
          studentName: proj.studentName,
          university: proj.university,
          academicYear: proj.academicYear,
          softwareUsed: proj.softwareUsed,
          concept: proj.concept,
          imageUrl: proj.imageUrl,
          scale: proj.scale,
          area: proj.area,
          authorId: user.uid,
          visibility: 'public',
          likesCount: proj.likes,
          bookmarksCount: proj.bookmarks,
          commentsCount: proj.comments.length,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const blk of STARTER_BLOCKS.slice(0, 5)) {
        batch.set(doc(db, 'blocks', blk.id), {
          id: blk.id,
          title: blk.title,
          titleEn: blk.titleEn,
          software: blk.software,
          category: blk.category,
          format: blk.format,
          scale: blk.scale,
          fileSize: blk.fileSize,
          svgKind: blk.svgKind,
          authorName: blk.authorName,
          university: blk.university,
          authorId: user.uid,
          visibility: 'public',
          downloadsCount: blk.downloads,
          likesCount: blk.likes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      batch.set(doc(db, 'meta', 'studio_init'), {
        seededBy: user.uid,
        seededAt: serverTimestamp(),
      });
      await batch.commit();
      setIsSeeded(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'meta/studio_init');
    } finally {
      setSeedingBusy(false);
    }
  };

  const handleLoadMoreProjects = async () => {
    if (!lastProjectSnap || loadingMore) return;
    setLoadingMore(true);
    try {
      const nextQ = query(
        collection(db, 'projects'),
        where('visibility', '==', 'public'),
        startAfter(lastProjectSnap),
        limit(12)
      );
      const snap = await getDocs(nextQ);
      if (snap.docs.length > 0) {
        const extraIds = new Set(firestoreProjectIds);
        const extra: StudentProject[] = snap.docs.map((d) => {
          extraIds.add(d.id);
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title || ''),
            kind: (data.kind as ProjectKind) || 'بوستر عرض',
            studentName: String(data.studentName || ''),
            university: String(data.university || ''),
            academicYear: String(data.academicYear || ''),
            authorId: data.authorId ? String(data.authorId) : undefined,
            authorVerified: Boolean(data.authorVerified),
            softwareUsed: Array.isArray(data.softwareUsed) ? data.softwareUsed.map(String) : ['AutoCAD'],
            concept: String(data.concept || ''),
            imageUrl: String(data.imageUrl || ''),
            pdfUrl: data.pdfUrl ? String(data.pdfUrl) : undefined,
            diagramKind: data.diagramKind,
            scale: String(data.scale || '1:100'),
            area: String(data.area || '1,000 m²'),
            likes: Number(data.likesCount || 0),
            bookmarks: Number(data.bookmarksCount || 0),
            comments: [],
            commentsCount: Number(data.commentsCount || 0),
            createdAt:
              typeof data.createdAt?.toDate === 'function'
                ? data.createdAt.toDate().toISOString()
                : new Date().toISOString(),
          };
        });
        setFirestoreProjectIds(extraIds);
        setCloudProjects((prev) => [...prev, ...extra]);
        setLastProjectSnap(snap.docs[snap.docs.length - 1] ?? null);
      }
      setHasMoreProjects(snap.docs.length === 12);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'projects');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDownloadBlock = async (block: BlockItem) => {
    const params = new URLSearchParams({
      software: block.software,
      svgKind: block.svgKind,
      titleEn: block.titleEn,
      scale: block.scale,
    });
    const url = `/api/download/block/${encodeURIComponent(block.id)}?${params.toString()}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${block.titleEn}.${block.software === 'AutoCAD' || block.software === 'Revit' ? 'dxf' : 'obj'}`;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setDownloadedFeedbackId(block.id);
    setTimeout(() => setDownloadedFeedbackId(null), 2000);

    if (user && user.emailVerified && firestoreBlockIds.has(block.id)) {
      try {
        await updateDoc(doc(db, 'blocks', block.id), {
          downloadsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `blocks/${block.id}`);
      }
    } else {
      setLocalDownloadDelta((prev) => ({ ...prev, [block.id]: (prev[block.id] || 0) + 1 }));
    }
  };

  const handleDownloadSoftware = async (sw: SoftwareApp) => {
    const params = new URLSearchParams({
      name: sw.name,
      officialUrl: sw.officialUrl,
      version: sw.version,
    });
    const a = document.createElement('a');
    a.href = `/api/download/software/${encodeURIComponent(sw.id)}?${params.toString()}`;
    a.download = sw.directPackageFile;
    document.body.appendChild(a);
    a.click();
    a.remove();

    setDownloadedFeedbackId(sw.id);
    setTimeout(() => setDownloadedFeedbackId(null), 2000);

    if (user && user.emailVerified && firestoreSoftwareIds.has(sw.id)) {
      try {
        await updateDoc(doc(db, 'software', sw.id), {
          downloadsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `software/${sw.id}`);
      }
    } else {
      setLocalDownloadDelta((prev) => ({ ...prev, [sw.id]: (prev[sw.id] || 0) + 1 }));
    }
  };

  const handleDownloadPdf = async (pdf: PdfResource) => {
    if (user && user.emailVerified && firestorePdfIds.has(pdf.id)) {
      try {
        await updateDoc(doc(db, 'pdfs', pdf.id), {
          downloadsCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `pdfs/${pdf.id}`);
      }
    } else {
      setLocalDownloadDelta((prev) => ({ ...prev, [pdf.id]: (prev[pdf.id] || 0) + 1 }));
    }
  };

  const handleToggleProjectLike = async (project: StudentProject) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const currentlyLiked = likedProjects.has(project.id);
    if (!firestoreProjectIds.has(project.id)) {
      setLikedProjects((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.delete(project.id);
        else next.add(project.id);
        return next;
      });
      return;
    }
    const likePath = `projects/${project.id}/likes/${user.uid}`;
    try {
      const batch = writeBatch(db);
      if (currentlyLiked) {
        batch.delete(doc(db, 'projects', project.id, 'likes', user.uid));
        batch.update(doc(db, 'projects', project.id), {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'projects', project.id, 'likes', user.uid), {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'projects', project.id), {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedProjects((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.delete(project.id);
        else next.add(project.id);
        return next;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, likePath);
    }
  };

  const handleToggleProjectBookmark = async (project: StudentProject) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const currentlySaved = bookmarkedProjects.has(project.id);
    if (!firestoreProjectIds.has(project.id)) {
      setBookmarkedProjects((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(project.id);
        else next.add(project.id);
        return next;
      });
      return;
    }
    const markPath = `projects/${project.id}/bookmarks/${user.uid}`;
    try {
      const batch = writeBatch(db);
      if (currentlySaved) {
        batch.delete(doc(db, 'projects', project.id, 'bookmarks', user.uid));
        batch.update(doc(db, 'projects', project.id), {
          bookmarksCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'projects', project.id, 'bookmarks', user.uid), {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'projects', project.id), {
          bookmarksCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setBookmarkedProjects((prev) => {
        const next = new Set(prev);
        if (currentlySaved) next.delete(project.id);
        else next.add(project.id);
        return next;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, markPath);
    }
  };

  const handleToggleBlockLike = async (block: BlockItem) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    const currentlyLiked = likedBlocks.has(block.id);
    if (!firestoreBlockIds.has(block.id)) {
      setLikedBlocks((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.delete(block.id);
        else next.add(block.id);
        return next;
      });
      return;
    }
    const likePath = `blocks/${block.id}/likes/${user.uid}`;
    try {
      const batch = writeBatch(db);
      if (currentlyLiked) {
        batch.delete(doc(db, 'blocks', block.id, 'likes', user.uid));
        batch.update(doc(db, 'blocks', block.id), {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'blocks', block.id, 'likes', user.uid), {
          userId: user.uid,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'blocks', block.id), {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setLikedBlocks((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.delete(block.id);
        else next.add(block.id);
        return next;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, likePath);
    }
  };

  const requireAuthAction = async (cb: () => void) => {
    if (!user) {
      await handleSignIn();
      return;
    }
    cb();
  };

  const sidebarItems: {
    id: AppSectionView;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview', label: 'الاستوديو والرئيسية', icon: Home },
    { id: 'blocks', label: 'البلوكات والمكتبات', count: allBlocks.length, icon: Box },
    { id: 'software', label: 'البرامج والتحميل', count: allSoftware.length, icon: Package },
    { id: 'gallery', label: 'بوسترات وأعمال الطلبة', count: allProjects.length, icon: LayoutGrid },
    { id: 'pdfs', label: 'مكتبة ملفات PDF', count: allPdfs.length, icon: FileText },
    { id: 'profile', label: 'البروفيل والإعدادات', icon: UserIcon },
  ];

  if (isAdmin) {
    sidebarItems.push({ id: 'admin', label: 'إدارة التطبيق', icon: Settings });
  }

  const pickSponsor = (placement: SponsorSlot['placement']) =>
    activeSponsors.find((s) => s.placement === placement) ?? null;

  return (
    <div className="h-screen overflow-hidden bg-[#F8F9FA] text-[#14171A] flex flex-col">
      {/* Top App Bar (Strict 3-Zone Contract) */}
      <header className="h-14 shrink-0 bg-white border-b border-[#E2E5E9] px-4 lg:px-6 flex items-center justify-between gap-8 z-30">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('overview')}
          className="text-lg font-bold tracking-tight text-[#14171A] whitespace-nowrap shrink-0 cursor-pointer"
        >
          مِقياس
        </button>

        {/* Zone 2: Primary App View Switchers */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4A525D]">
          {sidebarItems.slice(0, 5).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                activeView === item.id
                  ? 'text-[#1D4ED8] underline underline-offset-8 decoration-2'
                  : 'hover:text-[#14171A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Profile & Settings Icon + Primary Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveView('profile')}
            title="البروفيل والإعدادات"
            aria-label="البروفيل والإعدادات"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
              activeView === 'profile'
                ? 'border-[#1D4ED8] bg-[#1D4ED8]/10 text-[#1D4ED8]'
                : 'border-[#E2E5E9] bg-[#F8F9FA] text-[#14171A] hover:border-[#1D4ED8]'
            }`}
          >
            <UserIcon className="w-4 h-4" />
            <Settings className="w-3.5 h-3.5 text-[#4A525D]" />
            {(isAdmin || profile.verified) && <VerifiedBadge size="xs" />}
          </button>

          <button
            type="button"
            onClick={() => requireAuthAction(() => setShowPublishProject(true))}
            className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] rounded-lg hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            انشر مشروعك
          </button>
        </div>
      </header>

      {/* Main App Workspace Body (Sidebar + Scrollable Viewport) */}
      <div className="flex-1 flex min-h-0">
        {/* Persistent App Sidebar (Desktop) */}
        <aside className="w-64 shrink-0 bg-white border-l border-[#E2E5E9] hidden lg:flex flex-col justify-between p-4 overflow-y-auto">
          <div className="space-y-1">
            <div className="px-3 py-1.5 text-[11px] font-medium text-[#4A525D]">
              أقسام التطبيق
            </div>
            {sidebarItems.map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                      : 'text-[#4A525D] hover:bg-[#F8F9FA] hover:text-[#14171A]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="text-xs font-mono tabular-nums opacity-80">{item.count}</span>
                  )}
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-[#E2E5E9] space-y-1">
              <div className="px-3 py-1.5 text-[11px] font-medium text-[#4A525D]">
                وصول سريع
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveView('blocks');
                  setBlocksSubTab('external');
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#4A525D] hover:bg-[#F8F9FA] hover:text-[#14171A] cursor-pointer"
              >
                <Globe className="w-4 h-4 shrink-0 text-[#1D4ED8]" />
                <span>المكتبات المجانية العالمية</span>
              </button>
              <button
                type="button"
                onClick={() => requireAuthAction(() => setShowPublishBlock(true))}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#4A525D] hover:bg-[#F8F9FA] hover:text-[#14171A] cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>إضافة بلوك للمكتبة</span>
              </button>
              <button
                type="button"
                onClick={() => requireAuthAction(() => setShowPublishPdf(true))}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-[#4A525D] hover:bg-[#F8F9FA] hover:text-[#14171A] cursor-pointer"
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>إضافة ملف PDF</span>
              </button>
            </div>
          </div>

          {/* Student Account Box at Bottom of Sidebar */}
          <div className="pt-4 border-t border-[#E2E5E9] space-y-2.5">
            {!authReady ? (
              <p className="text-xs text-[#4A525D] px-2">جارٍ التحقق...</p>
            ) : user ? (
              <div className="bg-[#F8F9FA] border border-[#E2E5E9] rounded-xl p-3 space-y-2">
                <button
                  type="button"
                  onClick={() => setActiveView('profile')}
                  className="w-full flex items-center gap-2 text-right cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-[#14171A] truncate">
                        {profile.name}
                      </span>
                      {(isAdmin || profile.verified) && <VerifiedBadge size="xs" />}
                    </div>
                    <div className="text-[11px] text-[#4A525D] truncate">{profile.university}</div>
                  </div>
                </button>

                <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#E2E5E9]/70">
                  <button
                    type="button"
                    onClick={() => setActiveView('profile')}
                    className="text-[#1D4ED8] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Settings className="w-3 h-3" />
                    <span>البروفيل والإعدادات</span>
                  </button>
                  <button
                    type="button"
                    onClick={signOutUser}
                    className="text-[#4A525D] hover:text-[#14171A] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <LogOut className="w-3 h-3" />
                    <span>خروج</span>
                  </button>
                </div>

                {isAdmin && !isSeeded && (
                  <button
                    type="button"
                    onClick={handleAdminSeed}
                    disabled={seedingBusy}
                    className="w-full py-1.5 bg-[#14171A] text-white text-[11px] rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Database className="w-3 h-3" />
                    <span>{seedingBusy ? 'جارٍ النشر...' : 'تهيئة السحابة'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] text-[#14171A] rounded-lg cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  <span>تسجيل دخول الطلبة</span>
                </button>
                {authNotice && <p className="text-[11px] text-red-600">{authNotice}</p>}
              </div>
            )}
          </div>
        </aside>

        {/* Active App View Viewport */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 pb-24 lg:pb-8">
          <div className="max-w-6xl mx-auto space-y-6">
            {/* VIEW 1: OVERVIEW WORKSPACE */}
            {activeView === 'overview' && (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <div className="lg:col-span-7 bg-white border border-[#E2E5E9] rounded-xl p-6 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-medium text-[#1D4ED8] mb-2">
                        مساحة العمل المعمارية المتزامنة
                      </p>
                      <h1 className="text-2xl md:text-3xl font-bold text-[#14171A] leading-snug mb-3 [text-wrap:balance]">
                        مكتبة البلوكات، البرامج، بوسترات الطلبة وملفات PDF في تطبيق واحد
                      </h1>
                      <p className="text-sm text-[#4A525D] leading-relaxed mb-5">
                        تصفح وحمّل ملفات <span className="font-mono">AutoCAD</span> و
                        <span className="font-mono"> Revit</span> و
                        <span className="font-mono"> SketchUp</span>، أو انتقل إلى دليل المنصات
                        المجانية الخارجية واستعرض لوحات الطلبة وملفات PDF.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setActiveView('blocks')}
                        className="px-4 py-2 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                      >
                        فتح مكتبة البلوكات
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveView('blocks');
                          setBlocksSubTab('external');
                        }}
                        className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-xs font-medium rounded-lg hover:border-[#1D4ED8] cursor-pointer"
                      >
                        مكتبات مجانية خارجية
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveView('pdfs')}
                        className="px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] text-xs font-medium rounded-lg hover:border-[#1D4ED8] cursor-pointer"
                      >
                        ملفات PDF المعمارية
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-xl overflow-hidden border border-[#E2E5E9] bg-[#E9ECEF] min-h-[220px]">
                    <img
                      src="/src/assets/images/hero_arch_studio_1796649664334.jpg"
                      alt="قاعة تحكيم مشاريع طلبة العمارة"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                {/* App KPI Bar */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <button
                    type="button"
                    onClick={() => setActiveView('blocks')}
                    className="bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] rounded-xl p-4 text-right cursor-pointer transition-colors"
                  >
                    <div className="text-xl font-bold font-mono tabular-nums text-[#14171A]">
                      {allBlocks.length} + {allExternalLibraries.length}
                    </div>
                    <div className="text-xs text-[#4A525D] mt-1">بلوكات ومواقع مجانية</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('software')}
                    className="bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] rounded-xl p-4 text-right cursor-pointer transition-colors"
                  >
                    <div className="text-xl font-bold font-mono tabular-nums text-[#14171A]">
                      {allSoftware.length}
                    </div>
                    <div className="text-xs text-[#4A525D] mt-1">برامج هندسية للتحميل</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('gallery')}
                    className="bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] rounded-xl p-4 text-right cursor-pointer transition-colors"
                  >
                    <div className="text-xl font-bold font-mono tabular-nums text-[#14171A]">
                      {allProjects.length}
                    </div>
                    <div className="text-xs text-[#4A525D] mt-1">بوسترات وأعمال الطلبة</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('pdfs')}
                    className="bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] rounded-xl p-4 text-right cursor-pointer transition-colors"
                  >
                    <div className="text-xl font-bold font-mono tabular-nums text-[#1D4ED8]">
                      {totalDownloads.toLocaleString('en-US')}
                    </div>
                    <div className="text-xs text-[#4A525D] mt-1">إجمالي التحميلات · {allPdfs.length} PDF</div>
                  </button>
                </div>

                {/* Quick Featured Posters Row */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-[#14171A]">أحدث بوسترات الطلبة</h2>
                    <button
                      type="button"
                      onClick={() => setActiveView('gallery')}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      عرض المعرض الكامل
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    {allProjects.slice(0, 3).map((project) => (
                      <button
                        key={project.id}
                        type="button"
                        onClick={() => setSelectedProject(project)}
                        className="bg-white border border-[#E2E5E9] hover:border-[#1D4ED8]/60 rounded-xl overflow-hidden text-right cursor-pointer transition-colors"
                      >
                        <div className="aspect-[4/3] bg-[#F1F3F5] border-b border-[#E2E5E9] overflow-hidden">
                          {project.imageUrl ? (
                            <img
                              src={project.imageUrl}
                              alt={project.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ArchitecturalDiagramBoard
                              diagramKind={project.diagramKind}
                              title={project.title}
                              scale={project.scale}
                              area={project.area}
                            />
                          )}
                        </div>
                        <div className="p-4">
                          <div className="text-[11px] text-[#4A525D] mb-1">
                            {project.kind} · {project.scale}
                          </div>
                          <h3 className="text-sm font-bold text-[#14171A] truncate">
                            {project.title}
                          </h3>
                          <p className="text-xs text-[#4A525D] truncate mt-0.5">
                            {project.studentName} · {project.university}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {(pickSponsor('workspace-home') || pickSponsor('blocks-inline')) && (
                  <SponsorSlotCard
                    sponsor={(pickSponsor('workspace-home') || pickSponsor('blocks-inline'))!}
                  />
                )}
              </>
            )}

            {/* VIEW 2: BLOCKS & FREE EXTERNAL LIBRARIES */}
            {activeView === 'blocks' && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-bold text-[#14171A]">
                      مكتبة البلوكات والمواقع المجانية
                    </h1>
                    <p className="text-xs text-[#4A525D] mt-0.5">
                      بلوكات مباشرة بصيغ <span className="font-mono">.DXF</span> و
                      <span className="font-mono"> .OBJ</span> بالإضافة إلى دليل المنصات المجانية الخارجية.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl">
                      <button
                        type="button"
                        onClick={() => setBlocksSubTab('local')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap ${
                          blocksSubTab === 'local'
                            ? 'bg-[#1D4ED8] text-white'
                            : 'text-[#4A525D] hover:text-[#14171A]'
                        }`}
                      >
                        بلوكات المنصة ({allBlocks.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlocksSubTab('external')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap ${
                          blocksSubTab === 'external'
                            ? 'bg-[#1D4ED8] text-white'
                            : 'text-[#4A525D] hover:text-[#14171A]'
                        }`}
                      >
                        مواقع مجانية ({allExternalLibraries.length})
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => requireAuthAction(() => setShowPublishBlock(true))}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] rounded-xl cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>إضافة بلوك</span>
                    </button>
                  </div>
                </div>

                {blocksSubTab === 'local' ? (
                  <>
                    <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                      <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto">
                        {(
                          ['الكل', 'AutoCAD', 'Revit', 'SketchUp', 'Rhino 3D', '3ds Max', 'Lumion'] as const
                        ).map((sw) => (
                          <button
                            key={sw}
                            type="button"
                            onClick={() => setBlockSoftwareFilter(sw)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                              blockSoftwareFilter === sw
                                ? 'bg-[#1D4ED8] text-white'
                                : 'text-[#4A525D] hover:text-[#14171A]'
                            }`}
                          >
                            {sw}
                          </button>
                        ))}
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <select
                          aria-label="تصفية التصنيف"
                          value={blockCategoryFilter}
                          onChange={(e) => setBlockCategoryFilter(e.target.value)}
                          className="rounded-xl border border-[#E2E5E9] bg-white px-3 py-2 text-xs"
                        >
                          <option value="الكل">كل التصنيفات</option>
                          <option value="أثاث">أثاث ومفروشات</option>
                          <option value="لاندسكيب">لاندسكيب وأشجار</option>
                          <option value="أشخاص ومركبات">أشخاص ومركبات</option>
                          <option value="إنشائي وتفاصيل">إنشائي وتفاصيل</option>
                          <option value="كتل حضرية">كتل حضرية</option>
                        </select>

                        <div className="relative min-w-[220px]">
                          <Search className="w-4 h-4 text-[#4A525D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="search"
                            value={blockSearch}
                            onChange={(e) => setBlockSearch(e.target.value)}
                            placeholder="ابحث في البلوكات..."
                            className="w-full rounded-xl border border-[#E2E5E9] bg-white pr-9 pl-3 py-2 text-xs"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {filteredBlocks.map((block) => {
                        const dlCount = block.downloads + (localDownloadDelta[block.id] || 0);
                        const isLiked = likedBlocks.has(block.id);
                        const isJustDownloaded = downloadedFeedbackId === block.id;
                        return (
                          <article
                            key={block.id}
                            className="bg-white border border-[#E2E5E9] rounded-xl overflow-hidden flex flex-col justify-between"
                          >
                            <div>
                              <CadBlockPreview kind={block.svgKind} className="h-36" />
                              <div className="p-4">
                                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#4A525D] mb-1">
                                  <span className="font-semibold text-[#1D4ED8]">
                                    {block.software}
                                  </span>
                                  <span>·</span>
                                  <span>{block.format}</span>
                                  <span>·</span>
                                  <span className="tabular-nums">{block.scale}</span>
                                </div>
                                <h3 className="text-sm font-semibold text-[#14171A] line-clamp-2 mb-1">
                                  {block.title}
                                </h3>
                                <p className="text-[11px] text-[#4A525D] truncate flex items-center gap-1">
                                  <span className="truncate">{block.authorName}</span>
                                  {block.authorVerified && <VerifiedBadge size="xs" />}
                                  <span>·</span>
                                  <span>{block.category}</span>
                                </p>
                              </div>
                            </div>

                            <div className="px-4 pb-3.5 pt-2 border-t border-[#E2E5E9]/70 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => handleDownloadBlock(block)}
                                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#1D4ED8] text-white rounded-lg hover:bg-[#1E40AF] cursor-pointer whitespace-nowrap"
                              >
                                {isJustDownloaded ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>تم التنزيل</span>
                                  </>
                                ) : (
                                  <>
                                    <ArrowDownToLine className="w-3.5 h-3.5" />
                                    <span>تحميل ({block.fileSize})</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleBlockLike(block)}
                                className={`px-2.5 py-2 rounded-lg border text-xs font-mono tabular-nums inline-flex items-center gap-1 cursor-pointer ${
                                  isLiked
                                    ? 'border-[#1D4ED8] text-[#1D4ED8] bg-[#1D4ED8]/5'
                                    : 'border-[#E2E5E9] text-[#4A525D]'
                                }`}
                              >
                                <Heart className="w-3.5 h-3.5" />
                                <span>{dlCount}</span>
                              </button>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  /* FREE EXTERNAL BLOCK LIBRARIES DIRECTORY */
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto">
                        {[
                          'الكل',
                          'Urbanism & GIS',
                          'AutoCAD',
                          'Revit',
                          'SketchUp',
                          'Rhino 3D',
                          '3ds Max',
                          'Blender',
                        ].map((sw) => (
                            <button
                              key={sw}
                              type="button"
                              onClick={() => setExternalSoftwareFilter(sw)}
                              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                                externalSoftwareFilter === sw
                                  ? 'bg-[#1D4ED8] text-white'
                                  : 'text-[#4A525D] hover:text-[#14171A]'
                              }`}
                            >
                              {sw}
                            </button>
                          )
                        )}
                      </div>

                      <div className="relative min-w-[220px]">
                        <Search className="w-4 h-4 text-[#4A525D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={externalSearch}
                          onChange={(e) => setExternalSearch(e.target.value)}
                          placeholder="ابحث في المواقع المجانية..."
                          className="w-full rounded-xl border border-[#E2E5E9] bg-white pr-9 pl-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredExternalLibraries.map((lib) => (
                        <article
                          key={lib.id}
                          className="bg-white border border-[#E2E5E9] rounded-xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[11px] font-medium text-[#1D4ED8]">
                                {lib.category} · {lib.isFree ? 'مجاني' : 'خطة مجانية'}
                              </span>
                              <span className="text-[11px] font-mono text-[#4A525D]" dir="ltr">
                                {lib.softwareTags.join(' · ')}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-[#14171A] mb-1">{lib.name}</h3>
                            <p className="text-xs text-[#4A525D] leading-relaxed">
                              {lib.description}
                            </p>
                          </div>

                          <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E5E9]">
                            <span className="text-[11px] font-mono text-[#4A525D] truncate" dir="ltr">
                              {lib.url}
                            </span>
                            <a
                              href={lib.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
                            >
                              <span>فتح المنصة</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        </article>
                      ))}
                    </div>
                  </div>
                )}

                {pickSponsor('blocks-inline') && (
                  <SponsorSlotCard sponsor={pickSponsor('blocks-inline')!} />
                )}
              </>
            )}

            {/* VIEW 3: SOFTWARE DOWNLOADS */}
            {activeView === 'software' && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-bold text-[#14171A]">
                      البرامج الهندسية والتحميل المباشر
                    </h1>
                    <p className="text-xs text-[#4A525D] mt-0.5">
                      روابط النسخ التعليمية الرسمية مع حزم الإعداد السريع للطلبة.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto">
                    {[
                      { key: 'الكل', label: 'الكل' },
                      { key: 'CAD & 2D', label: 'CAD' },
                      { key: 'BIM', label: 'BIM' },
                      { key: '3D Modeling', label: '3D' },
                      { key: 'Rendering', label: 'إظهار' },
                      { key: 'Urbanism & GIS', label: 'عمران و GIS' },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setSoftwareCategoryFilter(tab.key)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap cursor-pointer ${
                          softwareCategoryFilter === tab.key
                            ? 'bg-[#1D4ED8] text-white'
                            : 'text-[#4A525D]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredSoftware.map((sw) => {
                    const swDownloads = sw.downloads + (localDownloadDelta[sw.id] || 0);
                    const isDone = downloadedFeedbackId === sw.id;
                    return (
                      <article
                        key={sw.id}
                        className="bg-white border border-[#E2E5E9] rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center gap-3 mb-3">
                            <SoftwareLogo sw={sw} size="md" />
                            <div className="min-w-0">
                              <h3 className="text-sm font-bold text-[#14171A] truncate">
                                {sw.name}
                              </h3>
                              <p className="text-[11px] font-mono text-[#4A525D] tabular-nums truncate">
                                {sw.version} · {sw.size} · {sw.os}
                              </p>
                            </div>
                          </div>

                          <p className="text-xs text-[#4A525D] leading-relaxed mb-3">
                            {sw.subtitle}
                          </p>
                          <div className="text-xs text-[#1D4ED8] font-medium mb-3">
                            {sw.license}
                          </div>

                          <div
                            className="grid grid-cols-3 gap-2 py-2.5 border-y border-[#E2E5E9] text-[11px] font-mono tabular-nums text-[#4A525D]"
                            dir="ltr"
                          >
                            <div>
                              <span className="block text-[9px] text-[#4A525D]/80">RAM</span>
                              <span className="text-[#14171A] font-medium">{sw.requirements.ram}</span>
                            </div>
                            <div>
                              <span className="block text-[9px] text-[#4A525D]/80">GPU</span>
                              <span className="text-[#14171A] font-medium truncate block">
                                {sw.requirements.gpu}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[9px] text-[#4A525D]/80">DISK</span>
                              <span className="text-[#14171A] font-medium">
                                {sw.requirements.storage}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadSoftware(sw)}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] cursor-pointer"
                          >
                            {isDone ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>تم التنزيل ({swDownloads.toLocaleString('en-US')})</span>
                              </>
                            ) : (
                              <>
                                <ArrowDownToLine className="w-3.5 h-3.5" />
                                <span>تحميل حزمة الإعداد مباشرة</span>
                              </>
                            )}
                          </button>

                          <a
                            href={sw.officialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#F8F9FA] border border-[#E2E5E9] hover:border-[#14171A] text-[#14171A] text-xs font-medium rounded-lg"
                          >
                            <span>بوابة التنزيل الرسمية</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {pickSponsor('software-footer') && (
                  <SponsorSlotCard sponsor={pickSponsor('software-footer')!} />
                )}
              </>
            )}

            {/* VIEW 4: STUDENT POSTERS & PROJECTS GALLERY */}
            {activeView === 'gallery' && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-bold text-[#14171A]">
                      معرض بوسترات وأعمال وأفكار الطلبة
                    </h1>
                    <p className="text-xs text-[#4A525D] mt-0.5">
                      تصفح لوحات التخرج والمشاريع، انقر للتكبير وفتح ملف PDF أو كتابة ملاحظة نقدية.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => requireAuthAction(() => setShowPublishProject(true))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14171A] text-white rounded-lg cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>نشر بوستر أو فكرة</span>
                  </button>
                </div>

                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto">
                    {(
                      ['الكل', 'بوستر عرض', 'مشروع ستوديو', 'فكرة تصميمية', 'مقطع وتفاصيل'] as const
                    ).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => setProjectKindFilter(kind)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                          projectKindFilter === kind
                            ? 'bg-[#1D4ED8] text-white'
                            : 'text-[#4A525D] hover:text-[#14171A]'
                        }`}
                      >
                        {kind}
                      </button>
                    ))}
                  </div>

                  <div className="relative min-w-[240px]">
                    <Search className="w-4 h-4 text-[#4A525D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                      placeholder="ابحث باسم المشروع أو الطالب..."
                      className="w-full rounded-xl border border-[#E2E5E9] bg-white pr-9 pl-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProjects.map((project) => {
                    const liked = likedProjects.has(project.id);
                    const bookmarked = bookmarkedProjects.has(project.id);
                    return (
                      <article
                        key={project.id}
                        className="group bg-white border border-[#E2E5E9] rounded-xl overflow-hidden flex flex-col justify-between"
                      >
                        <div>
                          <button
                            type="button"
                            onClick={() => setSelectedProject(project)}
                            className="text-right w-full cursor-pointer"
                          >
                            <div className="aspect-[3/4] w-full bg-[#F1F3F5] overflow-hidden border-b border-[#E2E5E9]">
                              {project.imageUrl ? (
                                <img
                                  src={project.imageUrl}
                                  alt={project.title}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                                />
                              ) : (
                                <ArchitecturalDiagramBoard
                                  diagramKind={project.diagramKind}
                                  title={project.title}
                                  scale={project.scale}
                                  area={project.area}
                                />
                              )}
                            </div>

                            <div className="px-4 pt-4 pb-1">
                              <div className="flex items-center gap-2 text-[11px] text-[#4A525D] mb-1">
                                <span className="font-medium text-[#1D4ED8]">{project.kind}</span>
                                <span>·</span>
                                <span className="font-mono tabular-nums">{project.scale}</span>
                                {project.pdfUrl && (
                                  <>
                                    <span>·</span>
                                    <span className="font-mono text-[#14171A]">PDF</span>
                                  </>
                                )}
                              </div>
                              <h3 className="text-sm font-bold text-[#14171A] leading-snug">
                                {project.title}
                              </h3>
                            </div>
                          </button>

                          <div className="px-4 pb-3 pt-1 flex items-center justify-between gap-2 text-xs text-[#4A525D]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate">
                                {project.studentName} · {project.university}
                              </span>
                              {project.authorVerified && <VerifiedBadge size="xs" />}
                            </div>
                            {project.authorId !== user?.uid && (
                              <button
                                type="button"
                                onClick={() =>
                                  void handleToggleFollow(
                                    project.authorId || `author:${project.studentName}`,
                                    project.studentName
                                  )
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border transition-colors shrink-0 cursor-pointer ${
                                  followingIds.has(
                                    project.authorId || `author:${project.studentName}`
                                  )
                                    ? 'bg-[#14171A] text-white border-[#14171A]'
                                    : 'bg-[#F8F9FA] text-[#1D4ED8] border-[#E2E5E9] hover:border-[#1D4ED8]'
                                }`}
                              >
                                {followingIds.has(
                                  project.authorId || `author:${project.studentName}`
                                ) ? (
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

                        <div className="px-4 pb-3.5 pt-2.5 border-t border-[#E2E5E9]/70 flex items-center justify-between text-xs text-[#4A525D]">
                          <span className="font-mono truncate max-w-[55%]" dir="ltr">
                            {project.softwareUsed.join(' · ')}
                          </span>

                          <div className="flex items-center gap-3 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleProjectLike(project)}
                              className={`inline-flex items-center gap-1 font-mono tabular-nums cursor-pointer ${
                                liked ? 'text-[#1D4ED8] font-semibold' : ''
                              }`}
                            >
                              <Heart className="w-3.5 h-3.5" />
                              <span>
                                {project.likes +
                                  (!firestoreProjectIds.has(project.id) && liked ? 1 : 0)}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedProject(project)}
                              className="inline-flex items-center gap-1 font-mono tabular-nums cursor-pointer"
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{project.commentsCount ?? project.comments.length}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleProjectBookmark(project)}
                              className={`cursor-pointer ${bookmarked ? 'text-[#14171A]' : ''}`}
                            >
                              <Bookmark className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {hasMoreProjects && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      onClick={handleLoadMoreProjects}
                      disabled={loadingMore}
                      className="px-5 py-2 bg-white border border-[#E2E5E9] hover:border-[#1D4ED8] text-xs font-medium rounded-lg cursor-pointer"
                    >
                      {loadingMore ? 'جارٍ التحميل...' : 'عرض المزيد من المشاريع'}
                    </button>
                  </div>
                )}

                {pickSponsor('gallery-interstitial') && (
                  <SponsorSlotCard sponsor={pickSponsor('gallery-interstitial')!} />
                )}
              </>
            )}

            {/* VIEW 5: ARCHITECTURAL PDF LIBRARY */}
            {activeView === 'pdfs' && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h1 className="text-xl font-bold text-[#14171A]">
                      مكتبة ملفات PDF والمراجع المعمارية
                    </h1>
                    <p className="text-xs text-[#4A525D] mt-0.5">
                      كتيبات المعايير الهندسية، التفاصيل التنفيذية، وبورتفوليو مشاريع التخرج بصيغة PDF.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => requireAuthAction(() => setShowPublishPdf(true))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1D4ED8] text-white rounded-lg cursor-pointer shrink-0 self-start sm:self-auto"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة ملف PDF</span>
                  </button>
                </div>

                <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-white border border-[#E2E5E9] rounded-xl overflow-x-auto">
                    {(
                      ['الكل', 'معايير وتصميم', 'تفاصيل تنفيذية', 'بورتفوليو تخرج', 'دليل برامج'] as const
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPdfCategoryFilter(cat)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                          pdfCategoryFilter === cat
                            ? 'bg-[#1D4ED8] text-white'
                            : 'text-[#4A525D] hover:text-[#14171A]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="relative min-w-[240px]">
                    <Search className="w-4 h-4 text-[#4A525D] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={pdfSearch}
                      onChange={(e) => setPdfSearch(e.target.value)}
                      placeholder="ابحث في ملفات PDF..."
                      className="w-full rounded-xl border border-[#E2E5E9] bg-white pr-9 pl-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredPdfs.map((pdf) => {
                    const dlCount = pdf.downloads + (localDownloadDelta[pdf.id] || 0);
                    return (
                      <article
                        key={pdf.id}
                        className="bg-white border border-[#E2E5E9] rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start gap-4">
                          <div className="w-12 h-14 rounded-lg bg-[#F8F9FA] border border-[#E2E5E9] flex flex-col items-center justify-center shrink-0">
                            <FileText className="w-5 h-5 text-[#1D4ED8]" />
                            <span className="text-[10px] font-mono text-[#4A525D] mt-0.5">PDF</span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-[#4A525D] mb-1">
                              {pdf.category} ·{' '}
                              <span className="font-mono tabular-nums">{pdf.pages} صفحة</span> ·{' '}
                              <span className="font-mono tabular-nums">{pdf.fileSize}</span>
                            </div>
                            <h3 className="text-sm font-bold text-[#14171A] leading-snug mb-1">
                              {pdf.title}
                            </h3>
                            <p className="text-xs text-[#4A525D] leading-relaxed">
                              {pdf.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#E2E5E9]">
                          <span className="text-[11px] text-[#4A525D] truncate">
                            {pdf.authorName} ·{' '}
                            <span className="font-mono tabular-nums">{dlCount}</span> تحميل
                          </span>
                          <a
                            href={pdf.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            download={pdf.pdfUrl.startsWith('data:') ? `${pdf.id}.pdf` : undefined}
                            onClick={() => handleDownloadPdf(pdf)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1D4ED8] text-white text-xs font-medium rounded-lg hover:bg-[#1E40AF] whitespace-nowrap shrink-0"
                          >
                            <ArrowDownToLine className="w-3.5 h-3.5" />
                            <span>فتح / تحميل PDF</span>
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}

            {/* VIEW 6: PROFILE & ACCOUNT SETTINGS */}
            {activeView === 'profile' && (
              <ProfileSettingsView
                user={user}
                profile={profile}
                isOfficialVerified={isAdmin}
                architects={architects}
                followingIds={followingIds}
                bookmarkedProjects={allProjects.filter((p) => bookmarkedProjects.has(p.id))}
                onSignIn={handleSignIn}
                onSignOut={signOutUser}
                onSaveProfile={persistProfileUpdates}
                onDeleteAccount={handleDeleteAccount}
                onToggleFollow={handleToggleFollow}
                onOpenProject={(proj) => setSelectedProject(proj)}
              />
            )}

            {/* VIEW 7: ADMIN CONSOLE (Owner Only) */}
            {activeView === 'admin' && isAdmin && user && (
              <AdminConsole
                userUid={user.uid}
                sponsors={allSponsors}
                firestoreSponsorIds={firestoreSponsorIds}
                software={allSoftware}
                firestoreSoftwareIds={firestoreSoftwareIds}
                externalLibraries={allExternalLibraries}
                firestoreLibraryIds={firestoreLibraryIds}
                pdfs={allPdfs}
                firestorePdfIds={firestorePdfIds}
                projects={allProjects}
                firestoreProjectIds={firestoreProjectIds}
                blocks={allBlocks}
                firestoreBlockIds={firestoreBlockIds}
              />
            )}
          </div>
        </main>
      </div>

      {/* Compact Mobile Bottom App Navigation (<= 15% mobile height) */}
      <nav
        aria-label="التنقل الرئيسي للهاتف"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E5E9] px-1.5 py-1.5 flex items-center justify-around"
      >
        {sidebarItems.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-1.5 py-1 rounded-lg text-[10px] font-medium cursor-pointer ${
                active ? 'text-[#1D4ED8]' : 'text-[#4A525D]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[56px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {activeLightboxProject && (
        <ProjectLightbox
          project={activeLightboxProject}
          isFirestoreDoc={firestoreProjectIds.has(activeLightboxProject.id)}
          userUid={user?.uid ?? null}
          profile={profile}
          isOfficialVerified={isAdmin}
          isLiked={likedProjects.has(activeLightboxProject.id)}
          isBookmarked={bookmarkedProjects.has(activeLightboxProject.id)}
          isFollowingAuthor={followingIds.has(
            activeLightboxProject.authorId || `author:${activeLightboxProject.studentName}`
          )}
          onClose={() => setSelectedProject(null)}
          onToggleLike={handleToggleProjectLike}
          onToggleBookmark={handleToggleProjectBookmark}
          onToggleFollowAuthor={handleToggleFollow}
          onRequireSignIn={handleSignIn}
        />
      )}

      {showPublishProject && user && (
        <PublishProjectModal
          userUid={user.uid}
          profile={profile}
          isOfficialVerified={isAdmin}
          onClose={() => setShowPublishProject(false)}
          onPublished={() => setActiveView('gallery')}
        />
      )}

      {showPublishBlock && user && (
        <PublishBlockModal
          userUid={user.uid}
          profile={profile}
          isOfficialVerified={isAdmin}
          onClose={() => setShowPublishBlock(false)}
          onPublished={() => {
            setActiveView('blocks');
            setBlocksSubTab('local');
          }}
        />
      )}

      {showPublishPdf && user && (
        <PublishPdfModal
          userUid={user.uid}
          profile={profile}
          isOfficialVerified={isAdmin}
          onClose={() => setShowPublishPdf(false)}
          onPublished={() => setActiveView('pdfs')}
        />
      )}
    </div>
  );
}

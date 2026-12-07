export type SoftwareName =
  | 'AutoCAD'
  | 'Revit'
  | 'SketchUp'
  | 'Rhino 3D'
  | '3ds Max'
  | 'Lumion';

export type BlockCategory =
  | 'أثاث'
  | 'لاندسكيب'
  | 'أشخاص ومركبات'
  | 'إنشائي وتفاصيل'
  | 'صحية وإضاءة'
  | 'كتل حضرية';

export type BlockSvgKind =
  | 'sofa_set'
  | 'palm_tree'
  | 'spiral_stair'
  | 'car_plan'
  | 'curtain_wall'
  | 'desk_studio'
  | 'human_figures'
  | 'sanitary_kit'
  | 'urban_mass'
  | 'truss_roof';

export interface BlockItem {
  id: string;
  title: string;
  titleEn: string;
  software: SoftwareName;
  category: BlockCategory;
  format: string;
  scale: string;
  fileSize: string;
  svgKind: BlockSvgKind;
  authorName: string;
  university: string;
  authorId?: string;
  authorVerified?: boolean;
  downloads: number;
  likes: number;
  createdAt: string;
}

export interface SoftwareApp {
  id: string;
  name: string;
  subtitle: string;
  vendor: string;
  version: string;
  size: string;
  os: string;
  license: string;
  category: 'CAD & 2D' | 'BIM' | '3D Modeling' | 'Rendering' | 'Urbanism & GIS';
  requirements: {
    ram: string;
    gpu: string;
    storage: string;
  };
  highlights: string[];
  officialUrl: string;
  directPackageFile: string;
  downloads: number;
  monogram: string;
  logoUrl?: string;
}

export interface ProjectComment {
  id: string;
  authorName: string;
  university: string;
  authorId?: string;
  authorVerified?: boolean;
  text: string;
  createdAt: string;
}

export type ProjectKind =
  | 'بوستر عرض'
  | 'مشروع ستوديو'
  | 'فكرة تصميمية'
  | 'مقطع وتفاصيل';

export type DiagramKind =
  | 'pavilion_grid'
  | 'courtyard_sun'
  | 'parametric_shell'
  | 'urban_axon';

export interface StudentProject {
  id: string;
  title: string;
  kind: ProjectKind;
  studentName: string;
  university: string;
  academicYear: string;
  authorId?: string;
  authorVerified?: boolean;
  softwareUsed: string[];
  concept: string;
  imageUrl: string;
  pdfUrl?: string;
  diagramKind?: DiagramKind;
  scale: string;
  area: string;
  likes: number;
  bookmarks: number;
  comments: ProjectComment[];
  commentsCount?: number;
  createdAt: string;
}

export type AdType = 'direct' | 'adsense' | 'external_network';

export interface SponsorSlot {
  id: string;
  adType?: AdType;
  placement: 'blocks-inline' | 'software-footer' | 'gallery-interstitial' | 'workspace-home';
  sponsorName: string;
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl?: string;
  offerCode?: string;
  adClient?: string;
  adSlot?: string;
  adFormat?: 'auto' | 'horizontal' | 'rectangle';
  embedUrl?: string;
  active?: boolean;
}

export interface ExternalLibrary {
  id: string;
  name: string;
  url: string;
  softwareTags: string[];
  category: string;
  description: string;
  isFree: boolean;
  createdAt?: string;
}

export type PdfCategory =
  | 'معايير وتصميم'
  | 'تفاصيل تنفيذية'
  | 'بورتفوليو تخرج'
  | 'دليل برامج';

export interface PdfResource {
  id: string;
  title: string;
  category: PdfCategory;
  authorName: string;
  university: string;
  authorId?: string;
  authorVerified?: boolean;
  pages: number;
  fileSize: string;
  pdfUrl: string;
  description: string;
  downloads: number;
  createdAt: string;
}

export interface StudioProfile {
  name: string;
  university: string;
  academicYear: string;
  specialty?: string;
  bio?: string;
  verified?: boolean;
  followersCount?: number;
  followingCount?: number;
}

export interface PublicArchitect {
  uid: string;
  displayName: string;
  university: string;
  academicYear: string;
  specialty?: string;
  bio?: string;
  verified?: boolean;
  followersCount: number;
  followingCount: number;
}

export type AppSectionView =
  | 'overview'
  | 'blocks'
  | 'software'
  | 'gallery'
  | 'pdfs'
  | 'profile'
  | 'admin';

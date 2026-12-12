export type Language = 'ru' | 'ro' | 'en';

export type PlanTier = 'free' | 'premium';

export type UserRole = 'user' | 'admin';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: UserRole;
  plan: PlanTier;
  coupleId?: string;
  privacyPublicProfile: boolean;
  privacyAllowPartnerNotify: boolean;
  consentAcceptedAt: string;
  banned?: boolean;
  createdAt: string;
}

export type SurpriseType =
  | 'card'
  | 'future_letter'
  | 'reasons_book'
  | 'secret_box'
  | 'virtual_gift'
  | 'custom_page';

export type CardTemplateCategory =
  | 'love'
  | 'miss'
  | 'morning'
  | 'night'
  | 'anniversary'
  | 'apology'
  | 'birthday'
  | 'just_because';

export type SurpriseTheme = 'blush' | 'lavender' | 'ivory' | 'velvet';
export type AnimationEffect = 'none' | 'petals' | 'hearts' | 'stars';
export type MusicMood = 'none' | 'waltz' | 'lullaby' | 'twilight';

export interface SecretNoteItem {
  id: string;
  label: string;
  message: string;
  opened?: boolean;
}

export interface BuilderBlock {
  id: string;
  type: 'hero' | 'story' | 'gallery' | 'quote' | 'countdown';
  heading?: string;
  body?: string;
  images?: string[];
  targetDate?: string;
}

export type VirtualGiftKind = 'bouquet' | 'star' | 'plush' | 'polaroid' | 'heart_locket';

export interface Surprise {
  id: string;
  publicToken: string;
  ownerId?: string;
  coupleId?: string;
  isGuest: boolean;
  isPublished?: boolean;
  type: SurpriseType;
  category: CardTemplateCategory;
  title: string;
  recipientName: string;
  senderName: string;
  message: string;
  theme: SurpriseTheme;
  animation: AnimationEffect;
  music: MusicMood;
  photos: string[];
  unlockAt?: string;
  reasons?: string[];
  secretNotes?: SecretNoteItem[];
  giftKind?: VirtualGiftKind;
  giftMeta?: string;
  blocks?: BuilderBlock[];
  viewsCount: number;
  openedAt?: string;
  blocked?: boolean;
  expiresAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SurpriseCreateResult {
  surprise: Surprise;
  publicUrl: string;
  manageToken?: string;
  manageUrl?: string;
}

export interface PublicSurpriseResponse {
  locked: boolean;
  serverNow: string;
  unlockAt?: string;
  surprise: Omit<Surprise, 'id' | 'ownerId' | 'coupleId' | 'message' | 'photos' | 'reasons' | 'secretNotes' | 'blocks'> & {
    id?: string;
    message?: string;
    photos?: string[];
    reasons?: string[];
    secretNotes?: SecretNoteItem[];
    blocks?: BuilderBlock[];
  };
}

export interface MemoryItem {
  id: string;
  ownerId: string;
  coupleId?: string;
  title: string;
  caption: string;
  date: string;
  location?: string;
  photoUrl: string;
  storagePath?: string;
  tag: string;
  createdAt: string;
}

export interface ImportantDate {
  id: string;
  ownerId: string;
  coupleId?: string;
  title: string;
  date: string;
  kind: 'met' | 'anniversary' | 'birthday' | 'meeting' | 'other';
  remindDaysBefore: number;
  createdAt: string;
}

export interface CoupleSpace {
  id: string;
  name: string;
  startedAt: string;
  memberIds: string[];
  members: Array<{
    id: string;
    name: string;
    avatarUrl?: string;
  }>;
  inviteCode?: string;
  privacySharedOnly: boolean;
  createdAt: string;
}

export interface GameQuestion {
  id: string;
  prompt: string;
  options?: string[];
  authorAnswer?: string;
  partnerAnswer?: string;
}

export interface CoupleGameSession {
  id: string;
  code: string;
  mode: 'know_me' | 'truth_or_dare' | 'romantic_qa' | 'guess_partner' | 'random_task';
  title: string;
  creatorId?: string;
  creatorName: string;
  partnerName?: string;
  questions: GameQuestion[];
  status: 'waiting' | 'completed';
  score?: number;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  kind: 'invite' | 'letter_unlocked' | 'memory' | 'game' | 'system';
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  surpriseId: string;
  publicToken: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface TemplateConfig {
  id: CardTemplateCategory;
  nameRu: string;
  nameRo: string;
  nameEn: string;
  subtitleRu: string;
  defaultTitleRu: string;
  defaultMessageRu: string;
  tier: PlanTier;
  enabled: boolean;
  accentHex: string;
}

export interface AdminOverviewData {
  stats: {
    usersCount: number;
    surprisesCount: number;
    couplesCount: number;
    memoriesCount: number;
    openReportsCount: number;
    gamesCount: number;
  };
  templates: TemplateConfig[];
  reports: ModerationReport[];
  users: UserProfile[];
  surprises: Surprise[];
}

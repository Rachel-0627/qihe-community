export type UserRole = 'user' | 'admin';
export type MemberTier = 'guest' | 'explorer' | 'member' | 'pro';
export type CommunityIdentity = 'user' | 'creator' | 'builder' | 'contributor';
export type ContentAccess = 'free' | 'member' | 'pro' | 'private';

export interface Profile {
  id: string;
  email: string | null;
  phone: string | null;
  username: string | null;
  nickname: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  member_tier: MemberTier;
  community_identity: CommunityIdentity;
  xp: number;
  level: number;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  name_en: string;
  slug: string;
  sort_order: number;
  type: 'case' | 'project' | 'event';
}

export interface CaseItem {
  id: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  cover_url: string;
  video_url: string;
  category_id: string | null;
  content: string;
  content_en: string;
  author: string;
  author_en: string;
  likes: number;
  favorites: number;
  views: number;
  base_likes: number;
  base_favorites: number;
  base_views: number;
  is_featured: boolean;
  /** 是否置顶展示 */
  is_pinned?: boolean;
  /** 是否在首页对应板块展示 */
  show_on_home: boolean;
  sort_order: number;
  created_at: string;
  categories?: Category;
}

export interface ProjectItem {
  id: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  cover_url: string;
  /** 项目卡片轮播图片；旧项目回退到 cover_url */
  gallery_urls?: string[];
  // 以下三个字段受数据库列级权限保护，列表/详情查询里不会返回，
  // 需通过 fetchProjectContent() 单独获取，因此标记为可选
  content?: string;
  content_en?: string;
  external_url?: string;
  /** 免费试看章节编号；同样不在列表查询里，仅后台编辑时带上 */
  preview_chapters?: string[];
  video_url: string;
  scene: string;
  scene_en: string;
  maturity: string;
  maturity_en: string;
  access_level: ContentAccess;
  likes: number;
  favorites: number;
  views: number;
  base_likes: number;
  base_favorites: number;
  base_views: number;
  is_hot: boolean;
  /** 是否置顶展示 */
  is_pinned?: boolean;
  /** 是否在首页对应板块展示 */
  show_on_home: boolean;
  sort_order: number;
  created_by: string | null;
  created_at: string;
}

// 保留旧类型用于兼容旧数据的渲染回退
export interface ContentBlock {
  type: 'heading' | 'paragraph' | 'image' | 'quote';
  text?: string;
  url?: string;
  caption?: string;
}

export interface EventItem {
  id: string;
  title: string;
  title_en: string;
  summary: string;
  summary_en: string;
  cover_url: string;
  video_url: string;
  city: string;
  city_en: string;
  theme: string;
  theme_en: string;
  location: string;
  location_en: string;
  event_date: string;
  /** 结束时间；旧活动没有录，为空 */
  event_end_date?: string | null;
  capacity: number;
  /** 是否在首页对应板块展示 */
  show_on_home: boolean;
  /** 管理员录入的历史/线下报名数；online registrations remain in registered */
  base_registered?: number;
  /** 每场活动自定义的报名问题 */
  registration_fields?: EventRegistrationField[];
  registered: number;
  likes: number;
  favorites: number;
  views: number;
  base_likes: number;
  base_favorites: number;
  base_views: number;
  sort_order: number;
  created_at: string;
}

export type EventRegistrationFieldType = 'text' | 'textarea' | 'email' | 'phone' | 'select' | 'multiselect';

export interface EventRegistrationField {
  id: string;
  label: string;
  placeholder?: string;
  type: EventRegistrationFieldType;
  required: boolean;
  options?: string[];
}

export interface EventRegistrationAnswer {
  id: string;
  label: string;
  value: string | string[];
}

export interface EventRegistration {
  id: string;
  event_id: string;
  user_id: string | null;
  name: string;
  phone: string;
  wechat: string;
  note: string;
  created_at: string;
  updated_at: string;
  registration_answers?: EventRegistrationAnswer[];
  registration_consent_at?: string | null;
}

export interface EventRegistrationExportRow extends EventRegistration {
  event_title: string;
  event_title_en: string;
  event_date: string;
  city: string;
  theme: string;
  username: string | null;
  nickname: string | null;
  email: string | null;
}

export interface LevelConfig {
  level: number;
  title: string;
  title_en: string;
  xp_threshold: number;
  sort_order: number;
  /** 该等级可免费解锁的付费项目数量 */
  free_unlock_count: number;
}

export interface UnlockCountResult {
  total: number;
  used: number;
  remaining: number;
}

export interface UnlockProjectResult {
  success: boolean;
  reason?: 'not_found' | 'not_authenticated' | 'free_content' | 'admin' | 'tier' | 'already_unlocked' | 'no_quota' | 'quota_used';
  remaining?: number;
}

export interface MemberBenefit {
  id: string;
  tier: MemberTier;
  benefit_key: string;
  benefit_label: string;
  benefit_label_en: string;
  enabled: boolean;
  sort_order: number;
}

export interface SiteContent {
  id: string;
  section: string;
  key: string;
  value: string;
  value_en: string;
  image_url: string;
  updated_at: string;
}

export interface AssistantConfig {
  id: string;
  persona_name: string;
  persona_name_en: string;
  system_prompt: string;
  system_prompt_en: string;
  greeting: string;
  greeting_en: string;
  updated_at: string;
}

export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  tags: string;
  sort_order: number;
  created_at: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface UserCheckin {
  id: string;
  user_id: string;
  checkin_date: string;
  xp_awarded: number;
  created_at: string;
}

export interface ProjectFilterOption {
  id: string;
  group: 'scene' | 'maturity' | 'category';
  name: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
}

export interface EventFilterOption {
  id: string;
  group: 'city' | 'theme';
  name: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export interface SiteSetting {
  key: string;
  value: string;
  updated_at: string;
}

export type PromptCaseFilterGroup = 'category' | 'style' | 'scene';

export interface PromptCaseFilter {
  id: string;
  group: PromptCaseFilterGroup;
  name: string;
  name_en: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export type PromptCaseAspectRatio = '3:4' | '4:3' | '9:16' | '16:9' | '2.35:1';

export interface UserImageProvider {
  user_id: string;
  provider: string;
  base_url: string;
  model: string;
  default_size?: string;
  request_body_template?: string;
  created_at: string;
  updated_at: string;
}

export interface PromptCaseGeneration {
  id: string;
  prompt_case_id: string;
  image_url: string;
  prompt_text: string;
  created_at: string;
}

export interface PromptCase {
  id: string;
  title: string;
  title_en: string;
  description: string;
  description_en: string;
  prompt: string;
  prompt_en: string;
  cover_url: string;
  aspect_ratio: PromptCaseAspectRatio;
  category_id: string | null;
  style_id: string | null;
  scene_id: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: PromptCaseFilter;
  style?: PromptCaseFilter;
  scene?: PromptCaseFilter;
}
// ── 用户投稿与审核 ──────────────────────────────────
// 待审内容不进 cases / projects，只存在 content_submissions 里，
// 审核通过时由 review_submission() 落地到正式表。

export type SubmissionKind = 'case' | 'project' | 'discussion_post';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected' | 'draft';

/** 投稿里可编辑的字段。刻意不含 is_featured、base_likes、access_level
 *  这类运营字段——它们由管理员在后台控制，不接受用户提交。 */
export interface SubmissionPayload {
  title?: string;
  title_en?: string;
  summary?: string;
  summary_en?: string;
  cover_url?: string;
  video_url?: string;
  content?: string;
  content_en?: string;
  /** 案例专有 */
  category_id?: string | null;
  author?: string;
  author_en?: string;
  /** 讨论帖专有：纯文本正文与配图。正文不走富文本，
   *  开放发帖的板块若渲染用户提交的 HTML，就多一个注入面 */
  body?: string;
  images?: string[];
  /** 项目专有 */
  scene?: string;
  scene_en?: string;
  maturity?: string;
  maturity_en?: string;
  external_url?: string;
}

export interface ContentSubmission {
  id: string;
  kind: SubmissionKind;
  /** null = 新投稿；非 null = 对这条已发布内容的修改 */
  target_id: string | null;
  payload: SubmissionPayload;
  status: SubmissionStatus;
  submitted_by: string;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  /** 驳回理由；通过时也可留备注 */
  review_note: string;
  created_at: string;
  updated_at: string;
  /** 后台列表联表带出的投稿人信息 */
  submitter?: { nickname: string | null; username: string | null; avatar_url: string | null };
}

// ============ 分享讨论区：帖子与评论 ============

export interface DiscussionPost {
  id: string;
  title: string;
  body: string;
  cover_url: string;
  /** 配图，详情页排在正文前面 */
  images: string[];
  author_id: string | null;
  /** 发帖时的署名快照；profiles 的 RLS 不让游客读，所以冗余存一份 */
  author_name: string;
  author_avatar: string;
  is_pinned: boolean;
  /** 新分类；旧数据在迁移未生效时按「随想交流」兼容展示 */
  category?: string;
  likes_count?: number;
  favorites_count?: number;
  created_at: string;
  updated_at: string;
  /** 列表查询联表带出的评论数 */
  post_comments?: { count: number }[];
  discussion_reactions?: { count: number }[];
}

export interface PostComment {
  id: string;
  post_id: string;
  author_id: string | null;
  author_name: string;
  author_avatar: string;
  body: string;
  created_at: string;
}

// ============ 工具栏目：收录的站外 AI 工具 ============

export const AI_TOOL_CATEGORIES = ['图像处理', '文档办公', '音视频', '创意生成', '其他'] as const;
export type AiToolCategory = (typeof AI_TOOL_CATEGORIES)[number];

export interface AiTool {
  id: string;
  name: string;
  summary: string;
  /** 站外工具地址，点击在新标签页打开 */
  url: string;
  /** 封面图放在站点自己的 public/tools/ 下，不外链第三方图片 */
  cover_url: string;
  provider: string;
  category: AiToolCategory;
  sort_order: number;
  is_visible: boolean;
  created_at: string;
  updated_at: string;
}

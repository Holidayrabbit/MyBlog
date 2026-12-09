import type { LocalText, Text } from './text';

/**
 * 个人主页内容在 public/content/profile.json，由 /admin 的「简历」模块提交到仓库。
 * bullets 与技能行支持行内富文本：[文字](链接) 渲染为超链接，**文字** 渲染为加粗。
 * 空数组的区块不会出现在页面上。
 */

export type { Language, LocalText, Text } from './text';

export interface ResumeEntry {
  /** 时间段，如 '2025.09 - 2028.06' */
  period: Text;
  /** 条目标题：学校 / 论文或项目名 / 公司与项目名 */
  title: Text;
  /** 副标题（斜体展示）：学位、研究方向、承担角色等 */
  subtitle?: Text;
  /** 详细条目，支持 [文字](链接) 与 **加粗** */
  bullets?: Text[];
}

export interface Award {
  year?: string;
  name: Text;
  url?: string;
}

export interface ProfileLink {
  label: string;
  url: string;
}

export type ProfileSectionKey =
  | 'about'
  | 'interests'
  | 'education'
  | 'awards'
  | 'research'
  | 'projects'
  | 'internships'
  | 'skills';

export interface ProfileContent {
  name: LocalText;
  /** 相对 public/ 的图片路径 */
  avatar: string;
  role: LocalText;
  email: string;
  location: LocalText;
  links: ProfileLink[];
  /** 相对 public/ 的 PDF 路径 */
  resumePdf: string;
  about: Text[];
  interests: Text[];
  education: ResumeEntry[];
  awards: Award[];
  research: ResumeEntry[];
  projects: ResumeEntry[];
  internships: ResumeEntry[];
  skills: Text[];
  sectionTitles: Record<ProfileSectionKey, LocalText>;
}

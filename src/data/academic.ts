import type { Text } from './text';

/**
 * 学术页内容在 public/content/academic.json，由 /admin 的「学术」模块提交到仓库。
 * 初始条目只收录仓库简历或 arXiv 页面上能够核对的信息（When Agents See Differently，
 * arXiv:2609.16732；RoMac 计划投稿 TIFS；2025 年太湖奖学金与优秀毕业生）。
 */

export interface AcademicAuthor {
  name: string;
  affiliation: string;
  equalContribution?: boolean;
}

export interface AcademicPaper {
  title: string;
  authors: AcademicAuthor[];
  url: string;
  urlLabel: string;
  published: string;
  updated: string;
  /** 例如 v2。页面显示在更新日期前面。 */
  version?: string;
  category: string;
  status: Text;
  summary: Text;
}

export interface AcademicProject {
  title: Text;
  period: string;
  role: Text;
  status: Text;
  summary: Text;
}

export interface AcademicActivity {
  year: string;
  name: Text;
}

export interface AcademicContent {
  papers: AcademicPaper[];
  researchProjects: AcademicProject[];
  academicActivities: AcademicActivity[];
}

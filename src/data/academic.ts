import type { Text } from './profile';

/**
 * 学术页内容。只收录仓库简历或 arXiv 页面上能够核对的信息。
 *
 * When Agents See Differently（arXiv:2609.16732）：
 *   - 标题、作者顺序、日期来自 arXiv API（published 2026-09-15，updated 2026-11-06，v2）
 *   - Heng Li 与 Fulin Zhao 的共同一作标记来自 arXiv 摘要页的 * 与 “Equal contribution”，
 *     与简历中「共同一作」一致
 *   - 单位来自 arXiv 摘要页
 *   - 「已投稿 CCF-A 类会议」只出现在本仓库简历，会议名称未公开，这里不写具体会名
 *
 * RoMac：只来自本仓库简历。简历写的是「计划投稿 TIFS」，没有公开链接，
 * 因此不放链接，也不写成已投稿或已发表。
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

export const papers: AcademicPaper[] = [
  {
    title: 'When Agents See Differently: Exposing UI Desynchronization Threats in Mobile Agents',
    authors: [
      { name: 'Heng Li', affiliation: 'The Hong Kong Polytechnic University', equalContribution: true },
      { name: 'Fulin Zhao', affiliation: 'Huazhong University of Science and Technology', equalContribution: true },
      { name: 'Zhe Geng', affiliation: 'Huazhong University of Science and Technology' },
      { name: 'Zhiyuan Yao', affiliation: 'Huazhong University of Science and Technology' },
      { name: 'Wei Yuan', affiliation: 'Huazhong University of Science and Technology' },
      { name: 'Xiapu Luo', affiliation: 'The Hong Kong Polytechnic University' },
    ],
    url: 'https://arxiv.org/abs/2609.16732',
    urlLabel: 'arXiv:2609.16732',
    published: '2026-09-15',
    updated: '2026-11-06',
    category: 'cs.CR',
    status: {
      zh: 'arXiv 预印本。简历记载已投稿 CCF-A 类会议，会议名称未公开。',
      en: 'arXiv preprint. The résumé notes a submission to a CCF-A conference; the venue is not named.',
    },
    summary: {
      zh: '研究移动智能体中的人机界面不同步：应用可以在部署前嵌入扰动，让截图里的智能体看到用户难以察觉的界面内容，从而把操作引向攻击者指定的控件。赵甫霖为共同一作。',
      en: 'Studies human–agent UI desynchronization: an app can ship with perturbations that screenshot-based mobile agents observe but users do not readily notice, steering actions toward an attacker-chosen control. Fulin Zhao is a co-first author.',
    },
  },
];

export const researchProjects: AcademicProject[] = [
  {
    title: {
      zh: 'RoMac：鲁棒 Android 恶意软件家族分类框架',
      en: 'RoMac: A Robust Android Malware Family Classification Framework',
    },
    period: '2024.11 – 2025.08',
    role: { zh: '负责实验', en: 'Led experiments' },
    status: {
      zh: '计划投稿 IEEE Transactions on Information Forensics and Security (TIFS)。尚无公开论文链接。',
      en: 'Planned submission to IEEE Transactions on Information Forensics and Security (TIFS). No public paper link yet.',
    },
    summary: {
      zh: '面向 Android 恶意软件家族分类，针对高标签噪声和类别不均衡提升分类稳定性，并与 Mentormix 等深度学习方法做过对比实验。以上描述来自本站简历，没有超出简历的实验结果。',
      en: 'A robust Android malware family classifier aimed at high label noise and class imbalance, with comparison experiments against deep-learning methods such as Mentormix. This description follows the résumé on this site and does not add results beyond it.',
    },
  },
];

export const academicActivities: AcademicActivity[] = [
  { year: '2025', name: { zh: '太湖奖学金', en: 'Taihu Scholarship' } },
  { year: '2025', name: { zh: '华中科技大学优秀毕业生', en: 'Outstanding Graduate of HUST' } },
];

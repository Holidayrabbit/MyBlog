/** 中文约 400 字/分钟，英文约 200 词/分钟。代码块不计入正文阅读。 */
const CJK_PER_MINUTE = 400;
const WORDS_PER_MINUTE = 200;

export function readingTimeMinutes(markdown: string): number {
  const prose = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/~~~[\s\S]*?~~~/g, ' ')
    .replace(/`[^`\n]+`/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*]\([^)]*\)/g, ' ')
    .replace(/[#>*_~\-|[\]()]/g, ' ');

  const cjk = prose.match(/\p{Script=Han}/gu)?.length ?? 0;
  const words = prose
    .replace(/\p{Script=Han}/gu, ' ')
    .match(/[A-Za-z0-9]+(?:['’][A-Za-z0-9]+)?/g)?.length ?? 0;

  const minutes = cjk / CJK_PER_MINUTE + words / WORDS_PER_MINUTE;
  return Math.max(1, Math.round(minutes));
}

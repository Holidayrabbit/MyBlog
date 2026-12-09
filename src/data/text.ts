export type Language = 'zh' | 'en';

export interface LocalText {
  zh: string;
  en: string;
}

/** 两种语言共用的文字可以直接写字符串 */
export type Text = LocalText | string;

export function textOf(text: Text, lang: Language): string {
  return typeof text === 'string' ? text : text[lang] ?? '';
}

export function textPair(text: Text | undefined): { zh: string; en: string } {
  if (text == null) return { zh: '', en: '' };
  if (typeof text === 'string') return { zh: text, en: text };
  return { zh: text.zh ?? '', en: text.en ?? '' };
}

export function isBlankText(text: Text | undefined): boolean {
  const { zh, en } = textPair(text);
  return zh.trim() === '' && en.trim() === '';
}

export function optionalText(value: Text | undefined): Text | undefined {
  return isBlankText(value) ? undefined : value;
}

export function shortLabel(value: Text | undefined, fallback = ''): string {
  const { zh, en } = textPair(value);
  const text = (zh || en || fallback).replace(/\s+/g, ' ').trim();
  return text.length > 42 ? `${text.slice(0, 42)}…` : text;
}

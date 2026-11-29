import { parseScriptureFromHighlight } from '@/lib/verseParser';

export type LiveViewMode = 'slide' | 'document' | 'smart';
export type EffectiveLiveViewMode = Exclude<LiveViewMode, 'smart'>;

/** Smart view keeps short selections on slides and sends longer ones to Document View. */
export const SMART_SLIDE_MAX_SENTENCES = 2;

const ABBREVIATIONS = new Set([
  'mr', 'mrs', 'ms', 'dr', 'st', 'rev', 'prof', 'sr', 'jr',
  'e.g', 'i.e', 'etc', 'vs', 'cf', 'ca',
  'gen', 'ex', 'exod', 'lev', 'num', 'deut', 'josh', 'judg',
  'sam', 'kgs', 'chr', 'neh', 'est', 'ps', 'prov', 'eccl',
  'isa', 'jer', 'lam', 'ezek', 'dan', 'hos', 'obad', 'jon',
  'mic', 'nah', 'hab', 'zeph', 'hag', 'zech', 'mal', 'matt',
  'mk', 'lk', 'jn', 'rom', 'cor', 'gal', 'eph', 'phil', 'col',
  'thess', 'tim', 'tit', 'phlm', 'heb', 'jas', 'pet', 'jude',
]);

/**
 * Counts sentences without treating verse references, initials, or common
 * abbreviations as sentence endings. A final fragment still counts as one.
 */
export function countSentences(text: string): number {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return 0;

  const ending = /[.!?]+["'”’)\]]*(?=\s|$)/g;
  let count = 0;
  let lastEnd = 0;
  let match: RegExpExecArray | null;

  while ((match = ending.exec(normalized))) {
    if (match[0].startsWith('.')) {
      const before = normalized.slice(0, match.index);
      const word = before.match(/([A-Za-z]+(?:\.[A-Za-z]+)?)$/)?.[1]?.toLowerCase();
      if (word && (word.length === 1 || ABBREVIATIONS.has(word))) continue;
    }
    count += 1;
    lastEnd = match.index + match[0].length;
  }

  if (normalized.slice(lastEnd).trim()) count += 1;
  return count;
}

function hasMultipleScriptureVerses(text: string): boolean {
  const scripture = parseScriptureFromHighlight(text);
  if (!scripture) return false;

  // Trust an explicit reference range even when the selected wording is short.
  const range = scripture.reference.match(/[-–—]\s*(\d+)(?::(\d+))?/);
  if (range && (range[2] !== undefined || Number(range[1]) > scripture.startVerse)) return true;

  // Also recognize numbered verses when the reference itself has no range.
  const verseNumbers = new Set<number>();
  const marker = /\[(\d{1,3})\]|\bv\.?\s*(\d{1,3})\b/gi;
  let match: RegExpExecArray | null;
  while ((match = marker.exec(scripture.fullText))) {
    verseNumbers.add(Number(match[1] || match[2]));
    if (verseNumbers.size > 1) return true;
  }
  return false;
}

export function resolveLiveViewMode(
  mode: LiveViewMode | undefined,
  selectedText: string,
): EffectiveLiveViewMode {
  if (mode !== 'smart') return mode === 'document' ? 'document' : 'slide';
  if (hasMultipleScriptureVerses(selectedText)) return 'document';
  return countSentences(selectedText) > SMART_SLIDE_MAX_SENTENCES ? 'document' : 'slide';
}

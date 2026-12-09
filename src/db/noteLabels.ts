import { getDocumentByKey, getPublication } from './publications';
import { noteHasLocation } from './user';
import type { Note } from '@/types';

/**
 * Human-readable location for each note that points into a document,
 * e.g. "Salmos 23 · Almeida 1911". Notes without a location are omitted.
 */
export async function noteLabels(notes: Note[]): Promise<Record<number, string>> {
  const out: Record<number, string> = {};
  const cache = new Map<string, string>();
  for (const n of notes) {
    if (!noteHasLocation(n)) continue;
    const key = `${n.pubId}\u0000${n.docKey}`;
    let label = cache.get(key);
    if (label === undefined) {
      const [pub, doc] = await Promise.all([getPublication(n.pubId), getDocumentByKey(n.pubId, n.docKey)]);
      label = [doc?.title, pub?.shortTitle ?? pub?.title].filter(Boolean).join(' · ');
      cache.set(key, label);
    }
    if (label) out[n.id] = label;
  }
  return out;
}

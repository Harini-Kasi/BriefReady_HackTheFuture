/**
 * Builds non-overlapping renderable text segments from arbitrary overlapping
 * and repeated finding character ranges using boundary-point slicing.
 *
 * Guarantees safe plain-text rendering in React without dangerouslySetInnerHTML.
 */
export function buildEvidenceSegments(originalText, findings) {
  const text = typeof originalText === 'string' ? originalText : '';
  if (!text) return [];

  const validSpans = [];
  for (const f of findings || []) {
    if (f.status === 'Missing') continue;
    if (
      typeof f.sourceStart === 'number' &&
      typeof f.sourceEnd === 'number' &&
      f.sourceStart >= 0 &&
      f.sourceEnd <= text.length &&
      f.sourceEnd > f.sourceStart
    ) {
      validSpans.push({
        findingId: f.id,
        start: f.sourceStart,
        end: f.sourceEnd,
        status: f.status,
        scopeDisposition: f.scopeDisposition,
        priority: f.priority,
      });
    }
  }

  if (validSpans.length === 0) {
    return [{ start: 0, end: text.length, text, findingIds: [], primaryStatus: null, isExcluded: false }];
  }

  // Collect sorted unique boundary indices
  const points = new Set([0, text.length]);
  for (const span of validSpans) {
    points.add(span.start);
    points.add(span.end);
  }
  const sortedPoints = Array.from(points).sort((a, b) => a - b);

  const segments = [];
  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const start = sortedPoints[i];
    const end = sortedPoints[i + 1];
    if (end <= start) continue;

    const covering = validSpans.filter((s) => s.start <= start && s.end >= end);
    let primaryStatus = null;
    let isExcluded = false;

    if (covering.length > 0) {
      // Visual priority when overlapping: Unclear > Excluded > Confirmed
      if (covering.some((c) => c.status === 'Unclear')) {
        primaryStatus = 'Unclear';
      } else if (covering.some((c) => c.scopeDisposition === 'excluded')) {
        primaryStatus = 'Confirmed';
        isExcluded = true;
      } else {
        primaryStatus = 'Confirmed';
      }
    }

    segments.push({
      start,
      end,
      text: text.slice(start, end),
      findingIds: covering.map((c) => c.findingId),
      primaryStatus,
      isExcluded,
    });
  }

  return segments;
}

/**
 * Re-locate exact offsets when a user manually adds or edits a finding quote.
 */
export function locateQuoteClientSide(sourceText, quote) {
  if (!sourceText || !quote) return null;
  const trimmed = quote.trim();
  if (!trimmed) return null;

  let idx = sourceText.indexOf(trimmed);
  if (idx >= 0) {
    return { exactQuote: sourceText.slice(idx, idx + trimmed.length), sourceStart: idx, sourceEnd: idx + trimmed.length };
  }
  idx = sourceText.toLowerCase().indexOf(trimmed.toLowerCase());
  if (idx >= 0) {
    return { exactQuote: sourceText.slice(idx, idx + trimmed.length), sourceStart: idx, sourceEnd: idx + trimmed.length };
  }
  return null;
}

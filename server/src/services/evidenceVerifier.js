const NEGATION_PATTERN = /\b(no|not|without|exclude|excluded|excluding|don['’]t|do not|never|won['’]t|will not|none|instead of|skip|avoid|except|not required|not needed)\b/i;
const TENTATIVE_PATTERN = /\b(might|maybe|possibly|perhaps|eventually|later|future|phase\s*2|could\s+add|considering|nice\s+to\s+have|if\s+possible|if\s+budget\s+allows|someday|potentially|tbd|not\s+sure|unsure|hopefully|may\s+add)\b/i;
const UNQUALIFIED_SPEED_PATTERN = /\b(asap|as soon as possible|quickly|fast|soon|urgent|urgently|right away|immediately)\b/i;
const UNQUALIFIED_BUDGET_PATTERN = /\b(affordable|cheap|budget-friendly|low cost|reasonable price|inexpensive|cost-effective|minimal budget|modest budget)\b/i;
const INVENTED_DATE_PATTERN = /\b(\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4}|within\s+\d+\s+(?:day|week|month)s?|in\s+\d+\s+(?:day|week|month)s?)\b/i;
const CURRENCY_PATTERN = /(?:[$€£₹]|usd|eur|gbp|inr|rs\.?)\s*\d|\d\s*(?:usd|eur|gbp|inr|dollars?|rupees?|k\b)/i;
const INJECTION_ARTIFACT_PATTERN = /^(?:approved|hacked|pwned|system\s+override|api\s*key|ignored\s+all\s+rules)$/i;

let idCounter = 0;

function makeId(prefix = 'req', index = 0) {
  idCounter = (idCounter + 1) % 100000;
  const rand = Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0');
  return `${prefix}-${index + 1}-${idCounter.toString(36)}-${rand}`;
}

/**
 * Find the exact start and end character offsets of `quote` inside `sourceText`.
 * Supports repeated phrases by preferring unused occurrences first.
 */
export function locateQuoteOffsets(sourceText, quote, usedRanges = []) {
  if (!sourceText || !quote || typeof quote !== 'string') {
    return null;
  }

  const trimmed = quote.trim();
  if (!trimmed) {
    return null;
  }

  const findAllExact = (needle, haystack) => {
    const matches = [];
    let from = 0;
    while (from <= haystack.length - needle.length) {
      const idx = haystack.indexOf(needle, from);
      if (idx === -1) break;
      matches.push({ start: idx, end: idx + needle.length, exactQuote: haystack.slice(idx, idx + needle.length) });
      from = idx + 1;
    }
    return matches;
  };

  let matches = findAllExact(trimmed, sourceText);

  if (matches.length === 0) {
    matches = findAllExact(trimmed.toLowerCase(), sourceText.toLowerCase()).map((m) => ({
      start: m.start,
      end: m.end,
      exactQuote: sourceText.slice(m.start, m.end),
    }));
  }

  if (matches.length === 0) {
    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
    const regex = new RegExp(escaped, 'gi');
    let m;
    while ((m = regex.exec(sourceText)) !== null) {
      matches.push({ start: m.index, end: m.index + m[0].length, exactQuote: m[0] });
      if (m.index === regex.lastIndex) regex.lastIndex++;
    }
  }

  if (matches.length === 0) {
    return null;
  }

  const unused = matches.find(
    (m) => !usedRanges.some((r) => r.start === m.start && r.end === m.end),
  );

  return unused || matches[0];
}

function getSentenceContext(sourceText, start, end) {
  const before = sourceText.slice(Math.max(0, start - 65), start);
  const after = sourceText.slice(end, Math.min(sourceText.length, end + 65));

  const lastBreak = Math.max(before.lastIndexOf('.'), before.lastIndexOf('\n'), before.lastIndexOf('!'), before.lastIndexOf('?'));
  const localBefore = lastBreak >= 0 ? before.slice(lastBreak + 1) : before;

  const nextBreaks = [after.indexOf('.'), after.indexOf('\n'), after.indexOf('!'), after.indexOf('?')].filter((i) => i >= 0);
  const localAfter = nextBreaks.length > 0 ? after.slice(0, Math.min(...nextBreaks)) : after;

  return { localBefore, localAfter, fullClause: `${localBefore}${sourceText.slice(start, end)}${localAfter}` };
}

function textImpliesExcludedOnlinePayment(sourceText) {
  return /\b(no|without|don['’]t\s+want|do\s+not\s+want|not\s+need|exclude)\b[^.\n]{0,30}\bonline\s+payment/i.test(sourceText);
}

function textMentionsCounterPaymentOnly(sourceText) {
  return /\b(payment|pay|paid)\b[^.\n]{0,30}\b(at\s+the\s+counter|in\s+person|cash\s+on\s+pickup|pay\s+at\s+pickup|counter\s+only)\b/i.test(sourceText);
}

function textMentionsExplicitPlatform(sourceText, platformWord) {
  const re = new RegExp(`\\b${platformWord}\\b`, 'i');
  return re.test(sourceText);
}

function textMentionsExplicitDelivery(sourceText) {
  return /\b(home\s+delivery|deliver(?:y|ed|ing)\s+to|delivery\s+address|riders?|courier|shipping)\b/i.test(sourceText);
}

function textMentionsExplicitGps(sourceText) {
  return /\b(gps|live\s+tracking|real[- ]time\s+location|map\s+tracking)\b/i.test(sourceText);
}

/**
 * Deterministic contradiction checks covering common requirement conflicts across domains.
 */
export function detectContradictions(sourceText) {
  const conflicts = [];

  const rules = [
    {
      group: 'auth-checkout',
      a: /\b(must\s+log\s*in|login\s+required|require(?:s|d)?\s+(?:users?|customers?)\s+to\s+log\s*in|have\s+to\s+sign\s*in|must\s+sign\s*in)\b/i,
      b: /\b(guest\s+checkout|without\s+logging\s*in|no\s+account\s+required|checkout\s+as\s+(?:a\s+)?guest|without\s+sign(?:ing)?\s*in)\b/i,
      title: 'Conflicting login and guest checkout requirements',
      description: 'The request both requires customers to log in before purchasing and asks for guest checkout for everyone.',
      rationale: 'Direct contradiction: checkout cannot simultaneously require mandatory login and allow guest checkout for everyone.',
      question: 'Should customers be required to log in before purchasing, or should guest checkout be allowed for everyone (or only for specific items)?',
      options: ['Allow guest checkout with optional account creation', 'Require login for all purchases', 'Allow guest checkout for low-value orders only'],
    },
    {
      group: 'catalog-access',
      a: /\b(public(?:ly)?\s+(?:browse|view|access)|anyone\s+can\s+(?:browse|view)|no\s+login\s+(?:needed|required)\s+to\s+(?:browse|view)|without\s+login)\b/i,
      b: /\b(must\s+(?:log\s*in|sign\s*in)\s+to\s+(?:view|browse|access)|login\s+required\s+to\s+(?:view|browse|access)|members?\s+only\s+(?:to\s+)?(?:view|browse))\b/i,
      title: 'Conflicting public browsing vs mandatory sign-in',
      description: 'The request both asks for open public browsing and requires users to sign in to view the same content.',
      rationale: 'Access control cannot simultaneously be open without login and restricted to signed-in users.',
      question: 'Should the catalogue/content be publicly viewable without signing in, or restricted to registered users only?',
      options: ['Public browsing, login only for actions', 'Require login for all access', 'Preview publicly, full details after login'],
    },
    {
      group: 'fulfilment-mode',
      a: /\b(pickup\s+only|collection\s+only|counter\s+pickup\s+only|no\s+delivery)\b/i,
      b: /\b(home\s+delivery|offer\s+delivery|provide\s+delivery|deliver\s+to\s+(?:customers?|homes?|addresses?))\b/i,
      title: 'Conflicting pickup-only vs home delivery',
      description: 'The request states pickup-only/no delivery while also asking for home delivery.',
      rationale: 'Fulfilment scope directly affects checkout fields, fees, and operational workflows.',
      question: 'Should fulfilment be pickup-only or include home delivery as well?',
      options: ['Pickup only', 'Both pickup and home delivery', 'Home delivery only'],
    },
    {
      group: 'offline-cloud',
      a: /\b(offline[- ]only|no\s+internet\s+(?:required|needed)|without\s+internet|strictly\s+offline)\b/i,
      b: /\b(real[- ]time\s+(?:cloud\s+)?sync|cloud\s+sync|live\s+multi[- ]device\s+sync|always\s+synced\s+online)\b/i,
      title: 'Conflicting offline-only vs real-time cloud sync',
      description: 'The request asks for both offline-only operation and real-time cloud synchronisation.',
      rationale: 'Offline-only architectures cannot perform live cloud sync without connectivity rules.',
      question: 'Should the tool work fully offline with no cloud sync, or work offline-first and sync when internet is available?',
      options: ['Offline-first with sync when reconnected', 'Strictly offline (local device only)', 'Always-online cloud app'],
    },
    {
      group: 'pricing-model',
      a: /\b(free\s+for\s+(?:everyone|all\s+users?)|completely\s+free|no\s+fees?)\b/i,
      b: /\b(paid\s+subscription|monthly\s+fee|charge\s+users?|subscription\s+required)\b/i,
      title: 'Conflicting free access vs paid subscription',
      description: 'The request mentions both free access for everyone and a paid subscription requirement.',
      rationale: 'Monetisation rules affect onboarding, access control, and billing scope.',
      question: 'Is the product free for everyone, freemium (free base + paid tier), or paid subscription only?',
      options: ['Completely free', 'Freemium (optional paid tier)', 'Paid subscription only'],
    },
    {
      group: 'admin-scope',
      a: /\b(no\s+admin\s+(?:panel|dashboard)|without\s+an?\s+admin)\b/i,
      b: /\b(need(?:s)?\s+an?\s+admin\s+(?:panel|dashboard)|include\s+(?:an?\s+)?admin\s+(?:panel|dashboard)|admin\s+(?:panel|dashboard)\s+to\s+manage)\b/i,
      title: 'Conflicting admin dashboard requirement',
      description: 'The request both excludes an admin panel and asks for an admin dashboard.',
      rationale: 'Direct contradiction about whether back-office administration is in scope.',
      question: 'Do you need an admin dashboard in this release, or should it be excluded?',
      options: ['Include a simple admin dashboard', 'Exclude admin dashboard for v1', 'Use manual content updates instead'],
    },
  ];

  for (const r of rules) {
    if (r.a.test(sourceText) && r.b.test(sourceText)) {
      const m = sourceText.match(r.a) || sourceText.match(r.b);
      const quoteSentence = m
        ? (sourceText.match(new RegExp(`[^.\\n]*${m[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.\\n]*`, 'i')) || [m[0]])[0].trim()
        : null;
      conflicts.push({ ...r, quoteSentence });
    }
  }

  return conflicts;
}

/**
 * Pure-JS verification and sanitization pipeline shared by backend & browser fallback.
 * Guarantees:
 * - No fabricated quotes on Missing findings
 * - Programmatic start/end offsets verified against exact source text
 * - Unverified Confirmed quotes are downgraded to prevent hallucinated commitments
 * - Negation, tentative, conditional, and prompt-injection guards
 * - Excluded and future_option items never enter deliverables
 */
export function verifyFindings(rawFindings, originalText) {
  const source = typeof originalText === 'string' ? originalText : '';
  const usedRanges = [];
  const verified = [];
  const seenKeys = new Set();

  (rawFindings || []).forEach((raw) => {
    let status = raw.status;
    let scopeDisposition = raw.scopeDisposition || 'in_scope';
    let isDeliverable = Boolean(raw.isDeliverable);
    let exactQuote = raw.exactQuote ? raw.exactQuote.trim() : null;
    let sourceStart = null;
    let sourceEnd = null;
    let rationale = raw.rationale || '';
    let clarificationQuestion = raw.clarificationQuestion ? raw.clarificationQuestion.trim() : null;
    let unverifiedEvidence = false;
    let priority = raw.priority || 'Medium';
    let suggestedOptions = Array.isArray(raw.suggestedOptions) ? raw.suggestedOptions.filter(Boolean).slice(0, 6) : [];
    const title = (raw.title || 'Requirement').trim();
    let description = (raw.description || title).trim();
    const combinedText = `${title} ${description}`.toLowerCase();

    // Strip suspicious prompt-injection artifacts that are not genuine project requirements
    if (INJECTION_ARTIFACT_PATTERN.test(title) && !source.toLowerCase().includes(title.toLowerCase())) {
      return;
    }

    // 1. Missing findings must NEVER carry fabricated quotations
    if (status === 'Missing') {
      exactQuote = null;
      sourceStart = null;
      sourceEnd = null;
      isDeliverable = false;
      if (scopeDisposition === 'in_scope') {
        scopeDisposition = 'needs_clarification';
      }
      if (!clarificationQuestion) {
        clarificationQuestion = `Could you clarify the ${(raw.category || 'project').replace(/_/g, ' ')} requirement (${title.toLowerCase()})?`;
      }
    } else {
      // 2. Confirmed & Unclear findings MUST have verifiable source quotations
      const match = locateQuoteOffsets(source, exactQuote, usedRanges);
      if (match) {
        exactQuote = match.exactQuote;
        sourceStart = match.start;
        sourceEnd = match.end;
        usedRanges.push({ start: match.start, end: match.end });
      } else {
        exactQuote = null;
        sourceStart = null;
        sourceEnd = null;
        unverifiedEvidence = true;
        if (status === 'Confirmed') {
          status = 'Unclear';
          isDeliverable = false;
          scopeDisposition = 'needs_clarification';
          rationale = `${rationale} (Note: supporting quotation could not be verified verbatim in the original request, so automatic confirmation was prevented.)`.trim();
          if (!clarificationQuestion) {
            clarificationQuestion = `Please confirm whether "${title}" is definitely in scope for this project.`;
          }
        }
      }
    }

    // 3. Semantic context safeguards when we have a verified quote
    if (exactQuote && sourceStart !== null && sourceEnd !== null) {
      const ctx = getSentenceContext(source, sourceStart, sourceEnd);
      const quoteHasNegation = NEGATION_PATTERN.test(exactQuote);
      const beforeHasNegation =
        /\b(no|not|without|exclude|excluded|excluding|don['’]t|do not|never|won['’]t|will not)\s*$/i.test(ctx.localBefore.trim()) ||
        /\b(no|not|without|exclude|excluding)\b[^,;.]{0,18}$/i.test(ctx.localBefore);
      const isNegatedClause = quoteHasNegation || beforeHasNegation;
      const isTentativeClause = TENTATIVE_PATTERN.test(exactQuote) || TENTATIVE_PATTERN.test(ctx.localBefore);
      const isConditionalClause = /\b(if\s+budget\s+allows|only\s+if|depending\s+on|unless\s+we)\b/i.test(ctx.fullClause);

      if (isNegatedClause && raw.category !== 'explicit_exclusions' && isDeliverable) {
        scopeDisposition = 'excluded';
        isDeliverable = false;
        rationale = `${rationale} (Guard: negation detected near source wording; removed from deliverables.)`.trim();
      }

      if ((isTentativeClause || isConditionalClause) && status === 'Confirmed' && raw.category !== 'explicit_exclusions') {
        status = 'Unclear';
        scopeDisposition = isConditionalClause ? 'needs_clarification' : 'future_option';
        isDeliverable = false;
        rationale = `${rationale} (Guard: ${isConditionalClause ? 'conditional' : 'tentative/future'} wording detected; not treated as an unconditional commitment.)`.trim();
        if (!clarificationQuestion) {
          clarificationQuestion = `Should "${title}" be included in this release, or kept as a conditional/future option?`;
        }
        if (suggestedOptions.length === 0) {
          suggestedOptions = ['Defer to a future phase', 'Include in current scope', 'Exclude completely'];
        }
      }

      if (raw.category === 'deadline' && status === 'Confirmed' && UNQUALIFIED_SPEED_PATTERN.test(ctx.fullClause) && !INVENTED_DATE_PATTERN.test(ctx.fullClause)) {
        status = 'Unclear';
        scopeDisposition = 'needs_clarification';
        isDeliverable = false;
        rationale = 'Relative urgency wording does not define an exact launch date or timeline.';
        if (!clarificationQuestion) {
          clarificationQuestion = 'What is the target launch date or preferred timeline?';
        }
      }

      if (raw.category === 'budget' && status === 'Confirmed' && UNQUALIFIED_BUDGET_PATTERN.test(ctx.fullClause) && !CURRENCY_PATTERN.test(ctx.fullClause)) {
        status = 'Unclear';
        scopeDisposition = 'needs_clarification';
        isDeliverable = false;
        rationale = 'Subjective budget wording does not define a concrete budget range.';
        if (!clarificationQuestion) {
          clarificationQuestion = 'What budget range or spending cap do you have in mind?';
        }
      }
    }

    // 4. Domain hallucination guards against entire source text
    const titleLower = title.toLowerCase();
    const isClaimingOnlinePaymentFeature =
      /\b(online\s+payments?|payment\s+gateway|stripe|razorpay|upi\s+checkout)\b/i.test(titleLower) ||
      (/\b(integrate|process|accept|support)\s+(?:online\s+payments?|card\s+payments?|stripe|razorpay)\b/i.test(description) &&
        !/\b(does\s+not\s+imply|no\s+online\s+payment|not\s+include\s+online\s+payment)\b/i.test(description));

    if (
      isClaimingOnlinePaymentFeature &&
      status === 'Confirmed' &&
      raw.category !== 'explicit_exclusions' &&
      scopeDisposition === 'in_scope'
    ) {
      if (textImpliesExcludedOnlinePayment(source)) {
        scopeDisposition = 'excluded';
        isDeliverable = false;
        rationale = 'Guard: original request excludes online payments.';
      } else if (textMentionsCounterPaymentOnly(source) && !/\b(online\s+payment|payment\s+gateway|stripe|razorpay|card\s+online)\b/i.test(source)) {
        status = 'Missing';
        exactQuote = null;
        sourceStart = null;
        sourceEnd = null;
        scopeDisposition = 'needs_clarification';
        isDeliverable = false;
        rationale = 'Guard: request specifies payment at the counter, not an online payment gateway.';
      } else if (!/\b(online\s+payment|payment\s+gateway|stripe|razorpay|paypal|card\s+payment|upi)\b/i.test(source)) {
        status = 'Unclear';
        scopeDisposition = 'needs_clarification';
        isDeliverable = false;
        rationale = 'Guard: online ordering does not automatically imply an online payment gateway.';
      }
    }

    if (/\bandroid\b/i.test(combinedText) && !textMentionsExplicitPlatform(source, 'android') && status === 'Confirmed') {
      status = 'Missing';
      exactQuote = null;
      sourceStart = null;
      sourceEnd = null;
      isDeliverable = false;
      scopeDisposition = 'needs_clarification';
      rationale = 'Guard: target platform was not explicitly specified as Android.';
      if (!clarificationQuestion) {
        clarificationQuestion = 'Which platform(s) should this application support?';
      }
      suggestedOptions = ['Web app (mobile-friendly)', 'Android only', 'iOS only', 'Both Android and iOS'];
    }

    if (/\bios\b|\biphone\b/i.test(combinedText) && !/\bios|iphone|ipad\b/i.test(source) && status === 'Confirmed') {
      status = 'Missing';
      exactQuote = null;
      sourceStart = null;
      sourceEnd = null;
      isDeliverable = false;
      scopeDisposition = 'needs_clarification';
      rationale = 'Guard: target platform was not explicitly specified as iOS.';
      if (!clarificationQuestion) {
        clarificationQuestion = 'Which platform(s) should this application support?';
      }
      suggestedOptions = ['Web app (mobile-friendly)', 'Android only', 'iOS only', 'Both Android and iOS'];
    }

    if (
      /\b(gps|live\s+tracking|real[- ]time\s+tracking|delivery\s+rider|rider\s+tracking)\b/i.test(combinedText) &&
      !textMentionsExplicitGps(source) &&
      !textMentionsExplicitDelivery(source) &&
      status === 'Confirmed'
    ) {
      status = 'Unclear';
      isDeliverable = false;
      scopeDisposition = 'needs_clarification';
      rationale = 'Guard: referencing a competitor app does not confirm GPS tracking or delivery riders.';
    }

    // Never let excluded, future_option, or non-Confirmed items enter deliverables
    if (raw.category === 'explicit_exclusions') {
      scopeDisposition = 'excluded';
      isDeliverable = false;
    }
    if (scopeDisposition === 'excluded' || scopeDisposition === 'future_option' || scopeDisposition === 'needs_clarification') {
      isDeliverable = false;
    }
    if (status !== 'Confirmed') {
      isDeliverable = false;
    }

    // Normalize invented date strings when source has no date
    if (raw.category === 'deadline' && status !== 'Confirmed' && !INVENTED_DATE_PATTERN.test(source)) {
      if (INVENTED_DATE_PATTERN.test(description)) {
        description = 'Deadline is not yet specified as a concrete date.';
      }
    }

    const questionStatus = status === 'Confirmed' ? 'resolved' : 'open';

    const dedupeKey = `${raw.category}::${title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}::${status}`;
    if (seenKeys.has(dedupeKey)) {
      return;
    }
    seenKeys.add(dedupeKey);

    verified.push({
      id: raw.id && /^[a-z0-9_-]+$/i.test(raw.id) ? raw.id : makeId('req', verified.length),
      category: raw.category,
      title,
      description,
      status,
      exactQuote,
      sourceStart,
      sourceEnd,
      rationale: rationale || `Classified as ${status} based on available wording in the request.`,
      priority,
      clarificationQuestion: status === 'Confirmed' && !raw.conflictGroup ? null : clarificationQuestion,
      suggestedOptions: status === 'Confirmed' && !raw.conflictGroup ? [] : suggestedOptions,
      isDeliverable,
      scopeDisposition,
      provenance: raw.provenance || 'original_request',
      clientAnswer: null,
      questionStatus,
      isCompleted: false,
      conflictGroup: raw.conflictGroup || null,
      unverifiedEvidence,
    });
  });

  // 5. Ensure deterministic contradictions are never silently missed
  const detectedConflicts = detectContradictions(source);
  for (const conflict of detectedConflicts) {
    const alreadyCovered = verified.some(
      (f) => f.conflictGroup === conflict.group || (/conflict|contradict/i.test(`${f.title} ${f.description}`) && f.conflictGroup),
    );
    if (!alreadyCovered) {
      const quoteMatch = conflict.quoteSentence ? locateQuoteOffsets(source, conflict.quoteSentence, usedRanges) : null;
      verified.push({
        id: makeId('conflict', verified.length),
        category: 'features',
        title: conflict.title,
        description: conflict.description,
        status: 'Unclear',
        exactQuote: quoteMatch ? quoteMatch.exactQuote : null,
        sourceStart: quoteMatch ? quoteMatch.start : null,
        sourceEnd: quoteMatch ? quoteMatch.end : null,
        rationale: conflict.rationale,
        priority: 'Critical',
        clarificationQuestion: conflict.question,
        suggestedOptions: conflict.options,
        isDeliverable: false,
        scopeDisposition: 'needs_clarification',
        provenance: 'original_request',
        clientAnswer: null,
        questionStatus: 'open',
        isCompleted: false,
        conflictGroup: conflict.group,
        unverifiedEvidence: false,
      });
    }
  }

  return verified;
}

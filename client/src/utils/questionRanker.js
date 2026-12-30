const PRIORITY_RANK = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const CATEGORY_IMPACT = {
  project_objective: 10,
  explicit_exclusions: 9,
  platform: 8,
  deadline: 8,
  features: 7,
  deliverables: 7,
  budget: 6,
  content_requirements: 6,
  responsibilities: 6,
  dependencies: 6,
  integrations: 5,
  constraints: 5,
  acceptance_criteria: 4,
  target_users: 4,
  design_preferences: 2,
};

const WHY_IT_MATTERS = {
  project_objective: 'Aligns everyone on the core goal before scoping features or estimating effort.',
  target_users: 'Determines user flows, accessibility priorities, and content tone.',
  deliverables: 'Defines the exact outputs you will receive and prevents scope creep.',
  features: 'Clarifies functional behaviour so development does not rely on assumptions.',
  platform: 'Choosing web, Android, or iOS directly impacts cost, timeline, and tooling.',
  design_preferences: 'Avoids subjective rework by establishing clear visual direction upfront.',
  constraints: 'Surfaces hard rules that shape architecture and workflow decisions.',
  budget: 'Ensures proposed solutions and third-party tools fit your spending range.',
  deadline: 'Sets realistic milestones and identifies what fits in the first release.',
  content_requirements: 'Clarifies asset readiness to avoid launch bottlenecks.',
  responsibilities: 'Prevents gaps over who provides copy, images, accounts, or approvals.',
  integrations: 'External services may add fees, accounts, security review, or build time.',
  acceptance_criteria: 'Creates a shared, testable definition of when the project is complete.',
  dependencies: 'Identifies domain, hosting, API, or migration prerequisites early.',
  explicit_exclusions: 'Keeps out-of-scope items clearly separated from deliverables.',
};

export function hasConfirmedPickupOnly(findings) {
  return (findings || []).some(
    (f) =>
      f.status === 'Confirmed' &&
      f.scopeDisposition === 'in_scope' &&
      /\b(pickup\s+only|counter\s+pickup|collect\s+at\s+(?:the\s+)?counter|pay\s+at\s+(?:the\s+)?counter\s+only|no\s+delivery)\b/i.test(
        `${f.title} ${f.description} ${f.exactQuote || ''} ${f.clientAnswer || ''}`,
      ),
  );
}

export function hasConfirmedDelivery(findings) {
  return (findings || []).some(
    (f) =>
      f.status === 'Confirmed' &&
      f.scopeDisposition === 'in_scope' &&
      /\b(home\s+delivery|provide\s+delivery|deliver(?:y|ed)\s+to|delivery\s+available)\b/i.test(
        `${f.title} ${f.description} ${f.exactQuote || ''} ${f.clientAnswer || ''}`,
      ),
  );
}

export function hasExcludedOnlinePayments(findings) {
  return (findings || []).some(
    (f) =>
      f.scopeDisposition === 'excluded' &&
      /\b(online\s+payments?|payment\s+gateway|no\s+payments?)\b/i.test(`${f.title} ${f.description} ${f.exactQuote || ''}`),
  );
}

function isDeliveryDetailQuestion(f) {
  return /\b(delivery\s+address(?:es)?|delivery\s+riders?|riders?|rider\s+tracking|courier|shipping\s+address(?:es)?|delivery\s+areas?|delivery\s+zones?|delivery\s+fees?)\b/i.test(
    `${f.title} ${f.clarificationQuestion || ''}`,
  );
}

function isPaymentSetupQuestion(f) {
  return /\b(payment\s+gateway|stripe|razorpay|card\s+processing|online\s+payment\s+provider)\b/i.test(
    `${f.title} ${f.clarificationQuestion || ''}`,
  );
}

/**
 * Deterministic adaptive question prioritisation derived directly from findings.
 * - Suppresses irrelevant conditional questions (e.g. pickup-only suppresses delivery/rider Qs).
 * - Deduplicates identical questions.
 * - Returns both active (unresolved) and resolved lists for UI transparency.
 */
export function deriveAdaptiveQuestions(findings) {
  const list = findings || [];
  const pickupOnly = hasConfirmedPickupOnly(list);
  const deliveryConfirmed = hasConfirmedDelivery(list);
  const paymentsExcluded = hasExcludedOnlinePayments(list);

  const seenQuestions = new Set();
  const active = [];
  const resolved = [];
  const suppressed = [];

  for (const f of list) {
    const questionText = (f.clarificationQuestion || '').trim();
    if (!questionText) continue;

    // Normalize for deduplication
    const normKey = questionText.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenQuestions.has(normKey)) continue;
    seenQuestions.add(normKey);

    const isResolved = f.questionStatus === 'resolved' || (f.status === 'Confirmed' && !f.conflictGroup && f.clientAnswer);

    if (isResolved) {
      resolved.push({
        id: f.id,
        findingId: f.id,
        findingTitle: f.title,
        category: f.category,
        priority: f.priority,
        question: questionText,
        whyItMatters: WHY_IT_MATTERS[f.category] || 'Clarifies project scope and delivery expectations.',
        suggestedOptions: f.suggestedOptions || [],
        status: 'resolved',
        answer: f.clientAnswer || null,
        provenance: f.provenance,
      });
      continue;
    }

    // Only keep questions tied to unresolved findings or explicit conflicts
    if (f.status === 'Confirmed' && !f.conflictGroup) continue;

    // Adaptive conditional suppression rules
    if (pickupOnly && !deliveryConfirmed && isDeliveryDetailQuestion(f)) {
      suppressed.push({
        id: f.id,
        question: questionText,
        reason: 'Suppressed because pickup-only fulfilment is confirmed.',
      });
      continue;
    }

    if (paymentsExcluded && f.scopeDisposition !== 'future_option' && isPaymentSetupQuestion(f)) {
      suppressed.push({
        id: f.id,
        question: questionText,
        reason: 'Suppressed because online payments are explicitly excluded.',
      });
      continue;
    }

    let score = (PRIORITY_RANK[f.priority] || 2) * 100;
    score += CATEGORY_IMPACT[f.category] || 3;
    if (f.conflictGroup) score += 80;
    if (f.status === 'Unclear') score += 15;
    if (f.unverifiedEvidence) score += 10;
    if (f.questionStatus === 'undecided') score -= 40;

    active.push({
      id: f.id,
      findingId: f.id,
      findingTitle: f.title,
      findingStatus: f.status,
      category: f.category,
      priority: f.priority,
      question: questionText,
      whyItMatters: f.conflictGroup
        ? 'Conflicting commitments block implementation and must be resolved first.'
        : WHY_IT_MATTERS[f.category] || 'Clarifies project scope and prevents rework.',
      suggestedOptions: f.suggestedOptions || [],
      status: f.questionStatus === 'undecided' ? 'undecided' : 'open',
      answer: f.clientAnswer || '',
      score,
      conflictGroup: f.conflictGroup || null,
      exactQuote: f.exactQuote || null,
    });
  }

  active.sort((a, b) => b.score - a.score);

  return { active, resolved, suppressed };
}

/**
 * Single source of truth selector for Deliverables.
 * ONLY Confirmed, in_scope, isDeliverable items enter the checklist.
 */
export function deriveDeliverables(findings) {
  const seen = new Set();
  const committed = [];
  const unresolved = [];
  const excluded = [];

  for (const f of findings || []) {
    if (f.scopeDisposition === 'excluded' || f.category === 'explicit_exclusions') {
      excluded.push(f);
      continue;
    }

    if (f.status === 'Confirmed' && f.scopeDisposition === 'in_scope' && f.isDeliverable) {
      const key = `${f.category}::${f.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()}`;
      if (!seen.has(key)) {
        seen.add(key);
        committed.push(f);
      }
      continue;
    }

    if (f.status === 'Unclear' || f.status === 'Missing' || f.scopeDisposition === 'future_option') {
      unresolved.push(f);
    }
  }

  return { committed, unresolved, excluded };
}

export function deriveCounts(findings) {
  const list = findings || [];
  let confirmed = 0;
  let unclear = 0;
  let missing = 0;

  for (const f of list) {
    if (f.status === 'Confirmed') confirmed++;
    else if (f.status === 'Unclear') unclear++;
    else if (f.status === 'Missing') missing++;
  }

  return { confirmed, unclear, missing, total: list.length };
}

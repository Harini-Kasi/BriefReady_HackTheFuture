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

function isPickupOnlyConfirmed(findings) {
  return findings.some(
    (f) =>
      f.status === 'Confirmed' &&
      f.scopeDisposition === 'in_scope' &&
      /\b(pickup\s+only|counter\s+pickup|collect\s+at\s+(?:the\s+)?counter|pay\s+at\s+(?:the\s+)?counter\s+only)\b/i.test(
        `${f.title} ${f.description} ${f.exactQuote || ''} ${f.clientAnswer || ''}`,
      ),
  );
}

function isOnlinePaymentsExcluded(findings) {
  return findings.some(
    (f) =>
      f.scopeDisposition === 'excluded' &&
      /\b(online\s+payments?|payment\s+gateway)\b/i.test(`${f.title} ${f.description} ${f.exactQuote || ''}`),
  );
}

function isDeliveryQuestion(finding) {
  return /\b(delivery\s+address(?:es)?|delivery\s+riders?|riders?|rider\s+tracking|home\s+delivery|courier|shipping\s+address(?:es)?)\b/i.test(
    `${finding.title} ${finding.clarificationQuestion || ''}`,
  );
}

function isPaymentGatewayQuestion(finding) {
  return /\b(payment\s+gateway|stripe|razorpay|card\s+processing|online\s+payment\s+provider)\b/i.test(
    `${finding.title} ${finding.clarificationQuestion || ''}`,
  );
}

/**
 * Deterministic adaptive question prioritisation and conditional suppression.
 */
export function rankQuestions(findings) {
  const pickupOnly = isPickupOnlyConfirmed(findings);
  const noOnlinePayments = isOnlinePaymentsExcluded(findings);

  const candidates = findings.filter((f) => {
    if (!f.clarificationQuestion) return false;
    if (f.status === 'Confirmed' && !f.conflictGroup) return false;
    if (f.questionStatus === 'resolved') return false;
    if (pickupOnly && isDeliveryQuestion(f)) return false;
    if (noOnlinePayments && isPaymentGatewayQuestion(f) && f.scopeDisposition !== 'future_option') return false;
    return true;
  });

  return candidates
    .map((f) => {
      let score = (PRIORITY_RANK[f.priority] || 2) * 100;
      score += CATEGORY_IMPACT[f.category] || 3;
      if (f.conflictGroup) score += 80;
      if (f.status === 'Unclear') score += 15;
      if (f.unverifiedEvidence) score += 10;
      if (f.questionStatus === 'undecided') score -= 40;
      return { findingId: f.id, score, priority: f.priority };
    })
    .sort((a, b) => b.score - a.score);
}

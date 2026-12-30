const TBC = 'To be confirmed';

function formatItemLine(f) {
  const base = f.clientAnswer ? `${f.title}: ${f.clientAnswer}` : f.description || f.title;
  return base.trim();
}

export const BRIEF_SECTION_DEFS = [
  { key: 'overview', title: 'Project Overview' },
  { key: 'targetUsers', title: 'Target Users' },
  { key: 'confirmedScope', title: 'Confirmed Scope' },
  { key: 'functionalRequirements', title: 'Functional Requirements' },
  { key: 'deliverables', title: 'Deliverables' },
  { key: 'constraints', title: 'Constraints' },
  { key: 'timeline', title: 'Timeline' },
  { key: 'budget', title: 'Budget' },
  { key: 'responsibilities', title: 'Responsibilities' },
  { key: 'acceptanceCriteria', title: 'Acceptance Criteria' },
  { key: 'excludedItems', title: 'Explicitly Excluded Items' },
  { key: 'openDecisions', title: 'Open Decisions' },
];

/**
 * Generates the structured Project Brief from confirmed findings + open items,
 * respecting manual section overrides without overwriting unrelated edits.
 */
export function buildBriefSections(findings, briefOverrides = {}) {
  const list = findings || [];
  const confirmedInScope = list.filter((f) => f.status === 'Confirmed' && f.scopeDisposition === 'in_scope');
  const excluded = list.filter((f) => f.scopeDisposition === 'excluded' || f.category === 'explicit_exclusions');
  const openItems = list.filter((f) => f.status !== 'Confirmed' && f.scopeDisposition !== 'excluded');

  const linesFor = (predicate, emptyText = TBC) => {
    const items = confirmedInScope.filter(predicate);
    if (items.length === 0) return emptyText;
    return items.map((f) => `• ${formatItemLine(f)}`).join('\n');
  };

  const generated = {
    overview: (() => {
      const obj = confirmedInScope.filter((f) => f.category === 'project_objective');
      if (obj.length === 0) return TBC;
      return obj.map((f) => formatItemLine(f)).join('\n');
    })(),
    targetUsers: linesFor((f) => f.category === 'target_users'),
    confirmedScope: (() => {
      const items = confirmedInScope.filter((f) => ['project_objective', 'platform', 'deliverables', 'features', 'integrations'].includes(f.category));
      if (items.length === 0) return TBC;
      return items.map((f) => `• ${f.title}${f.clientAnswer ? ` — ${f.clientAnswer}` : ''}`).join('\n');
    })(),
    functionalRequirements: linesFor((f) => ['features', 'integrations', 'platform'].includes(f.category)),
    deliverables: linesFor((f) => f.isDeliverable),
    constraints: linesFor((f) => ['constraints', 'dependencies', 'design_preferences'].includes(f.category)),
    timeline: linesFor((f) => f.category === 'deadline'),
    budget: linesFor((f) => f.category === 'budget'),
    responsibilities: linesFor((f) => ['responsibilities', 'content_requirements'].includes(f.category)),
    acceptanceCriteria: linesFor((f) => f.category === 'acceptance_criteria'),
    excludedItems:
      excluded.length > 0
        ? excluded.map((f) => `• ${f.title}: ${f.description}`).join('\n')
        : 'None explicitly stated.',
    openDecisions:
      openItems.length > 0
        ? openItems
            .map((f) => `• [${f.status}] ${f.title}${f.clarificationQuestion ? ` — ${f.clarificationQuestion}` : ''}`)
            .join('\n')
        : 'No unresolved decisions remaining.',
  };

  return BRIEF_SECTION_DEFS.map((def) => {
    const hasOverride = Object.prototype.hasOwnProperty.call(briefOverrides, def.key);
    const content = hasOverride ? briefOverrides[def.key] : generated[def.key];
    return {
      key: def.key,
      title: def.title,
      content,
      generatedContent: generated[def.key],
      isManualEdit: hasOverride,
      isTbc: content.trim() === TBC,
    };
  });
}

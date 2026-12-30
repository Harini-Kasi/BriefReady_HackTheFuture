import { describe, it, expect } from 'vitest';
import { buildEvidenceSegments } from '../utils/evidenceSegments.js';
import { deriveAdaptiveQuestions, deriveDeliverables } from '../utils/questionRanker.js';
import { buildBriefSections } from '../utils/briefBuilder.js';
import { formatBriefAsMarkdown, formatChecklistAsText } from '../utils/exporters.js';

describe('buildEvidenceSegments', () => {
  it('handles overlapping spans without losing characters', () => {
    const text = 'Build a modern bakery website.';
    const findings = [
      { id: 'f1', status: 'Confirmed', sourceStart: 8, sourceEnd: 29, scopeDisposition: 'in_scope' },
      { id: 'f2', status: 'Unclear', sourceStart: 8, sourceEnd: 14, scopeDisposition: 'needs_clarification' },
    ];
    const segs = buildEvidenceSegments(text, findings);
    expect(segs.map((s) => s.text).join('')).toBe(text);
    const modernSeg = segs.find((s) => s.text === 'modern');
    expect(modernSeg.findingIds).toContain('f1');
    expect(modernSeg.findingIds).toContain('f2');
    expect(modernSeg.primaryStatus).toBe('Unclear');
  });

  it('ignores Missing findings even if offsets are present', () => {
    const text = 'Build a website.';
    const segs = buildEvidenceSegments(text, [
      { id: 'm1', status: 'Missing', sourceStart: 0, sourceEnd: 5 },
    ]);
    expect(segs).toHaveLength(1);
    expect(segs[0].findingIds).toHaveLength(0);
  });
});

describe('deriveDeliverables & deriveAdaptiveQuestions', () => {
  it('keeps only Confirmed in-scope deliverables and deduplicates', () => {
    const findings = [
      { id: '1', category: 'deliverables', title: 'Cake gallery', status: 'Confirmed', scopeDisposition: 'in_scope', isDeliverable: true },
      { id: '2', category: 'deliverables', title: 'Cake gallery', status: 'Confirmed', scopeDisposition: 'in_scope', isDeliverable: true },
      { id: '3', category: 'explicit_exclusions', title: 'Online payments', status: 'Confirmed', scopeDisposition: 'excluded', isDeliverable: true },
      { id: '4', category: 'integrations', title: 'Coupons later', status: 'Unclear', scopeDisposition: 'future_option', isDeliverable: false },
    ];
    const { committed, unresolved, excluded } = deriveDeliverables(findings);
    expect(committed).toHaveLength(1);
    expect(committed[0].title).toBe('Cake gallery');
    expect(excluded).toHaveLength(1);
    expect(unresolved).toHaveLength(1);
  });

  it('suppresses delivery questions when pickup-only is confirmed', () => {
    const findings = [
      { id: '1', category: 'constraints', title: 'Pickup only', description: 'Orders are pickup only', status: 'Confirmed', scopeDisposition: 'in_scope' },
      { id: '2', category: 'features', title: 'Delivery address', status: 'Missing', priority: 'High', clarificationQuestion: 'Should we collect delivery address and assign riders?' },
      { id: '3', category: 'deadline', title: 'Launch date', status: 'Missing', priority: 'High', clarificationQuestion: 'What is the target launch date?' },
    ];
    const { active, suppressed } = deriveAdaptiveQuestions(findings);
    expect(active.map((q) => q.id)).toEqual(['3']);
    expect(suppressed).toHaveLength(1);
  });
});

describe('buildBriefSections & exporters', () => {
  it('preserves manual edits and displays To be confirmed for unresolved fields', () => {
    const findings = [
      { id: '1', category: 'project_objective', title: 'Bakery site', description: 'Build a bakery site.', status: 'Confirmed', scopeDisposition: 'in_scope', isDeliverable: true },
    ];
    const sections = buildBriefSections(findings, { timeline: 'Target Q2 2027 (edited)' });
    const timeline = sections.find((s) => s.key === 'timeline');
    const budget = sections.find((s) => s.key === 'budget');

    expect(timeline.content).toBe('Target Q2 2027 (edited)');
    expect(timeline.isManualEdit).toBe(true);
    expect(budget.content).toBe('To be confirmed');
    expect(budget.isTbc).toBe(true);
  });

  it('exports latest edited state to Markdown and checklist text', () => {
    const state = {
      projectTitle: 'Updated Bakery Brief',
      modeLabel: 'Manual review',
      briefOverrides: { overview: 'Custom edited overview.' },
      findings: [
        { id: '1', category: 'deliverables', title: 'Cake gallery', description: 'Show cakes', status: 'Confirmed', scopeDisposition: 'in_scope', isDeliverable: true, isCompleted: true },
        { id: '2', category: 'explicit_exclusions', title: 'No online payments', description: 'Excluded', status: 'Confirmed', scopeDisposition: 'excluded', isDeliverable: false },
      ],
    };
    const md = formatBriefAsMarkdown(state);
    expect(md).toContain('# Updated Bakery Brief');
    expect(md).toContain('Custom edited overview.');
    expect(md).toContain('- [x] **Cake gallery**');
    expect(md).toContain('No online payments');

    const checklist = formatChecklistAsText(state.findings);
    expect(checklist).toContain('[x] Cake gallery');
    expect(checklist).toContain('EXPLICITLY EXCLUDED:');
  });
});

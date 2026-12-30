import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App.jsx';

const mockBakeryResponse = {
  mode: 'local',
  modeLabel: 'Local Analysis — Limited Accuracy',
  fallbackReason: null,
  projectTitle: 'Bakery website',
  summary: 'Identified 4 confirmed items and 3 open decisions.',
  findings: [
    {
      id: 'f-obj',
      category: 'project_objective',
      title: 'Bakery website',
      description: 'Client explicitly requested a bakery website.',
      status: 'Confirmed',
      exactQuote: 'bakery website',
      sourceStart: 8,
      sourceEnd: 22,
      rationale: 'Explicitly stated.',
      priority: 'Critical',
      clarificationQuestion: null,
      suggestedOptions: [],
      isDeliverable: true,
      scopeDisposition: 'in_scope',
      provenance: 'original_request',
      questionStatus: 'resolved',
      isCompleted: false,
    },
    {
      id: 'f-gal',
      category: 'deliverables',
      title: 'Cake gallery',
      description: 'Display a gallery of cakes.',
      status: 'Confirmed',
      exactQuote: 'cake gallery',
      sourceStart: 30,
      sourceEnd: 42,
      rationale: 'Explicitly stated.',
      priority: 'High',
      clarificationQuestion: null,
      suggestedOptions: [],
      isDeliverable: true,
      scopeDisposition: 'in_scope',
      provenance: 'original_request',
      questionStatus: 'resolved',
      isCompleted: false,
    },
    {
      id: 'f-excl',
      category: 'explicit_exclusions',
      title: 'No online payments',
      description: 'Online payments are explicitly excluded.',
      status: 'Confirmed',
      exactQuote: 'No online payments.',
      sourceStart: 82,
      sourceEnd: 101,
      rationale: 'Explicit exclusion.',
      priority: 'High',
      clarificationQuestion: null,
      suggestedOptions: [],
      isDeliverable: false,
      scopeDisposition: 'excluded',
      provenance: 'original_request',
      questionStatus: 'resolved',
      isCompleted: false,
    },
    {
      id: 'f-budget',
      category: 'budget',
      title: 'Budget range not specified',
      description: 'No project budget was stated.',
      status: 'Missing',
      exactQuote: null,
      sourceStart: null,
      sourceEnd: null,
      rationale: 'Not mentioned.',
      priority: 'High',
      clarificationQuestion: 'What is your budget range for this website?',
      suggestedOptions: ['$1,000–$3,000', 'Open to estimate'],
      isDeliverable: false,
      scopeDisposition: 'needs_clarification',
      provenance: 'original_request',
      questionStatus: 'open',
      isCompleted: false,
    },
  ],
};

beforeEach(() => {
  global.fetch = vi.fn(async (url) => {
    if (String(url).includes('/api/health')) {
      return { ok: true, json: async () => ({ status: 'ok', geminiConfigured: false }) };
    }
    if (String(url).includes('/api/analyze')) {
      return { ok: true, json: async () => mockBakeryResponse };
    }
    return { ok: false, json: async () => ({}) };
  });
});

describe('BriefReady interactive workspace', () => {
  it('validates empty input accessibly', async () => {
    render(<App />);
    const btn = screen.getByRole('button', { name: /analyse request/i });
    fireEvent.click(btn);
    expect(await screen.findByRole('alert')).toHaveTextContent(/please paste or type/i);
  });

  it('populates sample request, analyses, demotes deliverable, answers question & supports undo', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Populate Bakery sample
    await user.click(screen.getByRole('button', { name: /bakery website/i }));
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    // Should enter Workspace with local mode banner
    expect(await screen.findByText('Local Analysis — Limited Accuracy')).toBeInTheDocument();

    // Check Deliverables tab initially has Cake gallery & NOT No online payments in checklist
    await user.click(screen.getByRole('tab', { name: /deliverables/i }));
    expect(screen.getByText('Cake gallery')).toBeInTheDocument();
    expect(screen.getByText(/Explicitly excluded from scope/i)).toBeInTheDocument();

    // Demote Cake gallery from Deliverables -> Unclear
    const moveButtons = screen.getAllByRole('button', { name: /move to unclear/i });
    expect(moveButtons).toHaveLength(2);
    await user.click(moveButtons[1]); // second item is Cake gallery
    expect(screen.getAllByRole('button', { name: /move to unclear/i })).toHaveLength(1);
    expect(screen.getByText(/0 of 1 completed/i)).toBeInTheDocument();

    // Undo should restore Cake gallery to deliverables
    await user.click(screen.getByRole('button', { name: /undo/i }));
    await waitFor(() => {
      expect(screen.getByText(/0 of 2 completed/i)).toBeInTheDocument();
      expect(screen.getAllByRole('button', { name: /move to unclear/i })).toHaveLength(2);
    });

    // Open Client Questions tab and resolve budget question
    await user.click(screen.getByRole('tab', { name: /client questions/i }));
    const answerInput = screen.getByLabelText(/answer for question 1/i);
    await user.type(answerInput, '$2,000 fixed budget');
    await user.click(screen.getByRole('button', { name: /mark as resolved/i }));
    expect(await screen.findByText(/Confirmed answer: \$2,000 fixed budget/i)).toBeInTheDocument();

    // Brief tab should reflect the client-confirmed budget answer
    await user.click(screen.getByRole('tab', { name: /project brief/i }));
    expect(screen.getByText(/\$2,000 fixed budget/i)).toBeInTheDocument();
  });

  it('falls back seamlessly to browser-side local analysis when backend is unreachable and offers Retry AI Analysis', async () => {
    global.fetch = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: /college canteen application/i }));
    await user.click(screen.getByRole('button', { name: /analyse request/i }));

    expect(await screen.findByText('Local Analysis — Limited Accuracy')).toBeInTheDocument();
    expect(screen.getByText(/Browser fallback/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Retry AI Analysis/i })).toBeInTheDocument();
    // Actual input extracted, not hardcoded sample
    expect(screen.getByText(/Online food ordering/i)).toBeInTheDocument();
    expect(screen.getByText(/Counter payment workflow/i)).toBeInTheDocument();

    // Editing then clicking Retry AI Analysis asks for confirmation instead of silently discarding edits
    await user.click(screen.getByRole('tab', { name: /deliverables/i }));
    const demoteButtons = screen.getAllByRole('button', { name: /move to unclear/i });
    await user.click(demoteButtons[0]);
    await user.click(screen.getByRole('button', { name: /Retry AI Analysis/i }));
    expect(await screen.findByRole('alertdialog')).toHaveTextContent(/replace your current edits/i);
    await user.click(screen.getByRole('button', { name: /cancel/i }));
  });
});

export const MAX_REQUEST_CHARS = 10000;

export const SAMPLE_REQUESTS = [
  {
    id: 'bakery',
    label: 'Bakery website',
    description: 'Clear features, client photos, exclusion & exact date',
    text: 'Build a bakery website with a cake gallery and contact form. I will provide photos. No online payments. Launch by 15 January 2027.',
  },
  {
    id: 'canteen',
    label: 'College canteen application',
    description: 'Competitor analogy, counter payment & missing platform',
    text: 'Create a college canteen app like Swiggy. Students can order food online. Payment will be at the counter.',
  },
  {
    id: 'ecommerce',
    label: 'E-commerce redesign',
    description: 'Redesign scope with contradiction & tentative feature',
    text: 'We need a modern e-commerce redesign quickly at an affordable budget. Customers must log in before purchasing, but guest checkout should be available to everyone. We might add payments later.',
  },
];

export const CATEGORY_LABELS = {
  project_objective: 'Project Objective',
  target_users: 'Target Users',
  deliverables: 'Deliverables',
  features: 'Features',
  platform: 'Platform',
  design_preferences: 'Design Preferences',
  constraints: 'Constraints',
  budget: 'Budget',
  deadline: 'Deadline',
  content_requirements: 'Content Requirements',
  responsibilities: 'Responsibilities',
  integrations: 'Integrations',
  acceptance_criteria: 'Acceptance Criteria',
  dependencies: 'Dependencies',
  explicit_exclusions: 'Explicit Exclusions',
};

export const PROVENANCE_LABELS = {
  original_request: 'Original request',
  manual_edit: 'Manual edit',
  client_confirmed_answer: 'Client-confirmed answer',
};

export const SCOPE_LABELS = {
  in_scope: 'In scope',
  excluded: 'Excluded',
  future_option: 'Future option',
  needs_clarification: 'Needs clarification',
};

export const STATUS_META = {
  Confirmed: {
    label: 'Confirmed',
    textClass: 'text-[#168260]',
    bgClass: 'bg-[#EAF7F1]',
    borderClass: 'border-[#B8E0CE]',
    dotClass: 'bg-[#168260]',
  },
  Unclear: {
    label: 'Unclear',
    textClass: 'text-[#B7791F]',
    bgClass: 'bg-[#FDF6E9]',
    borderClass: 'border-[#F0D5A8]',
    dotClass: 'bg-[#B7791F]',
  },
  Missing: {
    label: 'Missing',
    textClass: 'text-[#83529B]',
    bgClass: 'bg-[#F6F0F9]',
    borderClass: 'border-[#DCC7E6]',
    dotClass: 'bg-[#83529B]',
  },
};

export const PRIORITY_META = {
  Critical: {
    label: 'Critical',
    className: 'bg-[#FCEEEE] text-[#A23B3B] border-[#F0CFCF]',
  },
  High: {
    label: 'High',
    className: 'bg-[#FDF6E9] text-[#B7791F] border-[#F0D5A8]',
  },
  Medium: {
    label: 'Medium',
    className: 'bg-[#F2F4F3] text-[#4E5752] border-[#DCE0DC]',
  },
  Low: {
    label: 'Low',
    className: 'bg-[#F6F0F9] text-[#83529B] border-[#DCC7E6]',
  },
};

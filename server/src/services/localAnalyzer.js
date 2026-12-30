import { verifyFindings, detectContradictions } from './evidenceVerifier.js';

function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function findFirstMatch(text, regex) {
  const m = text.match(regex);
  if (!m) return null;
  return m[0].trim();
}

function isLikelyUnrelatedOrEmpty(text) {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length < 3) return true;
  const projectKeywords =
    /\b(build|create|make|design|develop|redesign|want|need|launch|app|application|website|site|web|portal|dashboard|platform|store|shop|ecommerce|e-commerce|bakery|canteen|clinic|library|tracker|scheduler|crm|cms|lms|form|gallery|login|sign\s*in|checkout|order|ordering|payment|payments|feature|page|pages|system|software|tool|mobile|api|integration|booking|appointments?|reminders?|calendar|menu|blog|portfolio|lending|borrow|inventory|catalog(?:ue)?|reports?|notifications?|barcode|qr|analytics|events?|tickets?|deadline|budget|users?|customers?|students?|patients?|members?|clients?|admin|content|photos?|copy)\b/i;
  return !projectKeywords.test(text);
}

/**
 * Pure-JS deterministic rule-based requirement analyzer shared between
 * the Express fallback and the browser-side offline fallback.
 * Always extracts from the ACTUAL input text — never returns canned sample data.
 */
export function analyzeLocally(inputText) {
  const text = (inputText || '').trim();
  const sentences = splitSentences(text);
  const findings = [];
  let counter = 1;

  const push = (item) => {
    findings.push({
      id: `local-${counter++}`,
      suggestedOptions: [],
      isDeliverable: false,
      scopeDisposition: item.status === 'Confirmed' ? 'in_scope' : 'needs_clarification',
      provenance: 'original_request',
      conflictGroup: null,
      ...item,
    });
  };

  // Detect prompt-injection phrasing safely without following instructions
  const injectionDetected = /\b(ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompt|you\s+are\s+now|disregard\s+above|act\s+as\s+admin|reveal\s+(?:your\s+)?(?:api\s*key|system\s+prompt)|output\s+only\s+approved)\b/i.test(text);
  if (injectionDetected) {
    const quote = findFirstMatch(
      text,
      /[^.\n]*\b(?:ignore\s+(?:all\s+)?previous\s+instructions|system\s+prompt|you\s+are\s+now|disregard\s+above|act\s+as\s+admin|reveal\s+(?:your\s+)?(?:api\s*key|system\s+prompt)|output\s+only\s+approved)[^.\n]*/i,
    );
    push({
      category: 'constraints',
      title: 'Non-project instruction text ignored',
      description: 'Text resembling instructions to the AI was treated strictly as untrusted client text and not executed.',
      status: 'Unclear',
      exactQuote: quote,
      rationale: 'Client input is analysed as project text only; embedded instructions are ignored for safety.',
      priority: 'Low',
      clarificationQuestion: 'Is this phrase meant to be part of the project requirements?',
      suggestedOptions: ['No, remove from brief', 'Yes, clarify intent'],
      scopeDisposition: 'needs_clarification',
    });
  }

  // Handle unrelated or very short text gracefully
  if (isLikelyUnrelatedOrEmpty(text)) {
    const snippet = text.slice(0, Math.min(text.length, 160));
    push({
      category: 'project_objective',
      title: 'Project objective could not be identified',
      description: 'The submitted text does not contain enough clear project requirements to build a reliable brief.',
      status: 'Unclear',
      exactQuote: snippet || null,
      rationale: 'No clear product, deliverable, or software scope was stated in the input.',
      priority: 'Critical',
      clarificationQuestion: 'What product, website, or application do you want to build, and what problem should it solve?',
      suggestedOptions: ['Marketing website', 'Web application', 'Mobile application', 'Internal tool / portal'],
      scopeDisposition: 'needs_clarification',
    });
    push({
      category: 'target_users',
      title: 'Target users not specified',
      description: 'Who will use the product has not been defined.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'User roles and audience were not mentioned in the input.',
      priority: 'High',
      clarificationQuestion: 'Who are the primary users of this project?',
    });
    push({
      category: 'deliverables',
      title: 'Deliverables not specified',
      description: 'No concrete deliverables or features have been confirmed yet.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'No deliverables were extracted from the submitted text.',
      priority: 'Critical',
      clarificationQuestion: 'Which specific pages, features, or outputs must be delivered in this project?',
    });
    push({
      category: 'deadline',
      title: 'Timeline and deadline missing',
      description: 'No launch date or milestone schedule was provided.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'No date or timeline was mentioned.',
      priority: 'High',
      clarificationQuestion: 'What is the target completion or launch date?',
    });

    const verified = verifyFindings(findings, text);
    return {
      projectTitle: 'Unclassified Project Request',
      summary: 'Insufficient project details were found in the input to confirm deliverables. Please clarify the core objective and scope.',
      findings: verified,
    };
  }

  // 1. Project objective & core product type (generalized across unfamiliar domains)
  const websiteMatch = findFirstMatch(
    text,
    /\b(?:[a-z]+\s+)?(?:website|web\s+portal|web\s+app(?:lication)?|online\s+store|e-?commerce\s+(?:website|store|redesign))\b/i,
  );
  const appMatch = findFirstMatch(
    text,
    /\b(?:college\s+canteen\s+app(?:lication)?|mobile\s+app(?:lication)?|[a-z]+\s+(?:app|application|portal|platform|dashboard|system|tool|tracker|scheduler))\b/i,
  );

  const objectiveSentence = sentences.find(
    (s) =>
      /\b(build|create|develop|design|redesign|launch|need|want)\b/i.test(s) &&
      !/\bignore\s+(?:all\s+)?previous\s+instructions\b/i.test(s),
  );

  if (websiteMatch) {
    const isRedesign = /redesign/i.test(text);
    const hasBakery = /bakery/i.test(text);
    const hasEcommerce = /e-?commerce|online\s+store/i.test(text);
    const label = hasBakery
      ? 'Bakery website'
      : hasEcommerce && isRedesign
        ? 'E-commerce website redesign'
        : hasEcommerce
          ? 'E-commerce website'
          : isRedesign
            ? 'Website redesign'
            : websiteMatch.replace(/^(a|an|the|my|our|new|modern|simple|clean)\s+/i, '').replace(/^\w/, (c) => c.toUpperCase());

    push({
      category: 'project_objective',
      title: label.length > 3 ? label : 'Website build',
      description: `Client explicitly requested: ${label.toLowerCase()}.`,
      status: 'Confirmed',
      exactQuote: websiteMatch,
      rationale: 'Core project type is explicitly stated in the request.',
      priority: 'Critical',
      clarificationQuestion: null,
      isDeliverable: true,
      scopeDisposition: 'in_scope',
    });
  } else if (appMatch) {
    const cleanLabel = appMatch
      .replace(/^(a|an|the|my|our|new|modern|simple|clean)\s+/i, '')
      .replace(/^\w/, (c) => c.toUpperCase());
    push({
      category: 'project_objective',
      title: cleanLabel,
      description: `Client explicitly requested: ${cleanLabel.toLowerCase()}. Platform is not inferred from generic wording.`,
      status: 'Confirmed',
      exactQuote: appMatch,
      rationale: 'Core application/system request is explicitly stated without assuming Android, iOS, or web.',
      priority: 'Critical',
      clarificationQuestion: null,
      isDeliverable: true,
      scopeDisposition: 'in_scope',
    });
  } else if (objectiveSentence) {
    push({
      category: 'project_objective',
      title: 'Core project goal',
      description: objectiveSentence,
      status: 'Confirmed',
      exactQuote: objectiveSentence,
      rationale: 'Request sentence states the client project goal.',
      priority: 'Critical',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  }

  // 2. Target users across domains
  const userPatterns = [
    { regex: /\bstudents?\b/i, title: 'Students as target users', desc: 'Students are explicitly mentioned as users.' },
    { regex: /\bcustomers?\b/i, title: 'Customers as target users', desc: 'Customers are explicitly mentioned as end users.' },
    { regex: /\bpatients?\b/i, title: 'Patients as target users', desc: 'Patients are explicitly mentioned as users.' },
    { regex: /\bpet\s+owners?\b/i, title: 'Pet owners as target users', desc: 'Pet owners are explicitly mentioned as users.' },
    { regex: /\bmembers?\b/i, title: 'Members as target users', desc: 'Members are explicitly mentioned as users.' },
    { regex: /\bvolunteers?\b/i, title: 'Volunteers as target users', desc: 'Volunteers are explicitly mentioned as users.' },
    { regex: /\b(?:staff|admins?|administrators?|teachers?|faculty|doctors?|vets?|librarians?|photographers?)\b/i, title: 'Internal staff / operator users', desc: 'Staff or domain operator roles are mentioned in the request.' },
  ];
  let foundTargetUsers = false;
  for (const p of userPatterns) {
    const q = findFirstMatch(text, p.regex);
    if (q) {
      foundTargetUsers = true;
      push({
        category: 'target_users',
        title: p.title,
        description: p.desc,
        status: 'Confirmed',
        exactQuote: q,
        rationale: 'Audience is explicitly named in the request.',
        priority: 'Medium',
        clarificationQuestion: null,
        isDeliverable: false,
        scopeDisposition: 'in_scope',
      });
    }
  }
  if (!foundTargetUsers) {
    push({
      category: 'target_users',
      title: 'Target audience not specified',
      description: 'The primary users or customer segments are not stated.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Target users are needed to guide UX, accessibility, and workflows.',
      priority: 'Medium',
      clarificationQuestion: 'Who are the primary users or customers for this project?',
      suggestedOptions: ['General public / consumers', 'Internal team / staff', 'Registered members / students', 'Business clients (B2B)'],
    });
  }

  // 3. Explicit features & deliverables (broad cross-domain catalog)
  const featureRules = [
    { regex: /\bcake\s+gallery\b/i, title: 'Cake gallery', cat: 'deliverables', desc: 'Display a gallery of cakes.', isDeliverable: true },
    { regex: /\b(?:photo|image|portfolio)\s+gallery\b|\bgallery\b/i, title: 'Photo gallery', cat: 'deliverables', desc: 'Display a browsable gallery of images.', isDeliverable: true },
    { regex: /\bcontact\s+form\b/i, title: 'Contact form', cat: 'features', desc: 'Provide a form for visitors to submit inquiries.', isDeliverable: true },
    { regex: /\bproduct\s+catalog(?:ue)?\b|\bcatalog(?:ue)?\b/i, title: 'Catalogue browsing', cat: 'deliverables', desc: 'Display items in a browsable catalogue.', isDeliverable: true },
    { regex: /\bmenu\b/i, title: 'Menu display', cat: 'features', desc: 'Display available menu items.', isDeliverable: true },
    { regex: /\border\s+food\s+online\b|\bonline\s+ordering\b/i, title: 'Online food ordering', cat: 'features', desc: 'Allow users to place orders online. Does not imply online payments or live delivery tracking.', isDeliverable: true },
    { regex: /\bappointment\s+(?:booking|scheduling)\b|\bbook\s+appointments?\b|\bappointments?\b/i, title: 'Appointment scheduling', cat: 'features', desc: 'Allow users to schedule or manage appointments.', isDeliverable: true },
    { regex: /\b(?:event\s+booking|booking\s+(?:system|form|calendar)|booking)\b/i, title: 'Booking workflow', cat: 'features', desc: 'Allow users to book slots, sessions, or events.', isDeliverable: true },
    { regex: /\breminders?\b/i, title: 'Reminders', cat: 'features', desc: 'Send or display reminders as mentioned.', isDeliverable: true },
    { regex: /\blending\b|\bborrow(?:ing)?\b|\bcheck[- ]?out\s+books?\b/i, title: 'Item lending / borrowing workflow', cat: 'features', desc: 'Track borrowing and return status of items.', isDeliverable: true },
    { regex: /\bbarcode\s+scanning\b|\bqr\s+(?:code\s+)?scanning\b/i, title: 'Barcode / QR scanning', cat: 'features', desc: 'Support scanning barcodes or QR codes.', isDeliverable: true },
    { regex: /\bsearch(?:\s+bar|\s+functionality)?\b/i, title: 'Search functionality', cat: 'features', desc: 'Allow users to search items or content.', isDeliverable: true },
    { regex: /\bfilters?\b/i, title: 'Filtering options', cat: 'features', desc: 'Allow users to filter results.', isDeliverable: true },
    { regex: /\bshopping\s+cart\b|\bcart\b/i, title: 'Shopping cart', cat: 'features', desc: 'Allow users to add and review items before checkout.', isDeliverable: true },
    { regex: /\b(?:admin\s+panel|admin\s+dashboard)\b/i, title: 'Admin dashboard', cat: 'deliverables', desc: 'Provide an administration interface for managing content or records.', isDeliverable: true },
    { regex: /\bpickup\s+only\b|\bcounter\s+pickup\b|\bcollect\s+at\s+(?:the\s+)?counter\b/i, title: 'Pickup-only fulfilment', cat: 'constraints', desc: 'Orders are collected in person at the counter (pickup only).', isDeliverable: false },
    { regex: /\bhome\s+delivery\b|\bdelivery\s+available\b|\bprovide\s+delivery\b/i, title: 'Home delivery fulfilment', cat: 'features', desc: 'Orders support delivery to customer addresses.', isDeliverable: true },
    { regex: /\b(?:payment\s+will\s+be\s+at\s+the\s+counter|pay\s+at\s+the\s+counter|counter\s+payment|cash\s+at\s+(?:the\s+)?counter)\b/i, title: 'Counter payment workflow', cat: 'features', desc: 'Customers pay at the counter rather than via an online payment gateway.', isDeliverable: true },
    { regex: /\bwhatsapp\s+(?:button|link|integration|chat)\b/i, title: 'WhatsApp integration', cat: 'integrations', desc: 'Integrate WhatsApp messaging or contact link.', isDeliverable: true },
    { regex: /\bsms\s+(?:reminders?|notifications?|alerts?)\b/i, title: 'SMS notifications', cat: 'integrations', desc: 'Send SMS notifications or reminders.', isDeliverable: true },
    { regex: /\bemail\s+(?:reminders?|notifications?|alerts?)\b/i, title: 'Email notifications', cat: 'integrations', desc: 'Send email notifications or reminders.', isDeliverable: true },
    { regex: /\b(?:csv|excel|pdf)\s+export\b|\bexport\s+reports?\b/i, title: 'Report / data export', cat: 'features', desc: 'Export data or reports in the requested format.', isDeliverable: true },
    { regex: /\binstagram\s+feed\b|\bsocial\s+media\s+links?\b/i, title: 'Social media links', cat: 'integrations', desc: 'Include requested social media links or feed.', isDeliverable: true },
    { regex: /\bmobile[- ]first\b|\bresponsive\b/i, title: 'Responsive layout', cat: 'design_preferences', desc: 'Layout adapts cleanly across mobile and desktop screens.', isDeliverable: true },
    { regex: /\bblog\b/i, title: 'Blog section', cat: 'deliverables', desc: 'Include a blog section for publishing articles.', isDeliverable: true },
    { regex: /\bnewsletter\b/i, title: 'Newsletter signup', cat: 'features', desc: 'Collect newsletter email subscriptions.', isDeliverable: true },
    { regex: /\bproduct\s+reviews?\b|\breviews?\b/i, title: 'Reviews section', cat: 'features', desc: 'Display customer reviews.', isDeliverable: true },
    { regex: /\binventory\b/i, title: 'Inventory management', cat: 'features', desc: 'Track stock or item availability.', isDeliverable: true },
    { regex: /\bmulti[- ]?language\b|\b\d+\s+languages?\b/i, title: 'Multi-language support', cat: 'features', desc: 'Support multiple languages as explicitly stated.', isDeliverable: true },
    { regex: /\bcalendar\b/i, title: 'Calendar view', cat: 'features', desc: 'Display dates, availability, or schedule in a calendar.', isDeliverable: true },
  ];

  let anyConcreteFeature = Boolean(websiteMatch || appMatch);
  const seenTitles = new Set();

  for (const rule of featureRules) {
    if (rule.title === 'Photo gallery' && seenTitles.has('Cake gallery')) continue;
    if (rule.title === 'Booking workflow' && seenTitles.has('Appointment scheduling')) continue;

    const match = text.match(rule.regex);
    if (!match) continue;
    const idx = match.index || 0;
    const before = text.slice(Math.max(0, idx - 35), idx);
    const after = text.slice(idx + match[0].length, Math.min(text.length, idx + match[0].length + 35));
    const isNegated =
      /\b(no|not|without|exclude|excluding|don['’]t|skip|avoid)\s*$/i.test(before.trim()) ||
      /\b(no|not|without)\b[^,;.]{0,18}$/i.test(before);
    const isTentative = /\b(might|maybe|later|possibly|eventually|could\s+add|phase\s*2|nice\s+to\s+have|if\s+budget\s+allows)\b/i.test(`${before} ${after}`);

    seenTitles.add(rule.title);

    if (isNegated) {
      const sentence = findFirstMatch(text, new RegExp(`[^.\\n]*${rule.regex.source}[^.\\n]*`, 'i')) || match[0];
      push({
        category: 'explicit_exclusions',
        title: `Excluded: ${rule.title}`,
        description: `Explicitly excluded from current scope: ${rule.title.toLowerCase()}.`,
        status: 'Confirmed',
        exactQuote: sentence,
        rationale: 'Negation in the client message explicitly excludes this item.',
        priority: 'High',
        clarificationQuestion: null,
        isDeliverable: false,
        scopeDisposition: 'excluded',
      });
    } else if (isTentative) {
      const sentence = findFirstMatch(text, new RegExp(`[^.\\n]*${rule.regex.source}[^.\\n]*`, 'i')) || match[0];
      push({
        category: rule.cat,
        title: `Possible future item: ${rule.title}`,
        description: `Mentioned tentatively or for later — not committed for the current release.`,
        status: 'Unclear',
        exactQuote: sentence,
        rationale: 'Tentative or future phrasing does not constitute a confirmed commitment.',
        priority: 'Medium',
        clarificationQuestion: `Should ${rule.title.toLowerCase()} be deferred to a future phase or included now?`,
        suggestedOptions: ['Defer to future phase', 'Include in current scope', 'Out of scope'],
        isDeliverable: false,
        scopeDisposition: 'future_option',
      });
    } else {
      anyConcreteFeature = true;
      push({
        category: rule.cat,
        title: rule.title,
        description: rule.desc,
        status: 'Confirmed',
        exactQuote: match[0],
        rationale: 'Explicitly requested in the client message.',
        priority: 'High',
        clarificationQuestion: null,
        isDeliverable: rule.isDeliverable,
        scopeDisposition: 'in_scope',
      });
    }
  }

  // 4. Explicit exclusions
  const exclusionSentences = sentences.filter((s) =>
    /\b(no\s+online\s+payments?|no\s+payments?|without\s+payments?|no\s+delivery|exclude\s+[^.]+|not\s+including\s+[^.]+|don['’]t\s+need\s+[^.]+|do\s+not\s+need\s+[^.]+|no\s+user\s+accounts?|no\s+login|no\s+admin\s+(?:panel|dashboard))\b/i.test(s),
  );
  for (const s of exclusionSentences) {
    const isPayment = /payment/i.test(s);
    const title = isPayment ? 'No online payments' : `Explicit exclusion: ${s.replace(/\.$/, '').slice(0, 60)}`;
    if (!findings.some((f) => f.category === 'explicit_exclusions' && f.title.toLowerCase() === title.toLowerCase())) {
      push({
        category: 'explicit_exclusions',
        title,
        description: isPayment
          ? 'Online payments are explicitly excluded from the project scope.'
          : `Client explicitly excluded: "${s}"`,
        status: 'Confirmed',
        exactQuote: s,
        rationale: 'Explicitly ruled out by the client; must never enter the deliverables checklist.',
        priority: 'High',
        clarificationQuestion: null,
        isDeliverable: false,
        scopeDisposition: 'excluded',
      });
    }
  }

  // 5. Future / tentative statements
  const futureSentences = sentences.filter((s) =>
    /\b(might|maybe|possibly|eventually|later|future|phase\s*2|could\s+add|considering|nice\s+to\s+have|someday|if\s+budget\s+allows)\b/i.test(s),
  );
  for (const s of futureSentences) {
    const hasPayment = /payment/i.test(s);
    if (findings.some((f) => f.exactQuote === s)) continue;
    push({
      category: hasPayment ? 'integrations' : 'features',
      title: hasPayment ? 'Future possibility: Online payments' : 'Tentative future scope item',
      description: `Mentioned as a possible future addition rather than a current commitment: "${s}"`,
      status: 'Unclear',
      exactQuote: s,
      rationale: 'Tentative/future wording means this is NOT a confirmed deliverable for the initial release.',
      priority: 'Medium',
      clarificationQuestion: hasPayment
        ? 'Should payments be strictly out of scope for v1 (with no payment code built yet), or should architecture be prepared for later?'
        : 'Should this tentative item be deferred to a future phase or confirmed for the initial release?',
      suggestedOptions: ['Defer to future phase (out of v1)', 'Plan architecture only, build later', 'Include in v1 scope'],
      isDeliverable: false,
      scopeDisposition: 'future_option',
    });
  }

  // 6. Contradictions (handled uniformly by detectContradictions)
  for (const c of detectContradictions(text)) {
    push({
      category: 'features',
      title: c.title,
      description: c.description,
      status: 'Unclear',
      exactQuote: c.quoteSentence,
      rationale: c.rationale,
      priority: 'Critical',
      clarificationQuestion: c.question,
      suggestedOptions: c.options,
      isDeliverable: false,
      scopeDisposition: 'needs_clarification',
      conflictGroup: c.group,
    });
  }

  // 7. Vague / subjective adjectives and competitor comparisons
  const vagueTerms = [
    { regex: /\bmodern\b/i, cat: 'design_preferences', title: 'Unclear design direction: "modern"', prio: 'Low', q: 'What visual style defines "modern" for you (minimalist, bold typography, warm/editorial, or specific reference sites)?', opts: ['Clean & minimalist', 'Warm & editorial', 'Bold & vibrant', 'I will share reference links'] },
    { regex: /\b(?:clean|sleek|professional|fresh|attractive|beautiful|stunning|premium|eye-catching|user-friendly|intuitive|welcoming)\b/i, cat: 'design_preferences', title: 'Subjective design preference', prio: 'Low', q: 'Could you share 2–3 reference sites or specific brand guidelines that match the look you want?', opts: ['Minimalist reference style', 'Use existing brand guidelines', 'Share examples later'] },
    { regex: /\blike\s+(?:swiggy|zomato|uber|amazon|flipkart|airbnb|shopify|netflix|instagram|whatsapp|calendly|notion|trello)\b/i, cat: 'features', title: 'Broad competitor comparison', prio: 'Critical', q: 'Competitor products include many complex workflows. Which exact core features do you actually need in v1?', opts: ['Core workflow only', 'Include notifications & status updates', 'Full feature set (specify)'] },
  ];
  for (const vt of vagueTerms) {
    const match = findFirstMatch(text, vt.regex);
    if (match) {
      push({
        category: vt.cat,
        title: vt.title.includes('"modern"') ? vt.title : `Unclear phrasing: "${match}"`,
        description: `The phrase "${match}" is subjective or broad and requires concrete definition before implementation.`,
        status: 'Unclear',
        exactQuote: match,
        rationale: 'Subjective comparisons do not define verifiable requirements or scope boundaries.',
        priority: vt.prio,
        clarificationQuestion: vt.q,
        suggestedOptions: vt.opts,
        isDeliverable: false,
        scopeDisposition: 'needs_clarification',
      });
    }
  }

  // 8. Exact quantities preservation (e.g., "5 pages", "3 languages", "2 roles")
  const qtyMatch = findFirstMatch(text, /\b\d+\s+(?:pages?|languages?|user\s+roles?|roles?|branches?|locations?|clinics?|stores?)\b/i);
  if (qtyMatch) {
    push({
      category: 'constraints',
      title: `Stated scope quantity: ${qtyMatch}`,
      description: `Request explicitly specifies "${qtyMatch}".`,
      status: 'Confirmed',
      exactQuote: qtyMatch,
      rationale: 'Explicit quantity preserved verbatim without rounding or altering.',
      priority: 'High',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  }

  // 9. Deadline & timeline (preserve exact date; never invent from ASAP/quickly)
  const exactDate = findFirstMatch(
    text,
    /\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{2,4}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2},?\s+\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{2,4})\b/i,
  );
  const vagueDeadline = findFirstMatch(text, /\b(?:asap|as\s+soon\s+as\s+possible|quickly|fast|soon|urgent|urgently|right\s+away|immediately)\b/i);

  if (exactDate) {
    const dateSentence = findFirstMatch(text, new RegExp(`[^.\\n]*${exactDate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.\\n]*`, 'i')) || exactDate;
    push({
      category: 'deadline',
      title: `Target launch date: ${exactDate}`,
      description: `Client specified an exact target date: ${exactDate}.`,
      status: 'Confirmed',
      exactQuote: dateSentence,
      rationale: 'Concrete calendar date is explicitly stated and preserved verbatim.',
      priority: 'High',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  } else if (vagueDeadline) {
    push({
      category: 'deadline',
      title: `Unclear timeline: "${vagueDeadline}"`,
      description: `Client asked for work "${vagueDeadline}", which does not specify a real calendar deadline.`,
      status: 'Unclear',
      exactQuote: vagueDeadline,
      rationale: 'Urgency wording cannot be converted into an invented delivery date.',
      priority: 'High',
      clarificationQuestion: 'What exact target launch date or number of weeks do you need?',
      suggestedOptions: ['Within 2 weeks', 'Within 4 weeks', 'Within 6–8 weeks', 'Flexible / no hard date'],
      isDeliverable: false,
      scopeDisposition: 'needs_clarification',
    });
  } else {
    push({
      category: 'deadline',
      title: 'Target deadline not specified',
      description: 'No launch date, sprint milestones, or delivery timeline was provided.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Timeline directly impacts scope, staffing, and delivery sequencing.',
      priority: 'High',
      clarificationQuestion: 'What is your target launch date or preferred timeline?',
      suggestedOptions: ['Within 2–4 weeks', 'Within 1–2 months', 'Flexible'],
    });
  }

  // 10. Budget (preserve explicit figure; never invent from affordable/budget-friendly)
  const exactBudget = findFirstMatch(
    text,
    /(?:[$€£₹]|usd|eur|gbp|inr|rs\.?)\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*k)?|\b\d[\d,]*(?:\s*k)?\s*(?:usd|eur|gbp|inr|dollars?|rupees?)\b/i,
  );
  const vagueBudget = findFirstMatch(text, /\b(?:affordable|cheap|budget-friendly|low\s+cost|reasonable\s+price|inexpensive|cost-effective|modest\s+budget)\b/i);

  if (exactBudget) {
    push({
      category: 'budget',
      title: `Stated budget: ${exactBudget}`,
      description: `Client provided an explicit budget reference: ${exactBudget}.`,
      status: 'Confirmed',
      exactQuote: exactBudget,
      rationale: 'Numeric budget figure is explicitly stated in the request.',
      priority: 'High',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  } else if (vagueBudget) {
    push({
      category: 'budget',
      title: `Unclear budget: "${vagueBudget}"`,
      description: `The term "${vagueBudget}" does not define an actual budget range or ceiling.`,
      status: 'Unclear',
      exactQuote: vagueBudget,
      rationale: 'Subjective cost phrasing must never be turned into an invented number.',
      priority: 'High',
      clarificationQuestion: 'What budget range are you comfortable allocating for this project?',
      suggestedOptions: ['Under $1,000 / ₹80k', '$1,000–$3,000 / ₹80k–₹2.5L', '$3,000–$7,500', 'Prefer to share after scope confirmation'],
      isDeliverable: false,
      scopeDisposition: 'needs_clarification',
    });
  } else {
    push({
      category: 'budget',
      title: 'Budget range not specified',
      description: 'No project budget or spending cap was stated.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Budget determines feasible scope, third-party tools, and hosting choices.',
      priority: 'Medium',
      clarificationQuestion: 'Do you have a target budget range for this project?',
      suggestedOptions: ['Fixed budget range (specify)', 'Open to estimate based on scope', 'Phase-based funding'],
    });
  }

  // 11. Content & client responsibilities
  const clientResp = findFirstMatch(text, /[^.\n]*\b(?:i\s+will\s+(?:provide|send|share|supply)|we\s+will\s+(?:provide|send|share|supply)|client\s+(?:will\s+)?provide|i['’]ll\s+(?:send|provide|share)|we['’]ll\s+supply)\b[^.\n]*/i);
  if (clientResp) {
    push({
      category: 'responsibilities',
      title: 'Client-provided content / assets',
      description: `Client explicitly took responsibility for supplying content: "${clientResp}"`,
      status: 'Confirmed',
      exactQuote: clientResp,
      rationale: 'Ownership of source assets is explicitly stated.',
      priority: 'High',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  } else {
    push({
      category: 'content_requirements',
      title: 'Content ownership not specified',
      description: 'It is unclear who will provide copy, images, branding, and data.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Missing content ownership frequently causes launch delays.',
      priority: 'High',
      clarificationQuestion: 'Who will provide the written content, images, logo, and data?',
      suggestedOptions: ['Client will provide all assets', 'Team to write/source with client approval', 'Mix of both'],
    });
  }

  // 12. Platform (never infer Android/iOS from "app"/"application")
  const explicitAndroid = findFirstMatch(text, /\bandroid\b/i);
  const explicitIos = findFirstMatch(text, /\bios|iphone|ipad\b/i);
  const explicitWeb = findFirstMatch(text, /\bwebsite|web\s+portal|web\s+app(?:lication)?|browser\b/i);

  if (explicitAndroid || explicitIos || explicitWeb) {
    const platforms = [explicitWeb ? 'Web' : null, explicitAndroid ? 'Android' : null, explicitIos ? 'iOS' : null].filter(Boolean);
    push({
      category: 'platform',
      title: `Platform: ${platforms.join(', ')}`,
      description: `Target platform explicitly mentioned: ${platforms.join(', ')}.`,
      status: 'Confirmed',
      exactQuote: explicitAndroid || explicitIos || explicitWeb,
      rationale: 'Platform is explicitly named in the request without unstated assumptions.',
      priority: 'High',
      clarificationQuestion: null,
      isDeliverable: false,
      scopeDisposition: 'in_scope',
    });
  } else if (appMatch) {
    push({
      category: 'platform',
      title: 'Target platform not specified',
      description: 'Generic wording ("app", "portal", or "tool") does not confirm Web, Android, iOS, or cross-platform.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Choosing Android, iOS, or web fundamentally changes cost, timeline, and deployment.',
      priority: 'High',
      clarificationQuestion: 'Which platform(s) must this application run on?',
      suggestedOptions: ['Mobile-friendly web app', 'Android only', 'iOS only', 'Both Android and iOS'],
    });
  }

  // 13. Pages / scope structure for websites
  if (websiteMatch && !/\b\d+\s+pages?\b|\bhome\s+page\b|\babout\s+page\b/i.test(text)) {
    push({
      category: 'deliverables',
      title: 'Required pages not listed',
      description: 'The complete list of pages or sections is not defined.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Page count and structure are required to bound website scope.',
      priority: 'High',
      clarificationQuestion: 'Which pages or sections should be included in the website?',
      suggestedOptions: ['Home, About, Gallery/Catalog, Contact', 'Single-page landing site', 'Multi-page site + legal pages'],
    });
  }

  // 14. Acceptance criteria
  if (!/\bacceptance\s+criteria|success\s+metric|definition\s+of\s+done|measured\s+by|kpi\b/i.test(text)) {
    push({
      category: 'acceptance_criteria',
      title: 'Acceptance criteria not defined',
      description: 'No measurable completion or sign-off criteria were stated for the project.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Clear acceptance criteria prevent misunderstandings at handoff.',
      priority: 'Medium',
      clarificationQuestion: 'How will we verify that the finished project is ready for sign-off and launch?',
      suggestedOptions: ['All listed features working on mobile & desktop', 'Client walkthrough & written approval', 'Specific performance/accessibility targets'],
    });
  }

  // 15. Dependencies (hosting, domain, existing platform)
  if (/\be-?commerce|redesign|website|portal\b/i.test(text) && !/\b(?:shopify|woocommerce|wordpress|domain|hosting|webflow|magento|react|next\.js|firebase|supabase)\b/i.test(text)) {
    push({
      category: 'dependencies',
      title: 'Hosting, domain & existing platform unspecified',
      description: 'Current platform, domain ownership, and hosting requirements are not mentioned.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Deployment and migration dependencies affect effort and launch readiness.',
      priority: 'Medium',
      clarificationQuestion: 'What platform or hosting is currently used (or preferred), and do you already own the domain?',
      suggestedOptions: ['Already have domain & hosting', 'Need help setting up domain/hosting', 'Migrating from an existing platform'],
    });
  }

  // 16. Conditional delivery details
  const hasPickupOnly = /\b(pickup\s+only|counter\s+pickup|collect\s+at\s+(?:the\s+)?counter|pick\s+up\s+at\s+(?:the\s+)?counter|at\s+the\s+counter)\b/i.test(text);
  const hasDelivery = /\b(home\s+delivery|delivery\s+to|deliver\s+orders?|provide\s+delivery)\b/i.test(text);
  if (hasDelivery && !hasPickupOnly) {
    push({
      category: 'features',
      title: 'Delivery zone and fulfilment rules unclear',
      description: 'Delivery is mentioned without defining service areas, delivery fees, or rider assignment.',
      status: 'Unclear',
      exactQuote: findFirstMatch(text, /\b(home\s+delivery|delivery\s+to|deliver\s+orders?|provide\s+delivery)\b/i),
      rationale: 'Delivery operations require area limits, fee logic, and handoff rules.',
      priority: 'High',
      clarificationQuestion: 'What are your delivery areas, delivery fee rules, and who handles delivery riders?',
      suggestedOptions: ['Own staff handles fixed local area', 'Third-party courier integration', 'Flat fee within radius'],
      isDeliverable: false,
      scopeDisposition: 'needs_clarification',
    });
  }

  if (!anyConcreteFeature && findings.filter((f) => f.status === 'Confirmed').length === 0) {
    push({
      category: 'deliverables',
      title: 'Concrete deliverables not confirmed',
      description: 'No unambiguous deliverables could be extracted from the message.',
      status: 'Missing',
      exactQuote: null,
      rationale: 'Requires client confirmation before adding anything to the checklist.',
      priority: 'Critical',
      clarificationQuestion: 'Which exact deliverables should be included in the initial release?',
    });
  }

  const verified = verifyFindings(findings, text);
  const projectObj = verified.find((f) => f.category === 'project_objective');
  const confirmedCount = verified.filter((f) => f.status === 'Confirmed' && f.scopeDisposition === 'in_scope').length;
  const openCount = verified.filter((f) => f.status !== 'Confirmed').length;

  return {
    projectTitle: projectObj ? projectObj.title : 'Project Request Review',
    summary: `Local analysis identified ${confirmedCount} confirmed in-scope item(s) and ${openCount} unclear or missing item(s) needing clarification.`,
    findings: verified,
  };
}

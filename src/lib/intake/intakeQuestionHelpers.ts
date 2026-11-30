import type { DerivedScoreResult } from './scoringTypes';
import scoring from './scoring.cjs';

export function getSectionItemsForStep(
  stepName: IntakeStepName,
  answers: Record<string, any>
): {
  title: string;
  intro: string;
  items: Array<{
    id: string;
    q: string;
    hint?: string;
    layout: 'grid' | 'stack' | 'wrap' | 'text' | 'line';
    cols?: number;
    multi?: boolean;
    max?: number;
    exclusive?: string;
    placeholder?: string;
    inputType?: string;
    opts?: Array<[string, string]>;
  }>;
} | null {
  const comp = new scoring._Component();
  comp.state = { step: STEP_ORDER.indexOf(stepName) };
  Object.entries(answers || {}).forEach(([k, v]) => {
    comp.state[`a_${k}`] = v;
  });
  const secs = comp.sections();
  const sec = secs[stepName];
  if (!sec) return null;
  const visibleItems = (sec.items || []).filter((it: any) => !it.when || it.when());
  return {
    title: sec.title,
    intro: sec.intro,
    items: visibleItems,
  };
}

export const STEP_ORDER = [
  'welcome',
  'basic',
  'mind',
  'sev',
  'areas',
  'overall',
  'triage',
  'phq',
  'gad',
  'practical',
  'values',
  'conv',
  'depth',
  'start',
  'cope',
  'done',
] as const;

export type IntakeStepName = (typeof STEP_ORDER)[number];

export interface ConsentDefinition {
  id: 'c_adult' | 'c_true' | 'c_research';
  key: 'adult' | 'truthful' | 'research';
  type: string;
  text: string;
  required: boolean;
  version: string;
}

export const INTAKE_CONSENTS: ConsentDefinition[] = [
  {
    id: 'c_adult',
    key: 'adult',
    type: 'age_18_plus',
    text: 'I am 18 or older.',
    required: true,
    version: 'v1.0-2026-11',
  },
  {
    id: 'c_true',
    key: 'truthful',
    type: 'clinical_intake_truthfulness_and_safety',
    text: 'What I share here is true to the best of my knowledge.',
    required: true,
    version: 'v1.0-2026-11',
  },
  {
    id: 'c_research',
    key: 'research',
    type: 'anonymized_quality_and_research',
    text: 'I agree that my answers may be used, without my name, only to improve Ingress Within and for research.',
    required: false, // Independently optional per DPDP / clinical consent policy
    version: 'v1.0-2026-11',
  },
];

export const CONCERN_OPTIONS: Array<{ value: string; label: string; group?: string }> = [
  { value: 'anx', label: 'Anxiety, constant worry or overthinking', group: 'How I feel and think' },
  { value: 'mood', label: 'Low mood or feeling empty', group: 'How I feel and think' },
  { value: 'anger', label: 'Anger or emotional outbursts', group: 'How I feel and think' },
  { value: 'self', label: 'Low confidence or self-worth', group: 'How I feel and think' },
  { value: 'lonely', label: 'Loneliness or fear around people', group: 'How I feel and think' },
  { value: 'obsess', label: 'Unwanted thoughts or compulsions', group: 'How I feel and think' },
  { value: 'focus', label: 'Focus, attention or restlessness', group: 'How I feel and think' },
  { value: 'rel', label: 'Marriage or partner problems', group: 'Family and relationships' },
  { value: 'inlaws', label: 'Problems with in-laws or joint family', group: 'Family and relationships' },
  { value: 'fam', label: 'Conflict with parents or family expectations', group: 'Family and relationships' },
  { value: 'marriage', label: 'Pressure about marriage or who to marry', group: 'Family and relationships' },
  { value: 'parent', label: 'Parenting or children’s issues', group: 'Family and relationships' },
  { value: 'breakup', label: 'Breakup, divorce or separation', group: 'Family and relationships' },
  { value: 'caregiving', label: 'Looking after a sick or ageing family member', group: 'Family and relationships' },
  { value: 'identity', label: 'Identity or sexuality, and how others take it', group: 'Family and relationships' },
  { value: 'stress', label: 'Work stress or burnout', group: 'Work, study and money' },
  { value: 'study', label: 'Study, exam or career pressure', group: 'Work, study and money' },
  { value: 'money', label: 'Money worries or debt', group: 'Work, study and money' },
  { value: 'job', label: 'Job loss or career uncertainty', group: 'Work, study and money' },
  { value: 'trauma', label: 'Trauma or past abuse', group: 'Past and life events' },
  { value: 'grief', label: 'Grief or loss', group: 'Past and life events' },
  { value: 'move', label: 'A big change, like moving to a new city or country', group: 'Past and life events' },
  { value: 'perinatal', label: 'Pregnancy, fertility or life after childbirth', group: 'Past and life events' },
  { value: 'lost', label: 'Feeling lost or stuck in life', group: 'Past and life events' },
  { value: 'eating', label: 'Eating or body image', group: 'Body and habits' },
  { value: 'addict', label: 'Alcohol, tobacco or drugs', group: 'Body and habits' },
  { value: 'screen', label: 'Phone, gaming, porn or gambling habits', group: 'Body and habits' },
  { value: 'sexual', label: 'Sexual or intimacy concerns', group: 'Body and habits' },
  { value: 'health', label: 'Health worries or long-term illness', group: 'Body and habits' },
  { value: 'other', label: 'Something else', group: 'Not on the list' },
  { value: 'unsure', label: 'Not sure yet', group: 'Not on the list' },
];

export const LANGUAGE_LABELS: Record<string, string> = {
  en: 'English',
  hi: 'Hindi',
  hing: 'Hinglish',
  mr: 'Marathi',
  bn: 'Bengali',
  ta: 'Tamil',
  te: 'Telugu',
  gu: 'Gujarati',
  kn: 'Kannada',
  ml: 'Malayalam',
  pa: 'Punjabi',
  oth: 'Another language',
};

export const BUDGET_LABELS: Record<string, string> = {
  b1: 'Under ₹500',
  b2: '₹500 to ₹1,000',
  b3: '₹1,000 to ₹2,000',
  b4: '₹2,000 and above',
  bx: 'Not sure yet',
};

/**
 * Evaluates whether a conditional question id is currently visible given answers & triage.
 */
export function isQuestionVisible(
  questionId: string,
  answers: Record<string, any>,
  triageTier?: 'routine' | 'review' | 'urgent'
): boolean {
  if (questionId === 'b_gender_self') return answers.b_gender === 'self';
  if (questionId === 'b_status_self') return answers.b_status === 'self';
  if (questionId === 'b_ec_ok') return String(answers.b_ec_phone || '').trim().length > 0;
  if (questionId === 'tr_help_other') {
    return Array.isArray(answers.tr_help) && answers.tr_help.includes('other');
  }
  if (questionId === 'phys_other') {
    return Array.isArray(answers.phys) && answers.phys.includes('other');
  }
  if (questionId === 't_how' || questionId === 't_intent' || questionId === 't_plan') {
    return answers.t_think === 'yes';
  }
  if (questionId === 't_safe') {
    return answers.t_think === 'yes' || answers.t_wish === 'yes';
  }
  if (questionId === 't_call') {
    const tier = triageTier || scoring.triageOf(answers).tier;
    return tier !== 'routine';
  }
  if (questionId === 'importance') {
    return answers.gender === 'woman' || answers.gender === 'man';
  }
  if (questionId.startsWith('sev_') || questionId.startsWith('dur_')) {
    const concernId = questionId.slice(4);
    const concerns = Array.isArray(answers.concerns) ? answers.concerns : [];
    return concernId !== 'unsure' && concerns.includes(concernId);
  }
  return true;
}

/**
 * Removes any answer whose conditional `showIf` rule is currently false,
 * and strips empty strings / empty arrays so no stale hidden answers remain.
 */
export function pruneHiddenAnswers(rawAnswers: Record<string, any>): Record<string, any> {
  const answers = { ...(rawAnswers || {}) };
  // Enforce maxSelections=3 on concerns, v_core, rl_open, st_hope, st_worry
  const max3Fields = ['concerns', 'v_core', 'rl_open', 'st_hope', 'st_worry'];
  for (const f of max3Fields) {
    if (Array.isArray(answers[f]) && answers[f].length > 3) {
      answers[f] = answers[f].slice(0, 3);
    }
  }

  const triage = scoring.triageOf(answers);
  const cleaned: Record<string, any> = {};

  for (const [key, val] of Object.entries(answers)) {
    if (val === undefined || val === null) continue;
    if (typeof val === 'string' && val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    if (!isQuestionVisible(key, answers, triage.tier as 'routine' | 'review' | 'urgent')) continue;
    cleaned[key] = val;
  }

  return cleaned;
}

export function computeIntakeDerived(answers: Record<string, any>): DerivedScoreResult {
  const pruned = pruneHiddenAnswers(answers);
  return scoring.computeDerived(pruned) as DerivedScoreResult;
}

export function computeIntakeSnapshot(answers: Record<string, any>) {
  const pruned = pruneHiddenAnswers(answers);
  return scoring.snapshotOf(pruned);
}

export function validateStep(
  stepName: IntakeStepName,
  answers: Record<string, any>,
  consent?: { adult?: boolean; truthful?: boolean; research?: boolean }
): { ok: boolean; errors: string[] } {
  const errors: string[] = [];

  if (stepName === 'welcome') {
    if (!consent?.adult) errors.push('Client must confirm they are 18 or older.');
    if (!consent?.truthful) errors.push('Client must confirm shared information is true to the best of their knowledge.');
  }

  if (stepName === 'basic') {
    if (!String(answers.b_name || '').trim()) errors.push('Name is required.');
    if (!answers.b_age) errors.push('Age band is required.');
    if (!String(answers.b_city || '').trim()) errors.push('City and state are required.');
    if (!answers.b_india) errors.push('India residency confirmation is required.');
    const digits = String(answers.b_phone || '').replace(/\D/g, '');
    if (digits.length < 10) errors.push('Mobile number must have at least 10 digits.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(answers.b_email || '').trim())) {
      errors.push('A valid email address is required.');
    }
  }

  if (stepName === 'triage') {
    if (!answers.t_wish) errors.push('Safety check question 1 is required.');
    if (!answers.t_think) errors.push('Safety check question 2 is required.');
  }

  return { ok: errors.length === 0, errors };
}

/**
 * Adapts the 14-section intake answers into the canonical `matchingEngine.ts` input shape
 * without creating a duplicate matching engine.
 */
export function adaptCallIntakeForMatchingEngine(
  answers: Record<string, any>,
  derived: DerivedScoreResult
): {
  safetyAnswers: Record<string, any>;
  clientAnswers: Record<string, any>;
} {
  const concerns = Array.isArray(answers.concerns)
    ? answers.concerns.filter((c: string) => c && c !== 'unsure')
    : [];

  // Map concern codes to descriptive labels/tags recognized by matchingEngine
  const concernMap: Record<string, string> = {
    anx: 'anxiety',
    mood: 'depression',
    anger: 'anger',
    self: 'self-esteem',
    lonely: 'social-anxiety',
    obsess: 'ocd',
    focus: 'adhd',
    rel: 'relationship',
    inlaws: 'family',
    fam: 'family',
    marriage: 'relationship',
    parent: 'parenting',
    breakup: 'relationship',
    caregiving: 'caregiver-stress',
    identity: 'lgbtq',
    stress: 'burnout',
    study: 'academic-stress',
    money: 'stress',
    job: 'career',
    trauma: 'trauma',
    grief: 'grief',
    move: 'life-transitions',
    perinatal: 'perinatal',
    lost: 'life-transitions',
    eating: 'eating',
    addict: 'addiction',
    screen: 'habits',
    sexual: 'intimacy',
    health: 'chronic-illness',
    other: 'general',
  };

  const mappedConcerns = concerns.map((c: string) => concernMap[c] || c);
  const concernSeverities: Record<string, number> = {};
  for (const c of concerns) {
    const rawSev = Number(answers[`sev_${c}`] || 2);
    // matchingEngine expects 1-3; map 4 (Very severe) -> 3
    concernSeverities[concernMap[c] || c] = Math.min(3, Math.max(1, rawSev));
  }

  const langs = Array.isArray(answers.langs)
    ? answers.langs.map((l: string) => LANGUAGE_LABELS[l] || l)
    : ['English'];

  const budgetMap: Record<string, string> = {
    b1: 'under_500',
    b2: '500_1000',
    b3: '1000_2000',
    b4: 'above_2000',
    bx: 'not_sure',
  };

  // Infer preferred modalities from conversation/depth dimension tags
  const inferredModalities: string[] = [];
  if (answers.tasks === 'b' || answers.plan === 'b' || answers.why === 'b') {
    inferredModalities.push('CBT');
  }
  if (answers.body === 'b') {
    inferredModalities.push('Mindfulness');
  }
  if (answers.past === 'a' || answers.why === 'a') {
    inferredModalities.push('Psychodynamic');
  }
  if (answers.tone === 'a' && answers.guide === 'a') {
    inferredModalities.push('Person-Centered');
  }

  const safetyAnswers = {
    suicidal_ideation: answers.t_think,
    wish_to_be_dead: answers.t_wish,
    suicide_intent: answers.t_intent,
    suicide_plan: answers.t_plan,
    immediate_safety: answers.t_safe,
    recent_attempt: answers.t_attempt,
    harm_others: answers.t_others,
    domestic_abuse: answers.t_abuse,
    psychosis: answers.t_psych,
    mania: answers.t_mania,
    tier: derived.tier,
  };

  const clientAnswers = {
    concerns: mappedConcerns,
    concernSeverities,
    languages: langs,
    budget: budgetMap[answers.budget] || 'not_sure',
    therapistGender: answers.gender === 'woman' || answers.gender === 'man' ? answers.gender : 'any',
    genderImportance: answers.importance || 'nice',
    city: answers.b_city || null,
    availableDays: Array.isArray(answers.t_days) ? answers.t_days : [],
    availableTimeBands: Array.isArray(answers.t_band) ? answers.t_band : [],
    modalities: inferredModalities.length > 0 ? inferredModalities : undefined,
    freeText: answers.note || answers.pr_goal || '',
    traumaFlag: concerns.includes('trauma'),
  };

  return { safetyAnswers, clientAnswers };
}

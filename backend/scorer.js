/**
 * scorer.js — Section-aware scoring engine
 *
 * Scoring rules:
 *   Quantitative Ability SA  → +4 correct, 0 wrong,  0 unattempted  (NO negative)
 *   All other sections       → +4 correct, -1 wrong, 0 unattempted
 */

const NO_NEGATIVE_SECTIONS = [
  'quantitative ability sa',
  'quant sa',
  'quantitative sa',
];

/**
 * Returns true if the section has no negative marking.
 */
function isNoNegativeSection(sectionName) {
  const lower = sectionName.toLowerCase().trim();
  return NO_NEGATIVE_SECTIONS.some(s => lower.includes(s));
}

/**
 * Calculates score for a single question given its section.
 */
function scoreQuestion(question) {
  const { correct, wrong, section } = question;
  const noNeg = isNoNegativeSection(section);

  if (correct) return 4;
  if (wrong) return noNeg ? 0 : -1;
  return 0; // unattempted
}

/**
 * Groups questions by section name (normalized).
 */
function groupBySection(questions) {
  const groups = {};
  for (const q of questions) {
    const key = q.section.trim();
    if (!groups[key]) groups[key] = [];
    groups[key].push(q);
  }
  return groups;
}

/**
 * Computes metrics for an array of questions (one section or all).
 */
function computeMetrics(questions) {
  let score = 0;
  let correct = 0;
  let wrong = 0;
  let unattempted = 0;
  let attempted = 0;

  for (const q of questions) {
    score += scoreQuestion(q);
    if (q.correct) correct++;
    else if (q.wrong) wrong++;
    else unattempted++;

    if (q.attempted) attempted++;
  }

  const total = questions.length;
  const accuracy = (correct + wrong) > 0
    ? Math.round((correct / (correct + wrong)) * 100)
    : 0;
  const attemptRate = total > 0
    ? Math.round((attempted / total) * 100)
    : 0;

  return { score, correct, wrong, unattempted, attempted, total, accuracy, attemptRate };
}

/**
 * Main scoring function.
 * Returns overall metrics + per-section breakdown.
 */
function calculateScore(questions) {
  const overall = computeMetrics(questions);
  const groups = groupBySection(questions);

  const sections = Object.entries(groups).map(([name, qs]) => {
    const metrics = computeMetrics(qs);
    return {
      name,
      hasNegativeMarking: !isNoNegativeSection(name),
      ...metrics,
    };
  });

  // Sort sections by name for consistent display
  sections.sort((a, b) => a.name.localeCompare(b.name));

  return {
    totalScore: overall.score,
    totalQuestions: overall.total,
    attempted: overall.attempted,
    unattempted: overall.unattempted,
    correct: overall.correct,
    wrong: overall.wrong,
    accuracy: overall.accuracy,
    attemptRate: overall.attemptRate,
    sections,
  };
}

/**
 * Generates human-readable insights based on metrics.
 */
function generateInsights(result) {
  const insights = [];
  const { accuracy, attemptRate, sections, correct, wrong } = result;

  // Overall accuracy insight
  if (accuracy >= 80 && attemptRate < 60) {
    insights.push({
      type: 'opportunity',
      text: 'High accuracy but low attempt rate — you can safely attempt more questions to boost your score.',
    });
  }

  if (accuracy < 50 && attemptRate > 70) {
    insights.push({
      type: 'warning',
      text: 'Low accuracy with high attempt rate — focus on accuracy before attempting more questions.',
    });
  }

  // Section-specific insights
  for (const sec of sections) {
    const isNoNeg = !sec.hasNegativeMarking;

    if (isNoNeg && sec.unattempted > 0) {
      insights.push({
        type: 'opportunity',
        text: `"${sec.name}" has NO negative marking — attempt all ${sec.unattempted} unattempted questions aggressively, even by guessing.`,
      });
    }

    if (sec.hasNegativeMarking && sec.accuracy < 50 && sec.wrong > 2) {
      insights.push({
        type: 'warning',
        text: `"${sec.name}" has negative marking and your accuracy is only ${sec.accuracy}% — wrong answers here cost you points. Attempt only when confident.`,
      });
    }

    if (sec.accuracy === 100 && sec.attempted > 0) {
      insights.push({
        type: 'strength',
        text: `Perfect accuracy in "${sec.name}" — this is your strongest section!`,
      });
    }

    if (sec.accuracy < 30 && sec.attempted > 0) {
      insights.push({
        type: 'weakness',
        text: `"${sec.name}" has very low accuracy (${sec.accuracy}%) — this needs focused practice.`,
      });
    }
  }

  // Find weakest section
  const attempted = sections.filter(s => s.attempted > 0);
  if (attempted.length > 1) {
    const weakest = attempted.reduce((a, b) => a.accuracy < b.accuracy ? a : b);
    const strongest = attempted.reduce((a, b) => a.accuracy > b.accuracy ? a : b);

    if (weakest.accuracy < 70) {
      insights.push({
        type: 'weakness',
        text: `Weakest section: "${weakest.name}" (${weakest.accuracy}% accuracy). Prioritize revision here.`,
      });
    }
    if (strongest !== weakest) {
      insights.push({
        type: 'strength',
        text: `Strongest section: "${strongest.name}" (${strongest.accuracy}% accuracy). Maintain this performance.`,
      });
    }
  }

  if (wrong > correct && result.sections.some(s => s.hasNegativeMarking)) {
    insights.push({
      type: 'warning',
      text: 'You have more wrong answers than correct in negatively marked sections — this is significantly reducing your total score.',
    });
  }

  return insights;
}

module.exports = { calculateScore, generateInsights, scoreQuestion };

/**
 * parser.js — PDF text extraction & question parsing
 * Handles messy, inconsistent text from DigiExam / TCS iON style PDFs
 */

/**
 * Splits raw PDF text into per-question blocks.
 * We look for "Question No." or "Q." markers as delimiters.
 */
function splitIntoQuestionBlocks(text) {
  // Normalize line endings and collapse excessive whitespace within lines
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  // Split on Question markers — support "Question No. 1", "Q1.", "Q. 1", "Question 1"
  const parts = normalized.split(
    /(?=(?:Question\s*No\.?\s*\d+|Q\.?\s*\d+)(?:\s|:|\.))/i
  );

  return parts.filter(p => p.trim().length > 10);
}

/**
 * Extracts the question number from a block.
 */
function extractQuestionNumber(block) {
  const match = block.match(/(?:Question\s*No\.?\s*|Q\.?\s*)(\d+)/i);
  return match ? parseInt(match[1], 10) : null;
}

/**
 * Extracts the section name from a block.
 * Looks for patterns like "Section : Verbal Ability" or "Section: Quantitative Ability MCQ"
 */
function extractSection(block) {
  // Pattern 1: explicit "Section : Name"
  let match = block.match(/Section\s*[:\-]\s*([^\n]+)/i);
  if (match) return match[1].trim();

  // Pattern 2: section label embedded in header rows
  match = block.match(/(?:Section|SECTION)\s+([A-Za-z][^\n]{2,40})/);
  if (match) return match[1].trim();

  return 'Unknown Section';
}

/**
 * Extracts the question status.
 * Values: "Answered", "Not Answered", "Marked for Review", "Not Visited"
 */
function extractStatus(block) {
  const match = block.match(/Status\s*[:\-]\s*([^\n]+)/i);
  if (!match) return 'Not Answered';

  const raw = match[1].trim();

  if (/answered/i.test(raw) && !/not/i.test(raw)) return 'Answered';
  if (/marked\s+for\s+review/i.test(raw)) return 'Marked for Review';
  if (/not\s+(answered|visited|attempted)/i.test(raw)) return 'Not Answered';

  return raw;
}

/**
 * Normalizes an answer value.
 * Strips whitespace, converts to lowercase, treats "--", "none", "" as null.
 */
function normalizeAnswer(val) {
  if (!val) return null;
  const trimmed = val.toString().trim();
  if (!trimmed || trimmed === '--' || trimmed.toLowerCase() === 'none') return null;
  return trimmed.toLowerCase();
}

/**
 * Extracts the given (student) answer.
 * Handles both "Given Answer: X" and "Chosen Option: X" patterns.
 */
function extractGivenAnswer(block) {
  // Try "Given Answer" first
  let match = block.match(/Given\s+Answer\s*[:\-]\s*([^\n]+)/i);
  if (match) return normalizeAnswer(match[1]);

  // Try "Chosen Option" (MCQ variant)
  match = block.match(/Chosen\s+Option\s*[:\-]\s*([^\n]+)/i);
  if (match) return normalizeAnswer(match[1]);

  // Try "Your Answer" / "Selected Answer"
  match = block.match(/(?:Your|Selected)\s+Answer\s*[:\-]\s*([^\n]+)/i);
  if (match) return normalizeAnswer(match[1]);

  return null;
}

/**
 * Extracts the correct (possible) answer.
 */
function extractCorrectAnswer(block) {
  // Pattern: "Possible Answer: X" or "Correct Answer: X"
  let match = block.match(/(?:Possible|Correct)\s+Answer\s*[:\-]\s*([^\n]+)/i);
  if (match) return normalizeAnswer(match[1]);

  // Pattern: "Answer Key: X"
  match = block.match(/Answer\s+Key\s*[:\-]\s*([^\n]+)/i);
  if (match) return normalizeAnswer(match[1]);

  return null;
}

/**
 * Determines if a question was answered correctly.
 * Handles numeric vs string comparison.
 */
function isCorrect(given, correct) {
  if (!given || !correct) return false;

  // Try numeric comparison first
  const gNum = parseFloat(given);
  const cNum = parseFloat(correct);
  if (!isNaN(gNum) && !isNaN(cNum)) return gNum === cNum;

  // String comparison (case-insensitive, trimmed)
  return given.trim().toLowerCase() === correct.trim().toLowerCase();
}

/**
 * Parses a single question block into a structured object.
 */
function parseQuestionBlock(block) {
  const questionNo = extractQuestionNumber(block);
  const section = extractSection(block);
  const status = extractStatus(block);
  const givenAnswer = extractGivenAnswer(block);
  const correctAnswer = extractCorrectAnswer(block);

  // Determine if attempted: status is "Answered" OR a given answer exists
  const attempted = status === 'Answered' || (!!givenAnswer && status !== 'Not Answered');

  // Determine correctness
  const correct = attempted && isCorrect(givenAnswer, correctAnswer);
  const wrong = attempted && !correct;

  return {
    questionNo,
    section,
    status,
    givenAnswer,
    correctAnswer,
    attempted,
    correct,
    wrong,
  };
}

/**
 * Main entry point: parse full PDF text into an array of question objects.
 * Falls back to alternative splitting if the primary approach yields < 3 questions.
 */
function extractQuestions(pdfText) {
  let blocks = splitIntoQuestionBlocks(pdfText);

  // Fallback: if we got very few blocks, try splitting on blank-line patterns
  if (blocks.length < 3) {
    blocks = pdfText
      .split(/\n{3,}/)
      .filter(b => /(?:question|status|answer)/i.test(b));
  }

  const questions = blocks
    .map(block => parseQuestionBlock(block))
    .filter(q => q.questionNo !== null); // discard blocks without a question number

  // Deduplicate by question number (keep last occurrence in case of duplicate parsing)
  const seen = new Map();
  for (const q of questions) {
    seen.set(q.questionNo, q);
  }

  return Array.from(seen.values()).sort((a, b) => a.questionNo - b.questionNo);
}

module.exports = { extractQuestions };

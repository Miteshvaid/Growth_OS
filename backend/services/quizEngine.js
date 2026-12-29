/**
 * Evidence-based deterministic Quiz Engine & Quality Validator.
 *
 * Replaces arbitrary keyword-to-sentence pairing with relationship extraction
 * (creator, organization, year, acronym, definition, colon property, and
 * strictly validated fill-in-the-blank).
 */

const BANNED_PREFIX_PATTERNS = [
  /^fill in the key term from your note[^:]*:\s*/i,
  /^from your note[^:]*:\s*/i,
  /^according to the provided content[^:]*[,:]\s*/i,
  /^based on the above information[^:]*[,:]\s*/i,
  /^here is a question generated from your notes[^:]*:\s*/i,
];

const KNOWN_CREATORS = [
  "Dennis Ritchie",
  "James Gosling",
  "Bjarne Stroustrup",
  "Guido van Rossum",
  "Brendan Eich",
  "Ken Thompson",
  "Linus Torvalds",
  "Anders Hejlsberg",
  "Tim Berners-Lee",
  "Alan Turing",
  "Donald Knuth",
  "Ada Lovelace",
];

const KNOWN_ORGS = [
  "Sun Microsystems",
  "Bell Labs",
  "Microsoft",
  "Google",
  "Netscape",
  "Oracle",
  "IBM",
  "CERN",
  "Apple",
  "MIT",
];

function stripBannedPrefixes(text = "") {
  let out = String(text || "").trim();
  for (const re of BANNED_PREFIX_PATTERNS) {
    out = out.replace(re, "");
  }
  return out.trim();
}

function hasBannedPrefix(text = "") {
  const s = String(text || "").trim();
  return BANNED_PREFIX_PATTERNS.some((re) => re.test(s));
}

function normalizeWhitespace(text = "") {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .trim();
}

const INVALID_SUBJECT_TERMS = new Set([
  "it", "this", "that", "they", "these", "those", "he", "she", "we", "you",
  "there", "here", "the", "a", "an", "is", "are", "was", "were", "and", "of",
  "in", "on", "to", "for", "with", "as", "by", "at", "from", "but", "or",
]);

function isInvalidSubject(term = "") {
  const norm = String(term || "").trim().toLowerCase();
  return !norm || norm.length < 2 || INVALID_SUBJECT_TERMS.has(norm);
}

function splitStatements(plainText = "") {
  const cleaned = normalizeWhitespace(plainText);
  if (!cleaned) return [];
  const raw = cleaned
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16);
  // Deduplicate exact sentences
  const seen = new Set();
  return raw.filter((s) => {
    const key = s.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function buildOptions(correct, pool = [], fallbackPool = []) {
  const norm = (v) => String(v || "").trim().toLowerCase();
  const seen = new Set([norm(correct)]);
  const distractors = [];

  for (const candidate of [...pool, ...fallbackPool]) {
    const c = String(candidate || "").trim();
    if (!c || seen.has(norm(c))) continue;
    seen.add(norm(c));
    distractors.push(c);
    if (distractors.length === 3) break;
  }

  if (distractors.length < 3) return null;

  // Deterministic rotation based on text length so correct answer isn't always index 0
  const all = [String(correct).trim(), ...distractors];
  const shift = String(correct).length % all.length;
  const rotated = [...all.slice(shift), ...all.slice(0, shift)];
  const correctIndex = rotated.findIndex((o) => norm(o) === norm(correct));
  return { options: rotated, correctIndex };
}

function buildYearDistractors(yearNum) {
  return [yearNum - 4, yearNum + 2, yearNum + 5, yearNum - 2, yearNum + 1]
    .filter((y) => y !== yearNum && y >= 1900 && y <= 2030)
    .map(String);
}

/**
 * Generates evidence-based, source-grounded quiz questions from plain text.
 * Never returns unrelated keyword answers or banned prefixes.
 */
function generateDeterministicQuiz({ title = "", plainText = "", difficulty = "medium", maxQuestions = 6 } = {}) {
  const statements = splitStatements(plainText);
  const questions = [];
  const usedPrompts = new Set();
  const extractedLabels = [];

  // First pass: collect labels/terms for plausible in-note distractors
  for (const s of statements) {
    const colonMatch = s.match(/^([A-Za-z][A-Za-z0-9\s-]{2,35}):\s+(.{8,})$/);
    if (colonMatch) {
      const label = colonMatch[1].replace(/^Features of\s+[A-Za-z0-9]+\s+/i, "").trim();
      if (label.length >= 3) extractedLabels.push(label);
    }
    const defMatch = s.match(/^([A-Z][A-Za-z0-9+#.-]*(?:\s+[A-Z][A-Za-z0-9+#.-]*){0,2})\s+is\s+(?:a|an|the)\s+/);
    if (defMatch) extractedLabels.push(defMatch[1].trim());
  }

  const pushQuestion = (q) => {
    const promptKey = q.prompt.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (usedPrompts.has(promptKey)) return;
    if (questions.length >= maxQuestions) return;
    usedPrompts.add(promptKey);
    questions.push({
      id: questions.length + 1,
      type: q.type || "mcq",
      prompt: q.prompt,
      question: q.prompt,
      options: q.options || [],
      correctIndex: typeof q.correctIndex === "number" ? q.correctIndex : 0,
      answer: q.answer || (q.options?.[q.correctIndex ?? 0] ?? ""),
      topic: q.topic || title || "Core",
      difficulty,
      explanation: q.explanation || "",
      sourceExcerpt: q.sourceExcerpt || "",
      generationMode: "local_fallback",
    });
  };

  for (const s of statements) {
    if (questions.length >= maxQuestions) break;

    // 1. Creator / Organization / Year pattern
    // e.g. "Java was developed by James Gosling at Sun Microsystems in 1995."
    const devMatch = s.match(
      /^([A-Za-z0-9+#.-]+)\s+was\s+(?:developed|created|invented|designed|founded)\s+by\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})(?:\s+at\s+([A-Z][A-Za-z0-9\s&.-]+?))?(?:\s+in\s+(\d{4}))?[.,]?$/
    );
    if (devMatch) {
      const [, subject, person, org, year] = devMatch;
      const creatorOpts = buildOptions(person, KNOWN_CREATORS);
      if (creatorOpts) {
        pushQuestion({
          type: "mcq",
          prompt: `Who developed ${subject}?`,
          options: creatorOpts.options,
          correctIndex: creatorOpts.correctIndex,
          answer: person,
          topic: `${subject} History`,
          explanation: s,
          sourceExcerpt: s,
        });
      }
      if (org) {
        const orgOpts = buildOptions(org.trim(), KNOWN_ORGS);
        if (orgOpts) {
          pushQuestion({
            type: "mcq",
            prompt: `At which organization was ${subject} developed?`,
            options: orgOpts.options,
            correctIndex: orgOpts.correctIndex,
            answer: org.trim(),
            topic: `${subject} History`,
            explanation: s,
            sourceExcerpt: s,
          });
        }
      }
      if (year) {
        const yearOpts = buildOptions(year, buildYearDistractors(Number(year)));
        if (yearOpts) {
          pushQuestion({
            type: "mcq",
            prompt: `In which year was ${subject} introduced?`,
            options: yearOpts.options,
            correctIndex: yearOpts.correctIndex,
            answer: year,
            topic: `${subject} History`,
            explanation: s,
            sourceExcerpt: s,
          });
        }
      }
      continue;
    }

    // 2. Acronym expansion pattern (preserves hyphenated / Unicode-dash terms!)
    // e.g. "Object-Oriented Analysis (OOA)", "Write Once, Run Anywhere (WORA)"
    const acroMatch = s.match(
      /([A-Z][A-Za-z0-9]*(?:[-\u2013\u2014][A-Za-z0-9]+)*(?:[\s,]+[A-Z][A-Za-z0-9]*(?:[-\u2013\u2014][A-Za-z0-9]+)*){1,6})\s*\(([A-Z]{2,10})\)/
    );
    if (acroMatch) {
      const expansion = acroMatch[1].trim();
      const acronym = acroMatch[2].trim();
      if (expansion.length >= 4 && acronym.length >= 2) {
        pushQuestion({
          type: "short_answer",
          prompt: `What does ${acronym} stand for?`,
          options: [],
          correctIndex: 0,
          answer: expansion,
          sampleAnswer: expansion,
          topic: acronym,
          explanation: `${acronym} stands for ${expansion}.`,
          sourceExcerpt: s,
        });
        continue;
      }
    }

    // 3. Colon property / feature definition pattern
    // e.g. "Object-Oriented: Based on classes and objects."
    const colonMatch = s.match(/^([A-Za-z][A-Za-z0-9\s-]{2,40}):\s+(.{8,})$/);
    if (colonMatch) {
      const rawLabel = colonMatch[1].trim();
      const label = rawLabel.replace(/^Features of\s+[A-Za-z0-9]+\s+/i, "").trim();
      const desc = colonMatch[2].trim().replace(/\.$/, "");
      if (label.length >= 3 && desc.length >= 8) {
        const labelOpts = buildOptions(
          label,
          extractedLabels,
          ["Procedural", "Manual Memory Management", "Hardware-Dependent", "Single-Threaded Only"]
        );
        if (labelOpts) {
          pushQuestion({
            type: "mcq",
            prompt: `Which concept is described as "${desc}"?`,
            options: labelOpts.options,
            correctIndex: labelOpts.correctIndex,
            answer: label,
            topic: label,
            explanation: `${label}: ${desc}.`,
            sourceExcerpt: s,
          });
          continue;
        }
      }
    }

    // 4. Definition pattern (rejects pronouns like "It", "This", "That")
    // e.g. "Java is a high-level, class-based, object-oriented..."
    const defMatch = s.match(/^([A-Z][A-Za-z0-9+#.-]*(?:\s+[A-Z][A-Za-z0-9+#.-]*){0,3})\s+is\s+(a|an|the)\s+(.{15,})$/);
    if (defMatch) {
      const rawTerm = defMatch[1].trim();
      const isPronoun = isInvalidSubject(rawTerm);
      const resolvedTerm = isPronoun && title && !/^untitled/i.test(title) ? title.trim() : rawTerm;
      if (isInvalidSubject(resolvedTerm)) {
        continue;
      }
      const blanked = isPronoun
        ? `______ is ${defMatch[2]} ${defMatch[3]}`
        : s.replace(new RegExp(`\\b${rawTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"), "______");
      if (blanked.includes("______")) {
        const opts = buildOptions(resolvedTerm, extractedLabels, ["Python", "C++", "JavaScript", "Ruby"]);
        if (opts) {
          pushQuestion({
            type: "mcq",
            prompt: blanked,
            options: opts.options,
            correctIndex: opts.correctIndex,
            answer: resolvedTerm,
            topic: resolvedTerm,
            explanation: isPronoun ? `${resolvedTerm} is ${defMatch[2]} ${defMatch[3]}` : s,
            sourceExcerpt: s,
          });
          continue;
        }
      }
    }
  }

  return { questions: validateQuizQuestions(questions) };
}

/**
 * Validates educational quality of quiz questions (both AI-generated and fallback).
 */
function validateQuizQuestions(questions = []) {
  const valid = [];
  const seenPrompts = new Set();

  for (const q of questions) {
    if (!q || typeof q !== "object") continue;
    const rawPrompt = String(q.prompt || q.question || "").trim();
    if (!rawPrompt || rawPrompt.length < 6) continue;
    if (hasBannedPrefix(rawPrompt)) continue;

    const promptKey = rawPrompt.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (seenPrompts.has(promptKey)) continue;

    const type = q.type || (Array.isArray(q.options) && q.options.length >= 2 ? "mcq" : "short_answer");

    if (type === "fill_blank" && !rawPrompt.includes("______") && !rawPrompt.includes("___")) {
      continue;
    }

    if (type === "mcq") {
      if (!Array.isArray(q.options) || q.options.length < 2) continue;
      const cleanOpts = q.options.map((o) => String(o || "").trim()).filter(Boolean);
      const uniqueOpts = new Set(cleanOpts.map((o) => o.toLowerCase()));
      if (uniqueOpts.size !== cleanOpts.length) continue;
      const idx = typeof q.correctIndex === "number" ? q.correctIndex : 0;
      if (idx < 0 || idx >= cleanOpts.length) continue;

      seenPrompts.add(promptKey);
      valid.push({
        ...q,
        type: "mcq",
        prompt: rawPrompt,
        question: rawPrompt,
        options: cleanOpts,
        correctIndex: idx,
        answer: q.answer || cleanOpts[idx],
      });
    } else {
      const answer = String(q.answer || q.sampleAnswer || "").trim();
      if (!answer || isInvalidSubject(answer)) continue;
      seenPrompts.add(promptKey);
      valid.push({
        ...q,
        type,
        prompt: rawPrompt,
        question: rawPrompt,
        options: [],
        correctIndex: 0,
        answer,
        sampleAnswer: q.sampleAnswer || answer,
      });
    }
  }

  return valid;
}

module.exports = {
  generateDeterministicQuiz,
  validateQuizQuestions,
  stripBannedPrefixes,
  hasBannedPrefix,
};

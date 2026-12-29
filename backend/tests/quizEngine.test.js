const test = require("node:test");
const assert = require("node:assert/strict");
const {
  generateDeterministicQuiz,
  validateQuizQuestions,
  hasBannedPrefix,
} = require("../services/quizEngine");

const SCREENSHOT_JAVA_NOTE = [
  "Java is a high-level, class-based, object-oriented, and platform-independent programming language used to develop web applications, mobile applications, desktop software, and enterprise applications.",
  "Java was developed by James Gosling at Sun Microsystems in 1995.",
  "Features of Java Platform Independent: Write Once, Run Anywhere (WORA).",
  "Object-Oriented: Based on classes and objects.",
].join("\n");

test("Java screenshot note produces accurate, natural questions with no generic prefixes", () => {
  const { questions } = generateDeterministicQuiz({
    title: "Untitled Note",
    plainText: SCREENSHOT_JAVA_NOTE,
    difficulty: "medium",
  });

  assert.ok(questions.length >= 4, `Expected >= 4 questions, got ${questions.length}`);

  for (const q of questions) {
    assert.equal(hasBannedPrefix(q.prompt), false, `Banned prefix in: ${q.prompt}`);
    assert.ok(!/Untitled Note/i.test(q.prompt), `Note title leaked into prompt: ${q.prompt}`);
    if (q.type === "mcq") {
      assert.ok(q.options.length >= 2);
      const unique = new Set(q.options.map((o) => o.toLowerCase()));
      assert.equal(unique.size, q.options.length, `Duplicate options in: ${q.prompt}`);
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    }
  }

  const creatorQ = questions.find((q) => /who developed java/i.test(q.prompt));
  assert.ok(creatorQ, "Should generate 'Who developed Java?' question");
  assert.equal(creatorQ.options[creatorQ.correctIndex], "James Gosling");

  const orgQ = questions.find((q) => /organization/i.test(q.prompt));
  assert.ok(orgQ, "Should generate organization question");
  assert.equal(orgQ.options[orgQ.correctIndex], "Sun Microsystems");

  const yearQ = questions.find((q) => /year/i.test(q.prompt));
  assert.ok(yearQ, "Should generate year question");
  assert.equal(yearQ.options[yearQ.correctIndex], "1995");

  const acroQ = questions.find((q) => /WORA/i.test(q.prompt));
  assert.ok(acroQ, "Should generate WORA acronym question");
  assert.equal(acroQ.answer, "Write Once, Run Anywhere");
});

test("validateQuizQuestions rejects banned prefixes, missing blanks, duplicate options, and duplicates", () => {
  const dirty = [
    {
      type: "mcq",
      prompt: 'Fill in the key term from your note "Untitled Note": Java was developed by James Gosling.',
      options: ["Applications", "Java", "OOP", "WORA"],
      correctIndex: 0,
    },
    {
      type: "fill_blank",
      prompt: "Java was developed in 1995 without any blank here.",
      answer: "1995",
    },
    {
      type: "mcq",
      prompt: "Who created Java?",
      options: ["James Gosling", "james gosling", "Dennis Ritchie"],
      correctIndex: 0,
    },
    {
      type: "mcq",
      prompt: "Who developed Java?",
      options: ["James Gosling", "Dennis Ritchie", "Guido van Rossum", "Bjarne Stroustrup"],
      correctIndex: 0,
    },
    {
      type: "mcq",
      prompt: "Who developed Java?",
      options: ["James Gosling", "Dennis Ritchie", "Guido van Rossum", "Bjarne Stroustrup"],
      correctIndex: 0,
    },
  ];

  const clean = validateQuizQuestions(dirty);
  assert.equal(clean.length, 1);
  assert.equal(clean[0].prompt, "Who developed Java?");
});

test("generateDeterministicQuiz handles short/insufficient notes gracefully", () => {
  const { questions } = generateDeterministicQuiz({
    title: "Short Note",
    plainText: "Just a fragment.",
  });
  assert.deepEqual(questions, []);
});

test("OOSE note resolves pronoun subject and preserves full hyphenated acronym expansions", () => {
  const ooseNote = [
    "It is a software development approach that uses object-oriented concepts like classes, objects, inheritance, encapsulation, polymorphism, and abstraction to design and develop software.",
    "Object-Oriented Analysis (OOA)",
    "Object-Oriented Design (OOD)",
    "Object-Oriented Programming (OOP)",
  ].join("\n");

  const { questions } = generateDeterministicQuiz({
    title: "OOSE",
    plainText: ooseNote,
    difficulty: "medium",
  });

  // No question should ever use pronoun "It" as the answer
  for (const q of questions) {
    assert.notEqual(String(q.answer).toLowerCase(), "it");
    assert.ok(String(q.answer || q.options?.[q.correctIndex]).trim().length > 0);
  }

  const defQ = questions.find((q) => /software development approach/i.test(q.prompt));
  assert.ok(defQ, "Should resolve 'It' to note title 'OOSE'");
  assert.equal(defQ.answer, "OOSE");

  const ooa = questions.find((q) => /OOA/.test(q.prompt));
  assert.ok(ooa);
  assert.equal(ooa.answer, "Object-Oriented Analysis");

  const ood = questions.find((q) => /OOD/.test(q.prompt));
  assert.ok(ood);
  assert.equal(ood.answer, "Object-Oriented Design");

  const oop = questions.find((q) => /OOP/.test(q.prompt));
  assert.ok(oop);
  assert.equal(oop.answer, "Object-Oriented Programming");
});

test("Pronoun-led sentence with Untitled Note is skipped rather than answering 'It'", () => {
  const { questions } = generateDeterministicQuiz({
    title: "Untitled Note",
    plainText: "It is a software development approach that uses classes and objects to design software.",
  });
  assert.equal(questions.length, 0);
});

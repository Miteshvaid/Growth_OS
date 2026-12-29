const crypto = require("crypto");
const FlashcardDeck = require("../models/FlashcardDeck");
const Flashcard = require("../models/Flashcard");
const { Quiz, QuizAttempt } = require("../models/Quiz");
const { scheduleNextReview } = require("../services/revisionEngine");
const { recalculateTopicProgress } = require("../services/topicProgressService");
const { logActivity } = require("../services/logActivity");
const { sanitizePlainText } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

// ---- DECKS ----
exports.getDecks = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [decks, cards] = await Promise.all([
    FlashcardDeck.find({ userId })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .sort({ createdAt: -1 })
      .lean(),
    Flashcard.find({ userId }).select("deckId fsrs.dueDate fsrs.state").lean(),
  ]);
  const now = new Date();
  const enriched = decks.map((d) => {
    const dCards = cards.filter((c) => String(c.deckId) === String(d._id));
    const dueCount = dCards.filter((c) => new Date(c.fsrs?.dueDate || 0) <= now).length;
    const newCount = dCards.filter((c) => c.fsrs?.state === "new").length;
    return { ...d, cardCount: dCards.length, dueCount, newCount };
  });
  return res.json({ success: true, data: enriched });
});

exports.createDeck = asyncHandler(async (req, res) => {
  const title = sanitizePlainText(req.body?.title, 140);
  if (!title) throw new AppError(400, "Deck title is required", "VALIDATION_ERROR");
  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: req.body?.subjectId || null,
    topicId: req.body?.topicId || null,
  });
  const deck = await FlashcardDeck.create({
    userId: req.user._id,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    title,
    description: sanitizePlainText(req.body?.description, 400),
    color: sanitizePlainText(req.body?.color || "#818CF8", 20),
  });
  return res.status(201).json({ success: true, data: deck });
});

exports.deleteDeck = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.deckId)) throw new AppError(400, "Invalid deck id", "INVALID_ID");
  await FlashcardDeck.findOneAndDelete({ _id: req.params.deckId, userId: req.user._id });
  await Flashcard.deleteMany({ deckId: req.params.deckId, userId: req.user._id });
  return res.json({ success: true, message: "Deck deleted" });
});

// ---- FLASHCARDS ----
exports.getCards = asyncHandler(async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.deckId && isValidObjectId(req.query.deckId)) filter.deckId = req.query.deckId;
  if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.topicId && isValidObjectId(req.query.topicId)) filter.topicId = req.query.topicId;
  if (req.query.dueOnly === "true") filter["fsrs.dueDate"] = { $lte: new Date() };

  const cards = await Flashcard.find(filter)
    .populate("deckId", "title color")
    .populate("subjectId", "name color")
    .populate("topicId", "title")
    .sort({ "fsrs.dueDate": 1 })
    .limit(300)
    .lean();

  return res.json({ success: true, data: cards });
});

exports.getRevisionOverview = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const now = new Date();
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const [cards, attempts] = await Promise.all([
    Flashcard.find({ userId })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .lean(),
    QuizAttempt.find({ userId }).sort({ completedAt: -1 }).limit(30).lean(),
  ]);

  const dueToday = cards.filter((c) => new Date(c.fsrs?.dueDate || 0) <= now).length;
  const newCards = cards.filter((c) => c.fsrs?.state === "new").length;
  const allReviews = cards.flatMap((c) => c.reviewHistory || []);
  const reviewedToday = allReviews.filter((r) => new Date(r.reviewedAt) >= todayStart).length;
  const accurateReviews = allReviews.filter((r) => r.rating >= 3).length;
  const accuracy = allReviews.length ? Math.round((accurateReviews / allReviews.length) * 100) : 0;

  const upcoming7d = cards.filter((c) => {
    const due = new Date(c.fsrs?.dueDate || 0);
    return due > now && due <= new Date(now.getTime() + 7 * 86400000);
  }).length;

  return res.json({
    success: true,
    data: {
      totalCards: cards.length,
      dueToday,
      newCards,
      reviewedToday,
      upcoming7d,
      reviewAccuracy: accuracy,
      totalQuizAttempts: attempts.length,
      avgQuizScore: attempts.length
        ? Math.round(attempts.reduce((s, a) => s + a.scorePercent, 0) / attempts.length)
        : 0,
    },
  });
});

exports.createCard = asyncHandler(async (req, res) => {
  const { deckId, front, back, subjectId, topicId, noteId, difficulty, source } = req.body || {};
  const cleanFront = sanitizePlainText(front, 1500);
  const cleanBack = sanitizePlainText(back, 2500);
  if (!cleanFront || !cleanBack) throw new AppError(400, "Question and answer are required", "VALIDATION_ERROR");

  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: subjectId || null,
    topicId: topicId || null,
    noteId: noteId || null,
    deckId: deckId || null,
  });
  let targetDeckId = refs.deckId;
  if (!targetDeckId) {
    let defaultDeck = await FlashcardDeck.findOne({ userId: req.user._id, title: "General Revision" });
    if (!defaultDeck) {
      defaultDeck = await FlashcardDeck.create({
        userId: req.user._id,
        title: "General Revision",
        subjectId: refs.subjectId,
      });
    }
    targetDeckId = defaultDeck._id;
  }

  const card = await Flashcard.create({
    userId: req.user._id,
    deckId: targetDeckId,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    noteId: refs.noteId,
    front: cleanFront,
    back: cleanBack,
    difficulty: ["easy", "medium", "hard"].includes(difficulty) ? difficulty : "medium",
    source: source === "ai" ? "ai" : "manual",
  });

  return res.status(201).json({ success: true, data: card });
});

exports.updateCard = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.cardId)) throw new AppError(400, "Invalid card id", "INVALID_ID");
  const update = {};
  if (req.body?.front !== undefined) update.front = sanitizePlainText(req.body.front, 1500);
  if (req.body?.back !== undefined) update.back = sanitizePlainText(req.body.back, 2500);
  if (["easy", "medium", "hard"].includes(req.body?.difficulty)) update.difficulty = req.body.difficulty;
  if (req.body?.subjectId !== undefined) {
    const r = await verifyOwnedRefs(req.user._id, { subjectId: req.body.subjectId || null });
    update.subjectId = r.subjectId;
  }
  if (req.body?.topicId !== undefined) {
    const r = await verifyOwnedRefs(req.user._id, { topicId: req.body.topicId || null });
    update.topicId = r.topicId;
  }

  const card = await Flashcard.findOneAndUpdate({ _id: req.params.cardId, userId: req.user._id }, { $set: update }, { new: true });
  if (!card) throw new AppError(404, "Flashcard not found", "NOT_FOUND");
  return res.json({ success: true, data: card });
});

exports.deleteCard = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.cardId)) throw new AppError(400, "Invalid card id", "INVALID_ID");
  await Flashcard.findOneAndDelete({ _id: req.params.cardId, userId: req.user._id });
  return res.json({ success: true, message: "Flashcard deleted" });
});

exports.reviewCard = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.cardId)) throw new AppError(400, "Invalid card id", "INVALID_ID");
  const rating = Math.max(1, Math.min(4, Math.round(Number(req.body?.rating) || 3)));
  const card = await Flashcard.findOne({ _id: req.params.cardId, userId: req.user._id });
  if (!card) throw new AppError(404, "Flashcard not found", "NOT_FOUND");

  const scheduled = scheduleNextReview(card.fsrs || {}, rating, new Date());
  card.fsrs = scheduled.fsrs;
  card.reviewHistory.push({
    rating,
    reviewedAt: new Date(),
    intervalDays: scheduled.intervalDays,
    retrievability: scheduled.retrievability,
  });
  await card.save();

  if (card.topicId) {
    await recalculateTopicProgress(req.user._id, card.topicId);
  }

  await logActivity({
    user: req.user,
    type: "flashcard_reviewed",
    entityType: "Flashcard",
    entityId: card._id,
    subjectId: card.subjectId,
    topicId: card.topicId,
    summary: `Reviewed flashcard (rating: ${["", "Again", "Hard", "Good", "Easy"][rating]})`,
    countsForStreak: true,
  });

  return res.json({ success: true, data: { card, intervalDays: scheduled.intervalDays } });
});

// ---- QUIZZES ----
exports.getQuizzes = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [quizzes, attempts] = await Promise.all([
    Quiz.find({ userId })
      .populate("subjectId", "name color")
      .populate("topicId", "title")
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    QuizAttempt.find({ userId }).sort({ completedAt: -1 }).limit(50).lean(),
  ]);
  return res.json({ success: true, data: { quizzes, attempts } });
});

exports.createQuiz = asyncHandler(async (req, res) => {
  const b = req.body || {};
  const title = sanitizePlainText(b.title, 160);
  if (!title || !Array.isArray(b.questions) || b.questions.length === 0) {
    throw new AppError(400, "Quiz title and at least one question are required", "VALIDATION_ERROR");
  }

  const questions = b.questions.map((q) => ({
    type: q.type === "short_answer" ? "short_answer" : "mcq",
    prompt: sanitizePlainText(q.prompt || q.question, 1000),
    options: Array.isArray(q.options) ? q.options.map((o) => sanitizePlainText(o, 400)).slice(0, 6) : [],
    correctIndex: Math.max(0, Math.min(5, Number(q.correctIndex) || 0)),
    sampleAnswer: sanitizePlainText(q.sampleAnswer || q.answer || "", 1000),
    topic: sanitizePlainText(q.topic || "Core", 120),
    difficulty: ["easy", "medium", "hard"].includes(q.difficulty) ? q.difficulty : "medium",
    explanation: sanitizePlainText(q.explanation, 1200),
  })).filter((q) => q.prompt);

  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: b.subjectId || null,
    topicId: b.topicId || null,
    noteId: b.noteId || null,
  });

  const quiz = await Quiz.create({
    userId: req.user._id,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    noteId: refs.noteId,
    title,
    topic: sanitizePlainText(b.topic, 140),
    difficulty: ["easy", "medium", "hard", "adaptive"].includes(b.difficulty) ? b.difficulty : "medium",
    source: ["note", "topic", "manual"].includes(b.source) ? b.source : "manual",
    questions,
    isAIGenerated: Boolean(b.isAIGenerated),
  });

  return res.status(201).json({ success: true, data: quiz });
});

exports.submitQuizAttempt = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.quizId)) throw new AppError(400, "Invalid quiz id", "INVALID_ID");
  const quiz = await Quiz.findOne({ _id: req.params.quizId, userId: req.user._id });
  if (!quiz) throw new AppError(404, "Quiz not found", "NOT_FOUND");

  const submissionKey = sanitizePlainText(req.body?.submissionKey || crypto.randomUUID(), 120);
  const existing = await QuizAttempt.findOne({ userId: req.user._id, submissionKey });
  if (existing) return res.json({ success: true, data: existing, duplicate: true });

  const userAnswers = Array.isArray(req.body?.answers) ? req.body.answers : [];
  let correctCount = 0;
  const weakSet = new Set();

  const graded = quiz.questions.map((q) => {
    const ans = userAnswers.find((a) => String(a.questionId) === String(q._id)) || {};
    if (q.type === "short_answer") {
      const normalize = (v) =>
        String(v || "")
          .toLowerCase()
          .replace(/[-\u2013\u2014]/g, " ")
          .replace(/[^a-z0-9\s]/g, "")
          .replace(/\s+/g, " ")
          .trim();
      const text = normalize(sanitizePlainText(ans.textAnswer, 1000));
      const target = normalize(q.sampleAnswer || "");
      const isExact = Boolean(target) && text === target;
      const keywords = target.split(" ").filter((w) => w.length > 3);
      const matches = keywords.length ? keywords.filter((kw) => text.split(" ").includes(kw)).length : 0;
      const isCorrect = isExact || (keywords.length >= 2 && matches === keywords.length);
      if (isCorrect) correctCount += 1;
      else if (q.topic) weakSet.add(q.topic);
      return {
        questionId: q._id,
        textAnswer: ans.textAnswer || "",
        isCorrect,
        needsReview: !isExact,
        feedback: isCorrect
          ? `Correct! Expected answer: ${q.sampleAnswer}`
          : `Expected answer: ${q.sampleAnswer || q.explanation}`,
      };
    }

    const selected = typeof ans.selectedIndex === "number" ? ans.selectedIndex : null;
    const isCorrect = selected === q.correctIndex;
    if (isCorrect) correctCount += 1;
    else if (q.topic) weakSet.add(q.topic);
    return {
      questionId: q._id,
      selectedIndex: selected,
      isCorrect,
      feedback: q.explanation || "",
    };
  });

  const total = quiz.questions.length || 1;
  const scorePercent = Math.round((correctCount / total) * 100);
  const attempt = await QuizAttempt.create({
    userId: req.user._id,
    quizId: quiz._id,
    subjectId: quiz.subjectId,
    topicId: quiz.topicId,
    submissionKey,
    answers: graded,
    scorePercent,
    correctCount,
    totalQuestions: total,
    difficulty: quiz.difficulty,
    weakTopics: [...weakSet],
    passed: scorePercent >= 70,
    completedAt: new Date(),
  });

  if (quiz.topicId) {
    await recalculateTopicProgress(req.user._id, quiz.topicId);
  }

  await logActivity({
    user: req.user,
    type: "quiz_submitted",
    entityType: "QuizAttempt",
    entityId: attempt._id,
    subjectId: quiz.subjectId,
    topicId: quiz.topicId,
    summary: `Scored ${scorePercent}% on "${quiz.title}"`,
    countsForStreak: true,
  });

  return res.status(201).json({ success: true, data: attempt });
});

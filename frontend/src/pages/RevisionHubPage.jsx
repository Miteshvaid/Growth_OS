import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Layers, HelpCircle, Plus, RotateCw, Trash2, CheckCircle2, XCircle,
  BookOpen, Flame, Target,
} from "lucide-react";
import { toast } from "sonner";
import AppShell from "../components/AppShell";
import { Badge, Button, Card, EmptyState, Modal, Tabs } from "../components/ui";
import api, { getApiError } from "../lib/api";

export default function RevisionHubPage() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState("review"); // review | decks | quizzes
  const [overview, setOverview] = useState({});
  const [decks, setDecks] = useState([]);
  const [dueCards, setDueCards] = useState([]);
  const [allCards, setAllCards] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);

  // Review state
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Modals
  const [deckModal, setDeckModal] = useState(false);
  const [deckForm, setDeckForm] = useState({ title: "", description: "", subjectId: "" });
  const [cardModal, setCardModal] = useState(false);
  const [cardForm, setCardForm] = useState({ deckId: "", front: "", back: "", subjectId: "", topicId: "", difficulty: "medium" });

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [ov, dRes, dueRes, allRes, qRes, sRes, tpRes] = await Promise.all([
        api.get("/revision/overview"),
        api.get("/revision/decks"),
        api.get("/revision/cards", { params: { dueOnly: "true" } }),
        api.get("/revision/cards"),
        api.get("/revision/quizzes"),
        api.get("/knowledge/subjects"),
        api.get("/knowledge/topics"),
      ]);
      setOverview(ov.data?.data || {});
      setDecks(dRes.data?.data || []);
      setDueCards(dueRes.data?.data || []);
      setAllCards(allRes.data?.data || []);
      setQuizzes(qRes.data?.data?.quizzes || []);
      setAttempts(qRes.data?.data?.attempts || []);
      setSubjects(sRes.data?.data || []);
      setTopics(tpRes.data?.data || []);
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    if (params.get("new") === "card") {
      setCardModal(true);
      params.delete("new");
      setParams(params, { replace: true });
    }
  }, [params, setParams]);

  const currentCard = dueCards[reviewIdx] || null;

  const handleRate = useCallback(async (rating) => {
    if (!currentCard) return;
    try {
      const { data } = await api.post(`/revision/cards/${currentCard._id}/review`, { rating });
      toast.success(`Next review in ${data.data.intervalDays} day(s).`);
      setRevealed(false);
      setReviewIdx(0);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  }, [currentCard, loadAll]);

  // Keyboard shortcuts during review (Space = reveal, 1–4 = rate)
  useEffect(() => {
    if (tab !== "review" || !currentCard) return;
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      if (e.code === "Space") { e.preventDefault(); setRevealed((r) => !r); }
      else if (revealed && ["1", "2", "3", "4"].includes(e.key)) handleRate(Number(e.key));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, currentCard, revealed, handleRate]);

  const handleCreateDeck = async (e) => {
    e.preventDefault();
    try {
      await api.post("/revision/decks", deckForm);
      toast.success("Deck created.");
      setDeckModal(false);
      setDeckForm({ title: "", description: "", subjectId: "" });
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleCreateCard = async (e) => {
    e.preventDefault();
    try {
      await api.post("/revision/cards", cardForm);
      toast.success("Flashcard added!");
      setCardModal(false);
      setCardForm({ deckId: "", front: "", back: "", subjectId: "", topicId: "", difficulty: "medium" });
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    try {
      const payload = activeQuiz.questions.map((q) => ({
        questionId: q._id,
        selectedIndex: q.type === "mcq" ? answers[q._id] : null,
        textAnswer: q.type === "short_answer" ? (answers[q._id] || "") : "",
      }));
      const { data } = await api.post(`/revision/quizzes/${activeQuiz._id}/submit`, {
        answers: payload,
        submissionKey: `quiz-${activeQuiz._id}-${Date.now()}`,
      });
      setQuizResult(data.data);
      toast.success(`Quiz scored: ${data.data.scorePercent}%`);
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  return (
    <AppShell
      title="Revision Hub"
      subtitle="Active recall with FSRS spaced repetition flashcards and topic quizzes."
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDeckModal(true)}><Plus className="w-3.5 h-3.5" /> Deck</Button>
          <Button size="sm" variant="primary" onClick={() => setCardModal(true)}><Plus className="w-3.5 h-3.5" /> Flashcard</Button>
        </div>
      }
    >
      {/* Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="flex justify-between text-xs text-muted"><span>Due Today</span><RotateCw className="w-3.5 h-3.5 text-warning" /></div>
          <div className="text-2xl font-semibold text-ink mt-1">{overview.dueToday || 0}</div>
          <div className="text-[11px] text-muted">{overview.newCards || 0} new cards</div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-muted"><span>Reviewed Today</span><Flame className="w-3.5 h-3.5 text-growth" /></div>
          <div className="text-2xl font-semibold text-ink mt-1">{overview.reviewedToday || 0}</div>
          <div className="text-[11px] text-muted">{overview.upcoming7d || 0} due next 7d</div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-muted"><span>Recall Accuracy</span><Target className="w-3.5 h-3.5 text-accent" /></div>
          <div className="text-2xl font-semibold text-ink mt-1">{overview.reviewAccuracy || 0}%</div>
          <div className="text-[11px] text-muted">{overview.totalCards || 0} total cards</div>
        </Card>
        <Card className="p-4">
          <div className="flex justify-between text-xs text-muted"><span>Avg Quiz Score</span><BookOpen className="w-3.5 h-3.5 text-growth" /></div>
          <div className="text-2xl font-semibold text-ink mt-1">{overview.avgQuizScore || 0}%</div>
          <div className="text-[11px] text-muted">{overview.totalQuizAttempts || 0} attempts</div>
        </Card>
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { id: "review", label: "Review Queue", icon: RotateCw, badge: dueCards.length },
          { id: "decks", label: "Decks & Cards", icon: Layers },
          { id: "quizzes", label: "Quizzes", icon: HelpCircle, badge: quizzes.length },
        ]}
      />

      {/* REVIEW QUEUE */}
      {tab === "review" && (
        !currentCard ? (
          <EmptyState
            icon={CheckCircle2}
            title="All caught up!"
            description="No flashcards are due for review right now. Create a flashcard manually or generate some from your Knowledge Garden notes."
            action={<Button onClick={() => setCardModal(true)}>Add Flashcard</Button>}
          />
        ) : (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="flex items-center justify-between text-xs text-muted">
              <span>Card {reviewIdx + 1} of {dueCards.length} due</span>
              <span>Shortcut: Space to flip • 1–4 to rate</span>
            </div>
            <Card className="p-8 min-h-[260px] flex flex-col justify-between text-center space-y-6">
              <div className="flex items-center justify-center gap-2">
                {currentCard.subjectId?.name && <Badge color="accent">{currentCard.subjectId.name}</Badge>}
                {currentCard.topicId?.title && <Badge color="neutral">{currentCard.topicId.title}</Badge>}
                <Badge color="warning">{currentCard.fsrs?.state || "new"}</Badge>
              </div>
              <div className="space-y-4">
                <div className="text-lg font-medium text-ink leading-relaxed">{currentCard.front}</div>
                {revealed && (
                  <div className="pt-4 border-t border-border text-sm text-growth leading-relaxed">
                    {currentCard.back}
                  </div>
                )}
              </div>
              {!revealed ? (
                <Button variant="primary" className="mx-auto" onClick={() => setRevealed(true)}>Reveal Answer</Button>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { r: 1, label: "Again", sub: "1", cls: "border-danger/40 text-danger hover:bg-danger/10" },
                    { r: 2, label: "Hard", sub: "2", cls: "border-warning/40 text-warning hover:bg-warning/10" },
                    { r: 3, label: "Good", sub: "3", cls: "border-accent/40 text-accent hover:bg-accent/10" },
                    { r: 4, label: "Easy", sub: "4", cls: "border-growth/40 text-growth hover:bg-growth/10" },
                  ].map((opt) => (
                    <button
                      key={opt.r}
                      onClick={() => handleRate(opt.r)}
                      className={`py-2.5 rounded-lg border text-xs font-semibold transition-colors ${opt.cls}`}
                    >
                      <div>{opt.label}</div>
                      <div className="text-[10px] opacity-70 font-mono">[{opt.sub}]</div>
                    </button>
                  ))}
                </div>
              )}
            </Card>
          </div>
        )
      )}

      {/* DECKS & CARDS */}
      {tab === "decks" && (
        <div className="space-y-4">
          {decks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {decks.map((d) => (
                <Card key={d._id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{d.title}</h3>
                      <p className="text-[11px] text-muted">{d.subjectId?.name || "General"}</p>
                    </div>
                    <button onClick={async () => { if (!window.confirm("Delete deck and its cards?")) return; await api.delete(`/revision/decks/${d._id}`); loadAll(); }} className="text-muted hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span>{d.cardCount} cards</span>
                    <span className="text-warning font-medium">{d.dueCount} due</span>
                  </div>
                </Card>
              ))}
            </div>
          )}

          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-semibold text-ink">All Flashcards ({allCards.length})</h3>
            {allCards.length === 0 ? (
              <p className="text-xs text-muted">No flashcards created yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {allCards.map((c) => (
                  <div key={c._id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium text-ink">{c.front}</div>
                      <div className="text-muted mt-0.5">{c.back}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge color={c.source === "ai" ? "accent" : "neutral"}>{c.source}</Badge>
                      <button onClick={async () => { await api.delete(`/revision/cards/${c._id}`); loadAll(); }} className="text-muted hover:text-danger"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* QUIZZES */}
      {tab === "quizzes" && (
        activeQuiz ? (
          <Card className="p-6 space-y-5 max-w-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink">{activeQuiz.title}</h2>
              <Button size="sm" variant="secondary" onClick={() => { setActiveQuiz(null); setQuizResult(null); setAnswers({}); }}>Close</Button>
            </div>
            {quizResult ? (
              <div className="space-y-4">
                <div className={`p-4 rounded-lg border ${quizResult.passed ? "bg-growth/10 border-growth/30 text-growth" : "bg-warning/10 border-warning/30 text-warning"}`}>
                  <div className="text-lg font-bold">Score: {quizResult.scorePercent}% ({quizResult.correctCount}/{quizResult.totalQuestions})</div>
                  {quizResult.weakTopics?.length > 0 && (
                    <div className="text-xs mt-1">Review recommended: {quizResult.weakTopics.join(", ")}</div>
                  )}
                </div>
                {activeQuiz.questions.map((q, idx) => {
                  const res = quizResult.answers.find((a) => String(a.questionId) === String(q._id));
                  return (
                    <div key={q._id} className="p-3.5 rounded-lg bg-bg border border-border text-xs space-y-1.5">
                      <div className="flex items-start gap-2 font-medium text-ink">
                        {res?.isCorrect ? <CheckCircle2 className="w-4 h-4 text-growth shrink-0" /> : <XCircle className="w-4 h-4 text-danger shrink-0" />}
                        <span>{idx + 1}. {q.prompt}</span>
                      </div>
                      <p className="text-muted pl-6">{res?.feedback || q.explanation}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                {activeQuiz.questions.map((q, idx) => (
                  <div key={q._id} className="p-4 rounded-lg bg-bg border border-border space-y-2.5">
                    <div className="text-sm font-medium text-ink">{idx + 1}. {q.prompt}</div>
                    {q.type === "short_answer" ? (
                      <textarea className="go-input min-h-[70px]" placeholder="Type your answer..." value={answers[q._id] || ""} onChange={(e) => setAnswers({ ...answers, [q._id]: e.target.value })} />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt, oi) => (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => setAnswers({ ...answers, [q._id]: oi })}
                            className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                              answers[q._id] === oi ? "border-accent bg-accent/15 text-ink" : "border-border text-muted hover:text-ink"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                <Button variant="growth" onClick={handleSubmitQuiz}>Submit Quiz</Button>
              </div>
            )}
          </Card>
        ) : quizzes.length === 0 ? (
          <EmptyState
            icon={HelpCircle}
            title="No quizzes saved yet"
            description="Open any note in Knowledge Garden and run Growth AI → Quiz to generate and save a practice quiz here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {quizzes.map((q) => {
              const lastAttempt = attempts.find((a) => String(a.quizId) === String(q._id));
              return (
                <Card key={q._id} className="p-5 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">{q.title}</h3>
                    <div className="text-xs text-muted mt-0.5">
                      {q.questions.length} questions {lastAttempt ? `• Last score: ${lastAttempt.scorePercent}%` : ""}
                    </div>
                  </div>
                  <Button size="sm" onClick={() => { setActiveQuiz(q); setQuizResult(null); setAnswers({}); }}>Take Quiz</Button>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* Modals */}
      <Modal open={deckModal} onClose={() => setDeckModal(false)} title="Create Flashcard Deck">
        <form onSubmit={handleCreateDeck} className="space-y-4">
          <div><label className="go-label">Deck Title</label><input className="go-input" required value={deckForm.title} onChange={(e) => setDeckForm({ ...deckForm, title: e.target.value })} placeholder="e.g., Operating Systems Key Terms" /></div>
          <div>
            <label className="go-label">Subject (optional)</label>
            <select className="go-input" value={deckForm.subjectId} onChange={(e) => setDeckForm({ ...deckForm, subjectId: e.target.value })}>
              <option value="">General</option>
              {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setDeckModal(false)}>Cancel</Button><Button type="submit">Create Deck</Button></div>
        </form>
      </Modal>

      <Modal open={cardModal} onClose={() => setCardModal(false)} title="Create Flashcard">
        <form onSubmit={handleCreateCard} className="space-y-4">
          <div><label className="go-label">Question / Front</label><textarea className="go-input min-h-[70px]" required value={cardForm.front} onChange={(e) => setCardForm({ ...cardForm, front: e.target.value })} placeholder="What is the time complexity of binary search?" /></div>
          <div><label className="go-label">Answer / Back</label><textarea className="go-input min-h-[85px]" required value={cardForm.back} onChange={(e) => setCardForm({ ...cardForm, back: e.target.value })} placeholder="O(log n) on a sorted array." /></div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div>
              <label className="go-label">Deck</label>
              <select className="go-input" value={cardForm.deckId} onChange={(e) => setCardForm({ ...cardForm, deckId: e.target.value })}>
                <option value="">General Revision</option>
                {decks.map((d) => <option key={d._id} value={d._id}>{d.title}</option>)}
              </select>
            </div>
            <div>
              <label className="go-label">Subject</label>
              <select className="go-input" value={cardForm.subjectId} onChange={(e) => setCardForm({ ...cardForm, subjectId: e.target.value, topicId: "" })}>
                <option value="">Optional</option>
                {subjects.map((s) => <option key={s._id} value={s._id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="go-label">Topic</label>
              <select className="go-input" value={cardForm.topicId} onChange={(e) => setCardForm({ ...cardForm, topicId: e.target.value })}>
                <option value="">Optional</option>
                {topics.filter((t) => !cardForm.subjectId || t.subjectId === cardForm.subjectId).map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setCardModal(false)}>Cancel</Button><Button type="submit" variant="growth">Save Card</Button></div>
        </form>
      </Modal>
    </AppShell>
  );
}

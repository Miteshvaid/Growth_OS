import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  FileText, Layers, HelpCircle, Plus, Sparkles, Archive, Copy, Trash2, Download, Upload, CheckCircle2, RotateCw,
} from "lucide-react";
import AppShell from "../components/AppShell";
import RichEditor from "../components/RichEditor";
import { queueOfflineNoteEdit } from "../lib/offlineNotes";
import api, { getApiError } from "../lib/api";
import { toast } from "sonner";

export default function LearningStudio() {
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") || "notes"); // notes | revision | quizzes

  // Notes state
  const [notes, setNotes] = useState([]);
  const [activeNote, setActiveNote] = useState(null);
  const [noteForm, setNoteForm] = useState({ title: "", folder: "General", tags: "", content: "" });
  const [showArchived, setShowArchived] = useState(false);
  const [aiSummaryOutput, setAiSummaryOutput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Flashcards & FSRS state
  const [decks, setDecks] = useState([]);
  const [dueCards, setDueCards] = useState([]);
  const [reviewIdx, setReviewIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [newDeckTitle, setNewDeckTitle] = useState("");
  const [cardForm, setCardForm] = useState({ deckId: "", front: "", back: "" });

  // Quizzes state
  const [quizzes, setQuizzes] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [activeQuiz, setActiveQuiz] = useState(null);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);

  const loadNotes = useCallback(async () => {
    try {
      const res = await api.get("/notes", { params: { archived: showArchived } });
      setNotes(Array.isArray(res.data) ? res.data : []);
    } catch {
      // ignore offline read
    }
  }, [showArchived]);

  const loadRevision = useCallback(async () => {
    try {
      const [dRes, cRes] = await Promise.all([
        api.get("/learning/decks"),
        api.get("/learning/cards", { params: { dueOnly: true } }),
      ]);
      const dList = dRes.data?.data || [];
      setDecks(dList);
      setDueCards(cRes.data?.data || []);
      setReviewIdx(0);
      setRevealed(false);
      if (dList[0] && !cardForm.deckId) setCardForm((f) => ({ ...f, deckId: dList[0]._id }));
    } catch {
      // ignore
    }
  }, [cardForm.deckId]);

  const loadQuizzes = useCallback(async () => {
    try {
      const res = await api.get("/learning/quizzes");
      setQuizzes(res.data?.data?.quizzes || []);
      setAttempts(res.data?.data?.attempts || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadNotes();
    loadRevision();
    loadQuizzes();
  }, [loadNotes, loadRevision, loadQuizzes]);

  const switchTab = (t) => { setTab(t); setParams({ tab: t }); };

  const selectNote = (n) => {
    setActiveNote(n);
    setNoteForm({
      title: n.title,
      folder: n.folder || "General",
      tags: (n.tags || []).join(", "),
      content: n.content || "",
    });
    setAiSummaryOutput(n.aiSummary || "");
  };

  const handleSaveNote = async () => {
    if (!noteForm.title.trim()) return toast.error("Enter a note title.");
    const payload = {
      title: noteForm.title.trim(),
      folder: noteForm.folder.trim() || "General",
      tags: noteForm.tags.split(",").map((t) => t.trim()).filter(Boolean),
      content: noteForm.content,
    };

    if (!navigator.onLine) {
      queueOfflineNoteEdit({ ...payload, _id: activeNote?._id, localId: activeNote?._id || `offline_${Date.now()}` });
      toast.info("Offline — saved locally and queued to sync.");
      return;
    }

    try {
      if (activeNote) {
        const res = await api.put(`/notes/${activeNote._id}`, payload);
        setActiveNote(res.data);
        toast.success("Note saved.");
      } else {
        const res = await api.post("/notes", payload);
        setActiveNote(res.data);
        toast.success("Note created.");
      }
      loadNotes();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleExportNote = () => {
    if (!noteForm.title) return;
    const blob = new Blob([`# ${noteForm.title}\n\n${noteForm.content.replace(/<[^>]+>/g, " ").trim()}`], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${noteForm.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.md`;
    a.click();
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) return toast.error("File must be under 512 KB.");
    const text = await file.text();
    try {
      const res = await api.post("/notes/import", { title: file.name.replace(/\.(txt|md)$/i, ""), text });
      toast.success("Note imported cleanly.");
      await loadNotes();
      if (res.data?.data) selectNote(res.data.data);
    } catch (err) {
      toast.error(getApiError(err));
    }
    e.target.value = "";
  };

  const runNoteAI = async (action) => {
    if (!activeNote) return toast.error("Save the note first to run AI tools.");
    setAiLoading(true);
    try {
      if (action === "flashcards") {
        const res = await api.post(`/ai/flashcards/${activeNote._id}`);
        toast.success(`Generated ${res.data?.data?.flashcards?.length || 0} flashcards!`);
        loadRevision();
        switchTab("revision");
      } else if (action === "quiz") {
        const res = await api.post(`/ai/generate-quiz/${activeNote._id}`, { difficulty: "medium" });
        toast.success("Quiz ready!");
        await loadQuizzes();
        setActiveQuiz({
          _id: res.data.quizId,
          title: `${activeNote.title} — Quiz`,
          questions: res.data.questions,
        });
        setQuizAnswers({});
        setQuizResult(null);
        switchTab("quizzes");
      } else {
        const res = await api.post(`/ai/summarize/${activeNote._id}`, { mode: action });
        setAiSummaryOutput(res.data.summary);
        toast.success(res.data.isFallback ? "Generated local offline study summary." : "AI study aid generated.");
      }
    } catch (err) {
      toast.error(getApiError(err));
    } finally {
      setAiLoading(false);
    }
  };

  const handleReviewCard = async (rating) => {
    const card = dueCards[reviewIdx];
    if (!card) return;
    try {
      const res = await api.post(`/learning/cards/${card._id}/review`, { rating });
      const d = res.data?.data;
      toast.success(`Next review in ${d.nextIntervalDays} day(s)${d.xpAwarded ? ` · +${d.xpAwarded} XP` : ""}`);
      setRevealed(false);
      if (reviewIdx + 1 < dueCards.length) setReviewIdx((i) => i + 1);
      else loadRevision();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    try {
      const answers = activeQuiz.questions.map((q) => ({
        questionId: q._id || q.id,
        selectedIndex: quizAnswers[q._id || q.id],
      }));
      const res = await api.post(`/learning/quizzes/${activeQuiz._id}/submit`, {
        answers,
        submissionKey: `${activeQuiz._id}-${Date.now()}`,
      });
      setQuizResult(res.data?.data);
      toast.success(`Scored ${res.data?.data?.attempt?.scorePercent}%!`);
      loadQuizzes();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const currentCard = dueCards[reviewIdx];

  return (
    <AppShell
      title="Learning Studio"
      subtitle="Knowledge Hub, AI note intelligence, FSRS flashcards, and adaptive quizzes"
    >
      <div className="space-y-5">
        {/* Module Tabs */}
        <div className="flex items-center gap-1.5 bg-surface border border-border p-1.5 rounded-2xl w-fit">
          {[
            { id: "notes", label: "Knowledge Hub", icon: FileText },
            { id: "revision", label: `Revision (${dueCards.length})`, icon: Layers },
            { id: "quizzes", label: "Quizzes", icon: HelpCircle },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => switchTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  tab === t.id ? "bg-forest text-leaf dark:bg-leaf dark:text-forest" : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* NOTES TAB */}
        {tab === "notes" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 bp-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  onClick={() => { setActiveNote(null); setNoteForm({ title: "", folder: "General", tags: "", content: "" }); setAiSummaryOutput(""); }}
                  className="bp-btn-primary text-xs py-1.5 px-3 flex-1"
                >
                  <Plus className="w-3.5 h-3.5" /> New Note
                </button>
                <label className="bp-btn-secondary text-xs py-1.5 px-2.5 cursor-pointer" title="Import TXT or Markdown">
                  <Upload className="w-3.5 h-3.5" />
                  <input type="file" accept=".txt,.md" className="hidden" onChange={handleImportFile} />
                </label>
                <button
                  onClick={() => setShowArchived(!showArchived)}
                  className={`p-2 rounded-xl border text-xs ${showArchived ? "border-growth text-growth bg-growth/10" : "border-border text-ink-muted"}`}
                  title="Toggle archived notes"
                >
                  <Archive className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1.5 max-h-[500px] overflow-y-auto">
                {notes.length === 0 ? (
                  <p className="text-xs text-ink-muted py-6 text-center">No {showArchived ? "archived" : ""} notes yet.</p>
                ) : notes.map((n) => (
                  <button
                    key={n._id}
                    onClick={() => selectNote(n)}
                    className={`w-full p-3 rounded-xl border text-left transition-colors ${
                      activeNote?._id === n._id ? "border-growth bg-growth/10" : "border-border bg-surface-alt/40 hover:border-growth/40"
                    }`}
                  >
                    <p className="text-sm font-semibold text-ink truncate">{n.title}</p>
                    <p className="text-[11px] text-ink-muted mt-0.5">{n.folder || "General"}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 bp-card p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input value={noteForm.title} onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })} className="bp-input sm:col-span-2 font-semibold" placeholder="Note title…" />
                <input value={noteForm.folder} onChange={(e) => setNoteForm({ ...noteForm, folder: e.target.value })} className="bp-input text-xs" placeholder="Folder (e.g., JavaScript)" />
              </div>
              <input value={noteForm.tags} onChange={(e) => setNoteForm({ ...noteForm, tags: e.target.value })} className="bp-input text-xs" placeholder="Tags (comma separated)" />

              <RichEditor
                content={noteForm.content}
                draftKey={activeNote?._id || "new_note"}
                onChange={(html) => setNoteForm((prev) => ({ ...prev, content: html }))}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={handleSaveNote} className="bp-btn-primary text-xs py-2 px-4">Save Note</button>
                  <button onClick={handleExportNote} className="bp-btn-secondary text-xs py-2 px-3"><Download className="w-3.5 h-3.5" /> Export</button>
                  {activeNote && (
                    <>
                      <button onClick={async () => { await api.post(`/notes/${activeNote._id}/duplicate`); toast.success("Note duplicated."); loadNotes(); }} className="bp-btn-secondary text-xs py-2 px-2.5" title="Duplicate"><Copy className="w-3.5 h-3.5" /></button>
                      <button onClick={async () => { await api.delete(`/notes/${activeNote._id}`); setActiveNote(null); toast.success("Deleted."); loadNotes(); }} className="bp-btn-secondary text-xs py-2 px-2.5 text-red-500" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button disabled={aiLoading} onClick={() => runNoteAI("summary")} className="bp-btn-secondary text-xs py-1.5 px-2.5"><Sparkles className="w-3.5 h-3.5 text-growth" /> Summarize</button>
                  <button disabled={aiLoading} onClick={() => runNoteAI("concepts")} className="bp-btn-secondary text-xs py-1.5 px-2.5">Concepts</button>
                  <button disabled={aiLoading} onClick={() => runNoteAI("flashcards")} className="bp-btn-secondary text-xs py-1.5 px-2.5">Flashcards</button>
                  <button disabled={aiLoading} onClick={() => runNoteAI("quiz")} className="bp-btn-accent text-xs py-1.5 px-3">Quiz</button>
                </div>
              </div>

              {aiSummaryOutput && (
                <div className="rounded-xl bg-surface-alt border border-growth/30 p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-growth">AI-Generated Study Output (Distinct from your note)</p>
                  <pre className="text-xs text-ink whitespace-pre-wrap font-body leading-relaxed">{aiSummaryOutput}</pre>
                </div>
              )}
            </div>
          </div>
        )}

        {/* REVISION / FSRS TAB */}
        {tab === "revision" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bp-card p-6 flex flex-col items-center justify-center min-h-[340px]">
              {currentCard ? (
                <div className="w-full max-w-xl space-y-5">
                  <div className="flex justify-between text-xs text-ink-muted">
                    <span>Card {reviewIdx + 1} of {dueCards.length} due</span>
                    <span className="capitalize">FSRS state: {currentCard.fsrs?.state || "new"}</span>
                  </div>
                  <div className="rounded-2xl border border-border bg-surface-alt p-7 min-h-[160px] flex flex-col justify-center text-center">
                    <p className="text-base font-medium text-ink leading-relaxed">{currentCard.front}</p>
                    {revealed && (
                      <div className="mt-5 pt-5 border-t border-border text-sm text-ink-muted leading-relaxed">
                        {currentCard.back}
                      </div>
                    )}
                  </div>
                  {!revealed ? (
                    <button onClick={() => setRevealed(true)} className="bp-btn-primary w-full">
                      <RotateCw className="w-4 h-4" /> Reveal Answer
                    </button>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { r: 1, label: "Again", cls: "bg-red-500/15 text-red-600 dark:text-red-300" },
                        { r: 2, label: "Hard", cls: "bg-gold/30 text-ink" },
                        { r: 3, label: "Good", cls: "bg-growth/20 text-growth" },
                        { r: 4, label: "Easy", cls: "bg-forest text-leaf" },
                      ].map((btn) => (
                        <button key={btn.r} onClick={() => handleReviewCard(btn.r)} className={`py-2.5 rounded-xl text-xs font-bold transition hover:opacity-90 ${btn.cls}`}>
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2">
                  <CheckCircle2 className="w-10 h-10 text-growth mx-auto" />
                  <h2 className="font-display text-lg font-bold">All caught up!</h2>
                  <p className="text-xs text-ink-muted">No flashcards are due right now. Add a card or generate a deck from your notes.</p>
                </div>
              )}
            </div>

            <div className="space-y-5">
              <div className="bp-card p-5 space-y-3">
                <h2 className="font-display text-base font-bold">Flashcard Decks</h2>
                <div className="flex gap-2">
                  <input value={newDeckTitle} onChange={(e) => setNewDeckTitle(e.target.value)} className="bp-input text-xs py-1.5" placeholder="New deck title" />
                  <button
                    onClick={async () => {
                      if (!newDeckTitle.trim()) return;
                      await api.post("/learning/decks", { title: newDeckTitle.trim() });
                      setNewDeckTitle("");
                      loadRevision();
                    }}
                    className="bp-btn-secondary text-xs py-1.5 px-3"
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-1.5">
                  {decks.map((d) => (
                    <div key={d._id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-surface-alt">
                      <span className="font-medium text-ink truncate">{d.title}</span>
                      <span className="text-ink-muted shrink-0">{d.dueCount} due / {d.totalCards}</span>
                    </div>
                  ))}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!cardForm.deckId) return toast.error("Create or select a deck first.");
                  await api.post("/learning/cards", cardForm);
                  setCardForm((f) => ({ ...f, front: "", back: "" }));
                  toast.success("Flashcard added.");
                  loadRevision();
                }}
                className="bp-card p-5 space-y-2.5"
              >
                <h3 className="font-display text-sm font-bold">Add Flashcard</h3>
                <select value={cardForm.deckId} onChange={(e) => setCardForm({ ...cardForm, deckId: e.target.value })} className="bp-input text-xs py-1.5">
                  <option value="">Select deck…</option>
                  {decks.map((d) => <option key={d._id} value={d._id}>{d.title}</option>)}
                </select>
                <input required value={cardForm.front} onChange={(e) => setCardForm({ ...cardForm, front: e.target.value })} className="bp-input text-xs" placeholder="Front / prompt" />
                <textarea required rows={2} value={cardForm.back} onChange={(e) => setCardForm({ ...cardForm, back: e.target.value })} className="bp-input text-xs" placeholder="Back / answer" />
                <button type="submit" className="bp-btn-primary w-full text-xs">Save Flashcard</button>
              </form>
            </div>
          </div>
        )}

        {/* QUIZZES TAB */}
        {tab === "quizzes" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-4">
              <div className="bp-card p-4 space-y-2">
                <h2 className="font-display text-base font-bold">Saved Quizzes</h2>
                {quizzes.length === 0 ? (
                  <p className="text-xs text-ink-muted">Generate a quiz from any note inside the Knowledge Hub.</p>
                ) : quizzes.map((q) => (
                  <button
                    key={q._id}
                    onClick={() => { setActiveQuiz(q); setQuizAnswers({}); setQuizResult(null); }}
                    className="w-full p-3 rounded-xl border border-border bg-surface-alt/50 text-left hover:border-growth/50"
                  >
                    <p className="text-sm font-semibold text-ink">{q.title}</p>
                    <p className="text-[11px] text-ink-muted">{q.questions?.length || 0} questions · {q.difficulty}</p>
                  </button>
                ))}
              </div>
              <div className="bp-card p-4 space-y-2">
                <h3 className="font-display text-sm font-bold">Recent Attempts</h3>
                {attempts.slice(0, 6).map((a) => (
                  <div key={a._id} className="flex justify-between text-xs p-2 rounded-lg bg-surface-alt">
                    <span>{a.scorePercent}% ({a.correctCount}/{a.totalQuestions})</span>
                    <span className={a.passed ? "text-growth font-semibold" : "text-ink-muted"}>{a.passed ? "Passed" : "Review"}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bp-card p-6 space-y-5">
              {!activeQuiz ? (
                <p className="text-sm text-ink-muted text-center py-16">Select a quiz on the left or generate one from a note.</p>
              ) : (
                <>
                  <h2 className="font-display text-xl font-bold">{activeQuiz.title}</h2>
                  <div className="space-y-4">
                    {(activeQuiz.questions || []).map((q, idx) => {
                      const qId = q._id || q.id;
                      const graded = quizResult?.attempt?.answers?.find((a) => String(a.questionId) === String(qId));
                      return (
                        <div key={qId} className="p-4 rounded-xl bg-surface-alt border border-border space-y-2.5">
                          <p className="text-sm font-semibold text-ink">{idx + 1}. {q.prompt || q.question}</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {(q.options || []).map((opt, oIdx) => {
                              const picked = quizAnswers[qId] === oIdx;
                              return (
                                <button
                                  key={oIdx}
                                  disabled={Boolean(quizResult)}
                                  onClick={() => setQuizAnswers({ ...quizAnswers, [qId]: oIdx })}
                                  className={`p-2.5 rounded-lg border text-left text-xs transition-colors ${
                                    picked ? "border-growth bg-growth/15 font-semibold text-ink" : "border-border bg-surface text-ink-muted"
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {graded && (
                            <p className={`text-xs pt-1 ${graded.isCorrect ? "text-growth" : "text-red-500"}`}>
                              {graded.isCorrect ? "Correct — " : "Needs review — "}{graded.feedback || q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {quizResult ? (
                    <div className="p-4 rounded-xl bg-forest text-ivory flex items-center justify-between">
                      <div>
                        <p className="font-display text-lg font-bold">Score: {quizResult.attempt.scorePercent}%</p>
                        <p className="text-xs text-leaf">XP awarded: +{quizResult.xpAwarded || 0}</p>
                      </div>
                      <button onClick={() => { setQuizAnswers({}); setQuizResult(null); }} className="px-4 py-2 rounded-xl bg-leaf text-forest text-xs font-semibold">Retake</button>
                    </div>
                  ) : (
                    <button onClick={handleSubmitQuiz} className="bp-btn-primary">Submit Assessment</button>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

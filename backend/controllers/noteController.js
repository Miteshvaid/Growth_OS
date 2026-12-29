const Note = require("../models/Note");
const { logActivity } = require("../services/logActivity");
const { sanitizeRichHtml, stripHtmlToText, sanitizePlainText, isSafeHttpUrl } = require("../utils/sanitize");
const { verifyOwnedRefs } = require("../utils/ownership");
const { asyncHandler, AppError, isValidObjectId } = require("../utils/apiResponse");

exports.getNotes = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const filter = { userId };

  if (req.query.trash === "true") {
    filter.isDeleted = true;
  } else {
    filter.isDeleted = { $ne: true };
    if (req.query.archived === "true") filter.isArchived = true;
    else if (req.query.archived !== "all") filter.isArchived = { $ne: true };
  }

  if (req.query.subjectId === "unsorted") filter.subjectId = null;
  else if (req.query.subjectId && isValidObjectId(req.query.subjectId)) filter.subjectId = req.query.subjectId;
  if (req.query.topicId && isValidObjectId(req.query.topicId)) filter.topicId = req.query.topicId;
  if (req.query.bookmarked === "true") filter.isBookmarked = true;
  if (req.query.tag) filter.tags = req.query.tag;

  const limit = Math.min(300, Math.max(1, parseInt(req.query.limit, 10) || 150));
  let notes = await Note.find(filter)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status")
    .sort({ isPinned: -1, updatedAt: -1 })
    .limit(limit)
    .lean();

  if (req.query.search) {
    const q = String(req.query.search).toLowerCase();
    notes = notes.filter((n) =>
      (n.title || "").toLowerCase().includes(q) ||
      (n.plainText || stripHtmlToText(n.content)).toLowerCase().includes(q) ||
      (n.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  }

  return res.json(notes);
});

exports.getNoteById = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid note id", "INVALID_ID");
  const note = await Note.findOne({ _id: req.params.id, userId: req.user._id })
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status");
  if (!note) throw new AppError(404, "Note not found", "NOT_FOUND");
  return res.json(note);
});

exports.createNote = asyncHandler(async (req, res) => {
  const title = sanitizePlainText(req.body?.title || "Untitled Note", 200);
  const content = sanitizeRichHtml(req.body?.content || "");
  const plainText = stripHtmlToText(content);
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags.map((t) => sanitizePlainText(t, 40)).filter(Boolean).slice(0, 15)
    : [];

  const refs = await verifyOwnedRefs(req.user._id, {
    subjectId: req.body?.subjectId || null,
    topicId: req.body?.topicId || null,
  });

  const note = await Note.create({
    userId: req.user._id,
    subjectId: refs.subjectId,
    topicId: refs.topicId,
    title,
    content,
    plainText,
    folder: sanitizePlainText(req.body?.folder || "General", 80),
    tags,
    icon: sanitizePlainText(req.body?.icon || "file-text", 40),
  });

  await logActivity({
    user: req.user,
    type: "note_created",
    entityType: "Note",
    entityId: note._id,
    subjectId: note.subjectId,
    topicId: note.topicId,
    summary: `Created note "${note.title}"`,
    uniqueKey: `note_created:${note._id}`,
  });

  const populated = await Note.findById(note._id)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status");
  return res.status(201).json(populated);
});

exports.updateNote = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid note id", "INVALID_ID");
  const note = await Note.findOne({ _id: req.params.id, userId: req.user._id });
  if (!note) throw new AppError(404, "Note not found", "NOT_FOUND");

  const b = req.body || {};

  // Optimistic concurrency guard to prevent autosave conflicts across tabs
  if (typeof b.expectedVersion === "number" && b.expectedVersion !== note.version) {
    return res.status(409).json({
      success: false,
      code: "VERSION_CONFLICT",
      message: "This note was modified in another tab or session. Reload to get the latest version.",
      serverVersion: note.version,
      serverNote: note,
    });
  }

  if (b.title !== undefined) note.title = sanitizePlainText(b.title || "Untitled Note", 200);
  if (b.content !== undefined) {
    note.content = sanitizeRichHtml(b.content);
    note.plainText = stripHtmlToText(note.content);
  }
  if (b.tags !== undefined && Array.isArray(b.tags)) {
    note.tags = b.tags.map((t) => sanitizePlainText(t, 40)).filter(Boolean).slice(0, 15);
  }
  if (b.folder !== undefined) note.folder = sanitizePlainText(b.folder || "General", 80);
  if (b.icon !== undefined) note.icon = sanitizePlainText(b.icon, 40);
  if (b.subjectId !== undefined) {
    const refs = await verifyOwnedRefs(req.user._id, { subjectId: b.subjectId || null });
    note.subjectId = refs.subjectId;
  }
  if (b.topicId !== undefined) {
    const refs = await verifyOwnedRefs(req.user._id, { topicId: b.topicId || null });
    note.topicId = refs.topicId;
  }
  if (typeof b.isPinned === "boolean") note.isPinned = b.isPinned;
  if (typeof b.isBookmarked === "boolean") note.isBookmarked = b.isBookmarked;
  if (typeof b.isArchived === "boolean") note.isArchived = b.isArchived;
  if (Array.isArray(b.attachments)) {
    note.attachments = b.attachments
      .filter((a) => a?.name && isSafeHttpUrl(a?.url))
      .map((a) => ({
        name: sanitizePlainText(a.name, 160),
        url: String(a.url).trim(),
        type: ["pdf", "image", "link"].includes(a.type) ? a.type : "link",
        sizeBytes: Math.max(0, Number(a.sizeBytes) || 0),
      }))
      .slice(0, 20);
  }

  note.editCount = (note.editCount || 0) + 1;
  note.version = (note.version || 1) + 1;
  await note.save();

  const populated = await Note.findById(note._id)
    .populate("subjectId", "name color icon")
    .populate("topicId", "title status");
  return res.json(populated);
});

exports.duplicateNote = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid note id", "INVALID_ID");
  const src = await Note.findOne({ _id: req.params.id, userId: req.user._id });
  if (!src) throw new AppError(404, "Note not found", "NOT_FOUND");
  const copy = await Note.create({
    userId: req.user._id,
    subjectId: src.subjectId,
    topicId: src.topicId,
    title: `${src.title} (Copy)`,
    content: src.content,
    plainText: src.plainText,
    folder: src.folder,
    tags: src.tags,
    icon: src.icon,
  });
  return res.status(201).json(copy);
});

exports.deleteNote = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid note id", "INVALID_ID");
  const permanent = req.query.permanent === "true";
  if (permanent) {
    const deleted = await Note.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!deleted) throw new AppError(404, "Note not found", "NOT_FOUND");
    return res.json({ success: true, message: "Note permanently deleted" });
  }
  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isDeleted: true, deletedAt: new Date(), isPinned: false } },
    { new: true }
  );
  if (!note) throw new AppError(404, "Note not found", "NOT_FOUND");
  return res.json({ success: true, message: "Note moved to Trash", data: note });
});

exports.restoreNote = asyncHandler(async (req, res) => {
  if (!isValidObjectId(req.params.id)) throw new AppError(400, "Invalid note id", "INVALID_ID");
  const note = await Note.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: { isDeleted: false, deletedAt: null } },
    { new: true }
  );
  if (!note) throw new AppError(404, "Note not found", "NOT_FOUND");
  return res.json({ success: true, message: "Note restored", data: note });
});

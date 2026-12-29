const Garden = require("../models/Garden");
const XPLedger = require("../models/XPLedger");
const UserAchievement = require("../models/UserAchievement");
const Skill = require("../models/Skill");
const { ensureGarden } = require("../services/rewardEngine");
const { GARDEN_SPECIES, ACHIEVEMENTS, calculateLevelFromXP } = require("../config/constants");
const { sanitizePlainText } = require("../utils/sanitize");
const { sendSuccess, AppError, asyncHandler } = require("../utils/apiResponse");

exports.getGarden = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const [garden, xpHistory, unlockedAchievements, skills] = await Promise.all([
    ensureGarden(userId),
    XPLedger.find({ userId }).sort({ createdAt: -1 }).limit(40),
    UserAchievement.find({ userId }).sort({ unlockedAt: -1 }),
    Skill.find({ userId }).select("title stage status masteryEstimate confidence evidenceCount weakTopics"),
  ]);

  const levelInfo = calculateLevelFromXP(req.user.xp || 0);
  const unlockedSet = new Set(unlockedAchievements.map((a) => a.code));

  const skillMap = new Map(skills.map((s) => [String(s._id), s]));
  const items = garden.items.map((item) => {
    const obj = item.toObject();
    if (obj.skillId && skillMap.has(String(obj.skillId))) {
      obj.skill = skillMap.get(String(obj.skillId));
    }
    return obj;
  });

  const speciesCatalog = GARDEN_SPECIES.map((sp) => ({
    ...sp,
    unlocked: levelInfo.level >= sp.unlockLevel,
  }));

  const achievementsCatalog = ACHIEVEMENTS.map((a) => ({
    ...a,
    unlocked: unlockedSet.has(a.code),
    unlockedAt: unlockedAchievements.find((u) => u.code === a.code)?.unlockedAt || null,
  }));

  return sendSuccess(res, {
    garden: { ...garden.toObject(), items },
    levelInfo,
    xpTotal: req.user.xp || 0,
    xpHistory,
    speciesCatalog,
    achievements: achievementsCatalog,
    unlockedCount: unlockedAchievements.length,
    totalAchievements: ACHIEVEMENTS.length,
  });
});

exports.updateGardenSettings = asyncHandler(async (req, res) => {
  const garden = await ensureGarden(req.user._id);
  const { name, theme, timeOfDay } = req.body;
  if (name !== undefined) garden.name = sanitizePlainText(name, 100) || "My Growth Garden";
  if (["spring", "summer", "autumn", "winter"].includes(theme)) garden.theme = theme;
  if (["auto", "day", "dusk", "night"].includes(timeOfDay)) garden.timeOfDay = timeOfDay;
  await garden.save();
  return sendSuccess(res, garden);
});

exports.placeGardenItem = asyncHandler(async (req, res) => {
  const { species, label, x, y, scale = 1, skillId = null } = req.body;
  const spec = GARDEN_SPECIES.find((s) => s.id === species);
  if (!spec) throw new AppError(400, "Unknown garden item species", "INVALID_SPECIES");

  const levelInfo = calculateLevelFromXP(req.user.xp || 0);
  if (levelInfo.level < spec.unlockLevel) {
    throw new AppError(403, `Reach Growth Level ${spec.unlockLevel} to unlock ${spec.name}.`, "LOCKED_SPECIES");
  }

  const garden = await ensureGarden(req.user._id);
  if (garden.items.length >= 80) {
    throw new AppError(400, "Garden capacity reached (80 items). Rearrange or remove an item first.", "CAPACITY_LIMIT");
  }

  const safeX = Math.max(50, Math.min(1150, Number(x) || 600));
  const safeY = Math.max(80, Math.min(660, Number(y) || 360));

  garden.items.push({
    species: spec.id,
    label: sanitizePlainText(label || spec.name, 100),
    category: spec.category,
    skillId: skillId || null,
    growthStage: spec.category === "decoration" || spec.category === "pathway" ? 1 : 2,
    x: safeX,
    y: safeY,
    scale: Math.max(0.6, Math.min(1.6, Number(scale) || 1)),
  });
  garden.lastTendedAt = new Date();
  await garden.save();

  return sendSuccess(res, garden, 201);
});

exports.moveGardenItem = asyncHandler(async (req, res) => {
  const garden = await ensureGarden(req.user._id);
  const item = garden.items.id(req.params.itemId);
  if (!item) throw new AppError(404, "Garden item not found", "NOT_FOUND");
  if (typeof req.body.x === "number") item.x = Math.max(50, Math.min(1150, req.body.x));
  if (typeof req.body.y === "number") item.y = Math.max(80, Math.min(660, req.body.y));
  if (typeof req.body.scale === "number") item.scale = Math.max(0.6, Math.min(1.6, req.body.scale));
  if (req.body.label !== undefined) item.label = sanitizePlainText(req.body.label, 100);
  await garden.save();
  return sendSuccess(res, garden);
});

exports.removeGardenItem = asyncHandler(async (req, res) => {
  const garden = await ensureGarden(req.user._id);
  const item = garden.items.id(req.params.itemId);
  if (!item) throw new AppError(404, "Garden item not found", "NOT_FOUND");
  item.deleteOne();
  await garden.save();
  return sendSuccess(res, garden);
});

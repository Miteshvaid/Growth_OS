const mongoose = require("mongoose");

const gardenItemSchema = new mongoose.Schema(
  {
    species: { type: String, required: true, trim: true },
    label: { type: String, default: "", maxlength: 100 },
    category: {
      type: String,
      enum: ["plant", "flower", "tree", "decoration", "pathway", "monument"],
      default: "plant",
    },
    skillId: { type: mongoose.Schema.Types.ObjectId, ref: "Skill", default: null },
    goalId: { type: mongoose.Schema.Types.ObjectId, ref: "Goal", default: null },
    milestoneId: { type: mongoose.Schema.Types.ObjectId, ref: "Milestone", default: null },
    growthStage: { type: Number, min: 1, max: 5, default: 1 },
    x: { type: Number, required: true, min: 0, max: 1200 },
    y: { type: Number, required: true, min: 0, max: 720 },
    scale: { type: Number, default: 1, min: 0.5, max: 2 },
    rotation: { type: Number, default: 0 },
    variant: { type: Number, default: 0 },
    plantedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const gardenSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    name: { type: String, default: "My Growth Garden", maxlength: 100 },
    theme: { type: String, enum: ["spring", "summer", "autumn", "winter"], default: "spring" },
    timeOfDay: { type: String, enum: ["auto", "day", "dusk", "night"], default: "auto" },
    unlockedAreas: { type: Number, default: 1, min: 1, max: 4 },
    items: [gardenItemSchema],
    lastTendedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Garden", gardenSchema);

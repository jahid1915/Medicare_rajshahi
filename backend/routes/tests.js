const express = require("express");
const router = express.Router();
const Test = require("../models/Test");

/**
 * GET /api/tests
 * Query diagnostic tests directly from MongoDB Atlas
 */
router.get("/", async (req, res) => {
  try {
    res.set("Cache-Control", "public, max-age=60, stale-while-revalidate=180");
    const { search, category, center, maxFee, limit = 50, page = 1 } = req.query;
    const filter = { is_active: true };

    if (search) {
      filter.$or = [
        { name: new RegExp(search.trim(), "i") },
        { synonyms: new RegExp(search.trim(), "i") },
        { center_name: new RegExp(search.trim(), "i") }
      ];
    }

    if (category && category !== "all") {
      filter.category = new RegExp(category.trim(), "i");
    }

    if (center) {
      filter.center_name = new RegExp(center.trim(), "i");
    }

    if (maxFee) {
      filter.fee = { $lte: Number(maxFee) };
    }

    const total = await Test.countDocuments(filter);
    const tests = await Test.find(filter)
      .sort({ fee: 1, name: 1 })
      .skip((Number(page) - 1) * Number(limit))
      .limit(Number(limit))
      .lean();

    res.json({
      success: true,
      count: tests.length,
      total,
      data: tests
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/tests/categories
 * List distinct test categories
 */
router.get("/categories", async (req, res) => {
  try {
    const categories = await Test.distinct("category", { is_active: true });
    res.json({ success: true, count: categories.length, data: categories });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/tests/:id
 */
router.get("/:id", async (req, res) => {
  try {
    const test = await Test.findById(req.params.id).lean();
    if (!test) {
      return res.status(404).json({ success: false, message: "Test not found" });
    }
    res.json({ success: true, data: test });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;


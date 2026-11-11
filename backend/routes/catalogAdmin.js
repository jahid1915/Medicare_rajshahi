const router = require("express").Router(),
  multer = require("multer");
const { authorize } = require("../middleware/auth"),
  { reauthenticate } = require("../middleware/adminSecurity");
const { authLimiter } = require("../middleware/rateLimiter");
const c = require("../controllers/catalogController");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 3, fieldSize: 4000 },
});
router.get("/sources", c.sources);
router.get("/jobs", c.jobs);
router.get("/ingestion/jobs", authorize("super_admin"), c.ingestionJobs);
router.get("/ingestion/report", authorize("super_admin"), c.ingestionReport);
router.post(
  "/sources",
  authorize("super_admin"),
  authLimiter,
  reauthenticate,
  c.source,
);
router.patch(
  "/sources/:key",
  authorize("super_admin"),
  authLimiter,
  reauthenticate,
  c.revokeSource,
);
router.post(
  "/preview",
  authorize("super_admin"),
  upload.single("file"),
  c.preview,
);
router.post(
  "/feed",
  authorize("super_admin"),
  authLimiter,
  reauthenticate,
  c.feed,
);
router.post("/jobs/:jobId/run", authorize("super_admin"), c.run);
module.exports = router;

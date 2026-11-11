const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    licenseReference: { type: String, required: true },
    authorized: { type: Boolean, default: false },
    imageRights: { type: Boolean, default: false },
    descriptionRights: { type: Boolean, default: false },
    syncAllowed: { type: Boolean, default: false },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true },
);
module.exports = mongoose.model("CatalogSource", schema);

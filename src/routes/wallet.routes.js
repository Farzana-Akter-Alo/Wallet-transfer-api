
const express = require("express");
const router = express.Router();

const { createTransfer } = require("../controllers/wallet.controller");
const authenticate = require("../middlewares/auth.middleware");

// Protected wallet transfer route
router.post("/transfer", authenticate, createTransfer);

module.exports = router;

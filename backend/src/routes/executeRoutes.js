const express = require("express");

const router = express.Router();

const executeController = require("../controllers/executeController");

router.post("/", executeController.execute);

module.exports = router;
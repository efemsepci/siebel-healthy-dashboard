const express = require("express");
const controller = require("../controller/configController");

const router = express.Router();
router.get("/config", controller.getConfig);
router.put("/config", controller.saveConfig);
router.put("/login-config", controller.saveLoginConfig);

module.exports = router;

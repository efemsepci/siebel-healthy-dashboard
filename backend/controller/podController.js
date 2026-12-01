const podService = require("../service/podService");

exports.getPods = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");

    const namespace = req.query.namespace || "default";

    const pods = await podService.getPods(token, namespace);

    res.json(pods);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

exports.getNamespaceMetrics = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");

    const namespace = req.query.namespace || "default";

    const metrics = await podService.getNamespaceMetrics(token, namespace);

    res.json(metrics);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
};

exports.getPodLogs = async (req, res) => {
  try {
    const token = req.headers.authorization?.replace("Bearer ", "");
    const { namespace, podName } = req.query;
    res.json({ logs: await podService.getPodLogs(token, namespace, podName) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getNodeHealth = async (req, res) => {
  try { res.json(await podService.getNodeHealth(req.headers.authorization?.replace("Bearer ", ""), req.query.namespace)); }
  catch (err) { res.status(500).json({ error: err.message }); }
};

exports.getOpenShiftEvents = async (req, res) => {
  try { res.json(await podService.getOpenShiftEvents(req.headers.authorization?.replace("Bearer ", ""), req.query.namespace)); }
  catch (err) { res.status(500).json({ error: err.message }); }
};

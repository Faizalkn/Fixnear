const timed = async (req, label, operation) => {
  const start = performance.now();
  try {
    return await operation();
  } finally {
    if (req.timings) req.timings[label] = Math.round(performance.now() - start);
  }
};

const requestTiming = (req, res, next) => {
  const start = performance.now();
  req.timings = {};
  res.once("finish", () => {
    console.info("Request timing", JSON.stringify({
      route: req.route.path,
      status: res.statusCode,
      uptimeSeconds: Math.round(process.uptime()),
      bytes: Number(req.headers["content-length"] || 0),
      totalMs: Math.round(performance.now() - start),
      stagesMs: req.timings,
    }));
  });
  next();
};

const measureUpload = (upload) => (req, res, next) => {
  const start = performance.now();
  upload(req, res, (error) => {
    req.timings.upload = Math.round(performance.now() - start);
    next(error);
  });
};

const withTimeout = async (promise, ms) => {
  let timer;
  try {
    return await Promise.race([promise, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new DOMException("Timed out", "TimeoutError")), ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
};

module.exports = { timed, requestTiming, measureUpload, withTimeout };

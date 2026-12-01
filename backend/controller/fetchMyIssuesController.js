const Issue = require("../models/issueReport");
const User = require("../models/userModel");
const getMyIssues = async (req, res) => {
  try {
    const userId = req.user.userId;

    const [issues, user] = await Promise.all([
      Issue.find({ userId: userId }),
      User.findById(userId).select("name"),
    ]);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      issues: issues,
      name: user.name,
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Error fetching issues"
    });
  }
};

module.exports = { fetchMyIssues: getMyIssues };
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

let io = null;

const initializeSocket = (httpServer, corsOrigin) => {
  io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");

    if (!token) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      socket.user = {
        userId: decoded.userId,
        role: decoded.role,
      };
      return next();
    } catch (_error) {
      return next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {
    const { userId, role } = socket.user;
    socket.join(`role:${role}`);
    socket.join(`user:${userId}`);

    if (role === "GOVERNMENT_EMPLOYEE") {
      socket.join(`employee:${userId}`);
    }

    socket.on("disconnect", () => {});
  });

  return io;
};

const emitIssueEvent = (event, issue, extra = {}) => {
  if (!io || !issue) return;

  const issueId = issue._id?.toString();
  const userId = issue.userId?._id?.toString() || issue.userId?.toString();
  const employeeId =
    issue.assignedTo?._id?.toString() || issue.assignedTo?.toString();

  const payload = {
    issueId,
    status: issue.status,
    title: issue.title,
    ...extra,
  };

  io.to("role:ADMIN").to("role:SUPER_ADMIN").emit(event, payload);

  if (userId) {
    io.to(`user:${userId}`).emit(event, payload);
  }

  if (employeeId) {
    io.to(`employee:${employeeId}`).emit(event, payload);
  }
};

const getIo = () => io;

module.exports = {
  initializeSocket,
  emitIssueEvent,
  getIo,
};

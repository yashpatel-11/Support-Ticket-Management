module.exports = (...roles) => {
  const allowed = roles.map(r => r.toLowerCase());
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(403).json({ message: "Forbidden" });
    }

    const userRole = req.user.role.toLowerCase();

    if (!allowed.includes(userRole)) {
      return res.status(403).json({ message: "Forbidden" });
    }

    next();
  };
};
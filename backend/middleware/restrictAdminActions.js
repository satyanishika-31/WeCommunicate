const restrictAdminActions = (req, res, next) => {
  if (req.user?.role === "ADMIN") {
    return res.status(403).json({
      success: false,
      message: "Administrators can only create communities and assign Community Heads."
    });
  }

  next();
};

module.exports = restrictAdminActions;

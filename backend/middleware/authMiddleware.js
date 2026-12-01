// Role-Based Access Control (RBAC) Middleware

export function authMiddleware(req, res, next) {
  // Extract role from client header or default to 'professor'
  const roleHeader = req.headers['x-user-role'];
  const userIdHeader = req.headers['x-user-id'];

  let role = 'professor';
  if (roleHeader && (roleHeader.toLowerCase() === 'student' || roleHeader.toLowerCase() === 'professor')) {
    role = roleHeader.toLowerCase();
  }

  req.user = {
    id: userIdHeader || (role === 'student' ? 'stu_current' : 'prof_admin'),
    role,
  };

  next();
}

// Strict Professor Authorization Gate
export function requireProfessor(req, res, next) {
  if (req.user && req.user.role === 'professor') {
    return next();
  }
  return res.status(403).json({
    success: false,
    error: 'Access Denied: Only professors have permission to perform this action.',
  });
}

// Strict Student Authorization Gate
export function requireStudent(req, res, next) {
  if (req.user && req.user.role === 'student') {
    return next();
  }
  return res.status(403).json({
    success: false,
    error: 'Access Denied: Student permissions required.',
  });
}

// Generic Role Validator
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (req.user && allowedRoles.includes(req.user.role)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      error: `Access Denied: Requires one of [${allowedRoles.join(', ')}] role.`,
    });
  };
}

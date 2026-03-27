const jwt = require('jsonwebtoken')

function authenticate(req, res, next) {
  const authHeader = req.headers['authorization']
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' })
  }

  const token = authHeader.slice(7)
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret')
    req.userId = decoded.userId
    next()
  } catch (e) {
    return res.status(401).json({ message: 'Invalid or expired token' })
  }
}

module.exports = { authenticate }

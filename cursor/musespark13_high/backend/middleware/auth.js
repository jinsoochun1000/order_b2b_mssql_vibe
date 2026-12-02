// JWT 인증 미들웨어: Authorization: Bearer <token>
const jwt = require('jsonwebtoken');

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: '로그인이 필요합니다.' });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = payload; // { custCd, userId }
    next();
  } catch (e) {
    return res.status(401).json({ message: '토큰이 유효하지 않습니다.' });
  }
}

module.exports = auth;

import jwt from 'jsonwebtoken';

// Authorization: Bearer <token> 헤더를 검증하고 req.user 에 토큰 내용을 담는다
export function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: '로그인이 필요합니다.' });

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: '인증이 만료되었거나 올바르지 않습니다.' });
  }
}

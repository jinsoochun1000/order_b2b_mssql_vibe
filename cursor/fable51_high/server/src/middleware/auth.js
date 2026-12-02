// JWT 인증 미들웨어
// - 요청 헤더 Authorization: Bearer <token> 을 검증한다.
// - 검증 성공 시 req.user = { userId, custCd, userNm } 를 채운다.
const jwt = require('jsonwebtoken');

function authRequired(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: '로그인이 필요합니다.' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ message: '토큰이 유효하지 않거나 만료되었습니다.' });
  }
}

module.exports = { authRequired };

const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: '인증 토큰이 제공되지 않았습니다. 로그인이 필요합니다.'
    });
  }

  const secret = process.env.JWT_SECRET;

  jwt.verify(token, secret, (err, decoded) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: '유효하지 않거나 만료된 토큰입니다.'
      });
    }

    req.user = decoded; // { userId, custCd, custNm, userNm, iat, exp }
    next();
  });
}

module.exports = authenticateToken;

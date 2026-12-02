const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // "Bearer TOKEN"

    if (!token) {
        return res.status(401).json({
            success: false,
            message: '로그인이 필요한 서비스입니다 (인증 토큰 누락).'
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({
                success: false,
                message: '유효하지 않거나 만료된 토큰입니다. 다시 로그인해주세요.'
            });
        }
        req.user = user;
        next();
    });
}

module.exports = authenticateToken;

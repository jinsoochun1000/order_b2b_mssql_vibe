const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../db');
const jwt = require('jsonwebtoken');

router.post('/login', async (req, res) => {
    const { custId, password } = req.body;
    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input('custId', sql.VarChar, custId)
            .input('password', sql.VarChar, password)
            .query(`
                SELECT A.CUST_ID, B.CUST_NM 
                FROM TB_CUST_AUTH A 
                JOIN TB_CUST B ON A.CUST_ID = B.CUST_ID 
                WHERE A.CUST_ID = @custId AND A.PASSWORD = @password
            `);
            
        if (result.recordset.length > 0) {
            const user = result.recordset[0];
            const token = jwt.sign(
                { custId: user.CUST_ID, custNm: user.CUST_NM }, 
                process.env.JWT_SECRET, 
                { expiresIn: '1h' }
            );
            res.json({ token, user: { custId: user.CUST_ID, custNm: user.CUST_NM } });
        } else {
            res.status(401).json({ message: 'Invalid credentials' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const { sql, poolPromise } = require('../db');
const jwt = require('jsonwebtoken');

// Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (token == null) return res.sendStatus(401);

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

router.use(authenticateToken);

// Create Order (상품선택, 수량입력, 등록)
router.post('/', async (req, res) => {
    const { items } = req.body; // items: [{ itemCd, qty }]
    try {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const request = new sql.Request(transaction);
            const ordNo = 'ORD' + Date.now(); 
            
            request.input('ordNo', sql.VarChar, ordNo);
            request.input('custId', sql.VarChar, req.user.custId);
            request.input('ordDt', sql.DateTime, new Date());

            await request.query('INSERT INTO TB_ORD (ORD_NO, CUST_ID, ORD_DT) VALUES (@ordNo, @custId, @ordDt)');

            for (let i = 0; i < items.length; i++) {
                const itemReq = new sql.Request(transaction);
                itemReq.input('ordNo', sql.VarChar, ordNo);
                itemReq.input('itemCd', sql.VarChar, items[i].itemCd);
                itemReq.input('qty', sql.Int, items[i].qty);
                await itemReq.query('INSERT INTO TB_ORD_DTL (ORD_NO, ITEM_CD, QTY) VALUES (@ordNo, @itemCd, @qty)');
            }

            await transaction.commit();
            res.status(201).json({ ordNo, message: 'Order created successfully' });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Read Order List (주문목록)
router.get('/', async (req, res) => {
    try {
        const pool = await poolPromise;
        const request = pool.request();
        request.input('custId', sql.VarChar, req.user.custId);
        
        const query = `
            SELECT O.ORD_NO, O.ORD_DT, D.ITEM_CD, I.ITEM_NM, D.QTY 
            FROM TB_ORD O 
            JOIN TB_ORD_DTL D ON O.ORD_NO = D.ORD_NO
            JOIN TB_ITEM I ON D.ITEM_CD = I.ITEM_CD
            WHERE O.CUST_ID = @custId
            ORDER BY O.ORD_DT DESC
        `;
        const result = await request.query(query);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Update Order (주문수정: 수량수정, 변경등록)
router.put('/:ordNo', async (req, res) => {
    const { ordNo } = req.params;
    const { items } = req.body;
    try {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const request = new sql.Request(transaction);
            request.input('ordNo', sql.VarChar, ordNo);
            request.input('custId', sql.VarChar, req.user.custId);

            const checkRes = await request.query('SELECT * FROM TB_ORD WHERE ORD_NO = @ordNo AND CUST_ID = @custId');
            if (checkRes.recordset.length === 0) throw new Error('Order not found or unauthorized');

            const delReq = new sql.Request(transaction);
            delReq.input('ordNo', sql.VarChar, ordNo);
            await delReq.query('DELETE FROM TB_ORD_DTL WHERE ORD_NO = @ordNo');

            for (let i = 0; i < items.length; i++) {
                const itemReq = new sql.Request(transaction);
                itemReq.input('ordNo', sql.VarChar, ordNo);
                itemReq.input('itemCd', sql.VarChar, items[i].itemCd);
                itemReq.input('qty', sql.Int, items[i].qty);
                await itemReq.query('INSERT INTO TB_ORD_DTL (ORD_NO, ITEM_CD, QTY) VALUES (@ordNo, @itemCd, @qty)');
            }

            await transaction.commit();
            res.json({ message: 'Order updated successfully' });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Delete Order (주문삭제: 주문취소)
router.delete('/:ordNo', async (req, res) => {
    const { ordNo } = req.params;
    try {
        const pool = await poolPromise;
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            const request = new sql.Request(transaction);
            request.input('ordNo', sql.VarChar, ordNo);
            request.input('custId', sql.VarChar, req.user.custId);

            const checkRes = await request.query('SELECT * FROM TB_ORD WHERE ORD_NO = @ordNo AND CUST_ID = @custId');
            if (checkRes.recordset.length === 0) throw new Error('Order not found or unauthorized');

            const delDtl = new sql.Request(transaction);
            delDtl.input('ordNo', sql.VarChar, ordNo);
            await delDtl.query('DELETE FROM TB_ORD_DTL WHERE ORD_NO = @ordNo');

            const delOrd = new sql.Request(transaction);
            delOrd.input('ordNo', sql.VarChar, ordNo);
            await delOrd.query('DELETE FROM TB_ORD WHERE ORD_NO = @ordNo');

            await transaction.commit();
            res.json({ message: 'Order deleted successfully' });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;

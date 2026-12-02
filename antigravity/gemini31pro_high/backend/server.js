const express = require('express');
const cors = require('cors');
require('dotenv').config();

if (!process.env.JWT_SECRET) {
    throw new Error('환경변수 JWT_SECRET이 필요합니다. backend/.env를 확인하세요 (.env.example 참고).');
}

const authRoutes = require('./routes/auth');
const orderRoutes = require('./routes/orders');
const itemRoutes = require('./routes/items');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/items', itemRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

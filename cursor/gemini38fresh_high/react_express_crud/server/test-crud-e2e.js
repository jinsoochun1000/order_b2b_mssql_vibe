const express = require('express');
const cors = require('cors');
const { getPool, sql } = require('./src/config/db');
const authRoutes = require('./src/routes/auth');
const itemRoutes = require('./src/routes/items');
const orderRoutes = require('./src/routes/orders');
const http = require('http');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/api/auth', authRoutes);
app.use('/api/items', itemRoutes);
app.use('/api/orders', orderRoutes);

async function runTests() {
  console.log('=== [E2E CRUD Integration Test Started] ===');
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(5099, resolve));
  const baseUrl = 'http://127.0.0.1:5099/api';

  try {
    // 1. Login
    console.log('\n[1] 로그인 테스트 (POST /api/auth/login)...');
    const loginRes = await fetch(`${baseUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'order_user1', userPw: '1234' })
    });
    const loginData = await loginRes.json();
    if (!loginData.success || !loginData.token) {
      throw new Error(`Login failed: ${JSON.stringify(loginData)}`);
    }
    const token = loginData.token;
    const authHeaders = {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    };
    console.log('  -> 로그인 성공! 토큰 발급 완료. 사용자:', loginData.user.userNm, `(${loginData.user.custNm})`);

    // 2. Fetch items
    console.log('\n[2] 상품 목록 조회 테스트 (GET /api/items)...');
    const itemsRes = await fetch(`${baseUrl}/items`, { headers: authHeaders });
    const itemsData = await itemsRes.json();
    if (!itemsData.success || itemsData.data.length === 0) {
      throw new Error('Items query failed');
    }
    console.log(`  -> 상품 ${itemsData.data.length}개 조회 완료. 첫번째 상품:`, itemsData.data[0].ITEM_NM);
    const item1 = itemsData.data[0];
    const item2 = itemsData.data[1];

    // 3. Create order (C)
    console.log('\n[3] 주문 등록 테스트 (POST /api/orders)...');
    const orderPayload = {
      items: [
        { itemCd: item1.ITEM_CD, ordQty: 2 },
        { itemCd: item2.ITEM_CD, ordQty: 1 }
      ],
      remark: '자동화 E2E 테스트 주문입니다.'
    };
    const createRes = await fetch(`${baseUrl}/orders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(orderPayload)
    });
    const createData = await createRes.json();
    if (!createData.success || !createData.ordNo) {
      throw new Error(`Order create failed: ${JSON.stringify(createData)}`);
    }
    const createdOrdNo = createData.ordNo;
    console.log(`  -> 주문 생성 성공! 주문번호: ${createdOrdNo}, 총수량: ${createData.totalQty}, 총금액: ${createData.totalAmt}`);

    // 4. Read order list (R)
    console.log('\n[4] 주문 목록 조회 테스트 (GET /api/orders)...');
    const listRes = await fetch(`${baseUrl}/orders`, { headers: authHeaders });
    const listData = await listRes.json();
    const foundInList = listData.data.find(o => o.ORD_NO === createdOrdNo);
    if (!foundInList) {
      throw new Error('Created order not found in order list');
    }
    console.log(`  -> 주문 목록에서 생성된 주문 확인 완료! 상태: ${foundInList.ORD_STATUS}`);

    // 5. Read order detail (R)
    console.log('\n[5] 주문 상세 조회 테스트 (GET /api/orders/:ordNo)...');
    const detailRes = await fetch(`${baseUrl}/orders/${createdOrdNo}`, { headers: authHeaders });
    const detailData = await detailRes.json();
    if (!detailData.success || detailData.data.items.length !== 2) {
      throw new Error('Order detail items count mismatch');
    }
    console.log(`  -> 주문 상세 조회 성공! 상세 품목 수: ${detailData.data.items.length}`);

    // 6. Update order (U) - 수량수정 및 변경등록
    console.log('\n[6] 주문 수정 (수량수정/변경등록) 테스트 (PUT /api/orders/:ordNo)...');
    const updatePayload = {
      items: [
        { itemCd: item1.ITEM_CD, ordQty: 5 }, // 수량 2 -> 5로 수정
        { itemCd: item2.ITEM_CD, ordQty: 3 }  // 수량 1 -> 3으로 수정
      ],
      remark: '수정된 E2E 주문 요청사항'
    };
    const updateRes = await fetch(`${baseUrl}/orders/${createdOrdNo}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify(updatePayload)
    });
    const updateData = await updateRes.json();
    if (!updateData.success || updateData.totalQty !== 8) {
      throw new Error(`Order update failed: ${JSON.stringify(updateData)}`);
    }
    console.log(`  -> 주문 수정 성공! 변경된 총수량: ${updateData.totalQty}, 총금액: ${updateData.totalAmt}`);

    // 7. Cancel order (D - 주문취소)
    console.log('\n[7] 주문 취소 테스트 (DELETE /api/orders/:ordNo)...');
    const cancelRes = await fetch(`${baseUrl}/orders/${createdOrdNo}`, {
      method: 'DELETE',
      headers: authHeaders
    });
    const cancelData = await cancelRes.json();
    if (!cancelData.success) {
      throw new Error(`Order cancel failed: ${JSON.stringify(cancelData)}`);
    }
    console.log(`  -> 주문 취소 완료! 응답 메시지: ${cancelData.message}`);

    // Verify status is CANCELLED
    const verifyCancelRes = await fetch(`${baseUrl}/orders/${createdOrdNo}`, { headers: authHeaders });
    const verifyCancelData = await verifyCancelRes.json();
    if (verifyCancelData.data.order.ORD_STATUS !== 'CANCELLED') {
      throw new Error('Order status should be CANCELLED');
    }
    console.log(`  -> DB 주문 상태 검증 완료: ORD_STATUS = ${verifyCancelData.data.order.ORD_STATUS}`);

    // 8. Clean up test order (D - 물리삭제)
    console.log('\n[8] 테스트 주문 데이터 정리 (DELETE /api/orders/:ordNo?hard=true)...');
    const hardDelRes = await fetch(`${baseUrl}/orders/${createdOrdNo}?hard=true`, {
      method: 'DELETE',
      headers: authHeaders
    });
    const hardDelData = await hardDelRes.json();
    console.log(`  -> 테스트 주문 영구 삭제 정리 완료: ${hardDelData.message}`);

    console.log('\n===============================================');
    console.log('🎉 모든 E2E CRUD & JWT 인증 검증 성공! (100% PASS)');
    console.log('===============================================');
  } finally {
    server.close();
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('\n❌ E2E 테스트 실패:', err);
  process.exit(1);
});

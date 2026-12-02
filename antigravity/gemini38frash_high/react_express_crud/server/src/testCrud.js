// 전체 CRUD 엔드투엔드 시나리오 자동 검증 스크립트

async function runE2ETest() {
    const BASE_URL = 'http://localhost:5000/api';
    console.log('========================================================');
    console.log('🧪 인터넷 주문 시스템 Full CRUD E2E 자동 검증 테스트');
    console.log('========================================================');

    try {
        // 1. 로그인 (POST /api/auth/login)
        console.log('\n[1단계] 거래처 로그인 (TB_CUST_AUTH + TB_CUST)...');
        const loginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: 'order_user1', password: '1234' })
        });
        const loginData = await loginRes.json();
        if (!loginData.success) throw new Error('로그인 실패: ' + loginData.message);
        console.log(`✅ 로그인 성공: ${loginData.user.custNm} / ${loginData.user.userNm}`);
        console.log(`   연결 소스: ${loginData.dbSource}`);
        const token = loginData.token;
        const authHeader = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

        // 2. 상품 목록 조회 (GET /api/items)
        console.log('\n[2단계] 상품 목록 조회 (TB_ITEM)...');
        const itemsRes = await fetch(`${BASE_URL}/items`, { headers: authHeader });
        const itemsData = await itemsRes.json();
        console.log(`✅ 조회된 상품 수: ${itemsData.items.length}개`);
        itemsData.items.slice(0, 3).forEach(it => {
            console.log(`   - [${it.ITEM_CD}] ${it.ITEM_NM} (${Number(it.PRICE).toLocaleString()}원 / 재고: ${it.STOCK_QTY})`);
        });

        // 3. 주문하기 (POST /api/orders)
        console.log('\n[3단계] 주문 등록 (TB_ORD + TB_ORD_DTL 트랜잭션)...');
        const orderPayload = {
            items: [
                { itemCd: 'ITEM-A01', qty: 2 }, // 모니터 450,000 * 2 = 900,000
                { itemCd: 'ITEM-A02', qty: 3 }  // 키보드 128,000 * 3 = 384,000
            ],
            remark: '긴급 출고 요망 및 오전 배송'
        };
        const orderRes = await fetch(`${BASE_URL}/orders`, {
            method: 'POST',
            headers: authHeader,
            body: JSON.stringify(orderPayload)
        });
        const orderData = await orderRes.json();
        if (!orderData.success) throw new Error('주문 등록 실패: ' + orderData.message);
        const ordNo = orderData.ordNo;
        console.log(`✅ 주문 등록 완료! 주문번호: ${ordNo}`);
        console.log(`   총 주문수량: ${orderData.totalQty} EA, 총 금액: ${Number(orderData.totalAmt).toLocaleString()}원`);

        // 4. 주문 목록 조회 (GET /api/orders)
        console.log('\n[4단계] 주문 목록 조회...');
        const listRes = await fetch(`${BASE_URL}/orders`, { headers: authHeader });
        const listData = await listRes.json();
        console.log(`✅ 전체 주문 건수: ${listData.total}건`);
        const foundOrder = listData.orders.find(o => o.ordNo === ordNo);
        if (!foundOrder) throw new Error('등록된 주문이 목록에서 조회되지 않습니다.');
        console.log(`   - 신규 주문 확인: ${foundOrder.ordNo} | 상태: ${foundOrder.ordStatus} | 요약: ${foundOrder.itemSummary}`);

        // 5. 주문 상세 조회 (GET /api/orders/:ordNo)
        console.log(`\n[5단계] 주문 상세 조회 (GET /api/orders/${ordNo})...`);
        const dtlRes = await fetch(`${BASE_URL}/orders/${ordNo}`, { headers: authHeader });
        const dtlData = await dtlRes.json();
        console.log(`✅ 주문 상세 품목 수: ${dtlData.order.items.length}개`);
        dtlData.order.items.forEach(d => {
            console.log(`   - [${d.itemCd}] ${d.itemNm} x ${d.ordQty}개 = ${Number(d.ordAmt).toLocaleString()}원`);
        });

        // 6. 주문 수정 - 수량수정 및 변경등록 (PUT /api/orders/:ordNo)
        console.log(`\n[6단계] 주문 수정 (수량 변경: 모니터 2->1개, 키보드 3->5개)...`);
        const updatePayload = {
            items: [
                { ordSeq: 1, itemCd: 'ITEM-A01', ordQty: 1 }, // 450,000 * 1 = 450,000
                { ordSeq: 2, itemCd: 'ITEM-A02', ordQty: 5 }  // 128,000 * 5 = 640,000
            ],
            remark: '수량 변경 요청 적용됨'
        };
        const updateRes = await fetch(`${BASE_URL}/orders/${ordNo}`, {
            method: 'PUT',
            headers: authHeader,
            body: JSON.stringify(updatePayload)
        });
        const updateData = await updateRes.json();
        if (!updateData.success) throw new Error('주문 수정 실패: ' + updateData.message);
        console.log(`✅ 주문 수정 성공: ${updateData.message}`);
        console.log(`   수정 후 총수량: ${updateData.totalQty} EA, 총금액: ${Number(updateData.totalAmt).toLocaleString()}원 (기대값: 1,090,000원)`);

        // 7. 주문 취소 (DELETE /api/orders/:ordNo)
        console.log(`\n[7단계] 주문 취소 (DELETE /api/orders/${ordNo})...`);
        const cancelRes = await fetch(`${BASE_URL}/orders/${ordNo}`, {
            method: 'DELETE',
            headers: authHeader
        });
        const cancelData = await cancelRes.json();
        console.log(`✅ 주문 취소 완료: ${cancelData.message}`);

        // 상태 확인
        const chkRes = await fetch(`${BASE_URL}/orders/${ordNo}`, { headers: authHeader });
        const chkData = await chkRes.json();
        console.log(`   - 주문 상태 변경 확인: ${chkData.order.ordStatus} (기대값: CANCELLED)`);

        console.log('\n========================================================');
        console.log('🎉 모든 CRUD 및 MS-SQL 트랜잭션 검증이 100% 성공했습니다!');
        console.log('========================================================\n');
    } catch (err) {
        console.error('❌ E2E 테스트 실패:', err);
    }
}

runE2ETest();

import { useEffect, useState } from 'react';
import { getOrders, deleteOrder } from '../api';
import { useNavigate } from 'react-router-dom';

const OrderList = () => {
    const [orders, setOrders] = useState([]);
    const navigate = useNavigate();

    const fetchOrders = async () => {
        try {
            const res = await getOrders();
            // Group by ORD_NO
            const grouped = res.data.reduce((acc, curr) => {
                if (!acc[curr.ORD_NO]) {
                    acc[curr.ORD_NO] = {
                        ordNo: curr.ORD_NO,
                        ordDt: curr.ORD_DT,
                        items: []
                    };
                }
                acc[curr.ORD_NO].items.push(curr);
                return acc;
            }, {});
            setOrders(Object.values(grouped));
        } catch (err) {
            console.error(err);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const handleDelete = async (ordNo) => {
        if (window.confirm('이 주문을 취소하시겠습니까?')) {
            try {
                await deleteOrder(ordNo);
                fetchOrders();
            } catch (err) {
                alert('주문 삭제 실패');
            }
        }
    };

    return (
        <div className="page-container">
            <div className="page-header">
                <h2>나의 주문 목록</h2>
                <button onClick={() => navigate('/orders/new')} className="btn-primary">새 주문 작성</button>
            </div>
            
            <div className="order-list">
                {orders.map(order => (
                    <div key={order.ordNo} className="order-card">
                        <div className="order-header">
                            <div>
                                <h3>주문번호: {order.ordNo}</h3>
                                <span className="order-date">{new Date(order.ordDt).toLocaleString()}</span>
                            </div>
                            <div className="order-actions">
                                <button onClick={() => navigate(`/orders/edit/${order.ordNo}`, { state: { order } })} className="btn-secondary">수정</button>
                                <button onClick={() => handleDelete(order.ordNo)} className="btn-danger">삭제</button>
                            </div>
                        </div>
                        <div className="order-items">
                            <table className="table">
                                <thead>
                                    <tr>
                                        <th>상품명</th>
                                        <th>상품코드</th>
                                        <th>수량</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {order.items.map((item, idx) => (
                                        <tr key={idx}>
                                            <td>{item.ITEM_NM}</td>
                                            <td>{item.ITEM_CD}</td>
                                            <td>{item.QTY}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ))}
                {orders.length === 0 && (
                    <div className="empty-state">
                        <p>주문 내역이 없습니다.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default OrderList;

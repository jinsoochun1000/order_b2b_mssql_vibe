import { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { getItems, createOrder, updateOrder } from '../api';

const OrderForm = () => {
    const { ordNo } = useParams();
    const location = useLocation();
    const navigate = useNavigate();
    const isEdit = !!ordNo;

    const [availableItems, setAvailableItems] = useState([]);
    const [orderItems, setOrderItems] = useState([{ itemCd: '', qty: 1 }]);

    useEffect(() => {
        const fetchItems = async () => {
            try {
                const res = await getItems();
                setAvailableItems(res.data);
            } catch (err) {
                console.error(err);
            }
        };
        fetchItems();

        if (isEdit && location.state?.order) {
            const initialItems = location.state.order.items.map(item => ({
                itemCd: item.ITEM_CD,
                qty: item.QTY
            }));
            setOrderItems(initialItems);
        }
    }, [isEdit, location.state]);

    const handleItemChange = (index, field, value) => {
        const newItems = [...orderItems];
        newItems[index][field] = value;
        setOrderItems(newItems);
    };

    const addItemRow = () => {
        setOrderItems([...orderItems, { itemCd: '', qty: 1 }]);
    };

    const removeItemRow = (index) => {
        const newItems = orderItems.filter((_, i) => i !== index);
        setOrderItems(newItems);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        // Validation
        const validItems = orderItems.filter(item => item.itemCd && item.qty > 0);
        if (validItems.length === 0) {
            alert('최소 1개의 상품을 선택해야 합니다.');
            return;
        }

        try {
            if (isEdit) {
                await updateOrder(ordNo, { items: validItems });
                alert('주문이 성공적으로 수정되었습니다.');
            } else {
                await createOrder({ items: validItems });
                alert('주문이 성공적으로 등록되었습니다.');
            }
            navigate('/orders');
        } catch (err) {
            console.error(err);
            alert('주문 처리 중 오류가 발생했습니다.');
        }
    };

    return (
        <div className="page-container">
            <div className="form-container">
                <h2>{isEdit ? '주문 수정' : '새 주문 작성'}</h2>
                <form onSubmit={handleSubmit}>
                    <div className="order-items-container">
                        {orderItems.map((item, index) => (
                            <div key={index} className="order-item-row">
                                <div className="form-group flex-2">
                                    <label>상품 선택</label>
                                    <select 
                                        value={item.itemCd} 
                                        onChange={(e) => handleItemChange(index, 'itemCd', e.target.value)}
                                        required
                                    >
                                        <option value="">상품을 선택하세요</option>
                                        {availableItems.map(opt => (
                                            <option key={opt.ITEM_CD} value={opt.ITEM_CD}>
                                                {opt.ITEM_NM} - ₩{opt.PRICE}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="form-group flex-1">
                                    <label>수량</label>
                                    <input 
                                        type="number" 
                                        min="1" 
                                        value={item.qty} 
                                        onChange={(e) => handleItemChange(index, 'qty', parseInt(e.target.value))}
                                        required
                                    />
                                </div>
                                <div className="form-action">
                                    <button 
                                        type="button" 
                                        onClick={() => removeItemRow(index)}
                                        className="btn-danger btn-small"
                                        disabled={orderItems.length === 1}
                                    >
                                        삭제
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                    
                    <button type="button" onClick={addItemRow} className="btn-secondary btn-full mb-4">
                        + 상품 추가
                    </button>

                    <div className="form-actions">
                        <button type="button" onClick={() => navigate('/orders')} className="btn-secondary">취소</button>
                        <button type="submit" className="btn-primary">{isEdit ? '수정 완료' : '주문 등록'}</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default OrderForm;

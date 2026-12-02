export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export function quantity(value) {
  if (!Number.isInteger(value) || value < 1 || value > 9999)
    throw new HttpError(400, '수량은 1~9,999 사이의 정수여야 합니다.');
  return value;
}
export function identifier(value, maxLength = 20) {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength)
    throw new HttpError(400, '식별자 형식이 올바르지 않습니다.');
  return value;
}
export function amounts(price, qty, taxable) {
  const supply = price * qty;
  const tax = taxable ? Math.round(supply * 0.1) : 0;
  if (!Number.isSafeInteger(supply + tax) || supply < 0)
    throw new HttpError(400, '처리 가능한 금액 범위를 초과했습니다.');
  return { supply, tax, total: supply + tax };
}
export function ensureEditable(order) {
  if (!order) throw new HttpError(404, '주문을 찾을 수 없습니다.');
  if (order.ORD_STATUS !== '10' || order.PAY_STATUS !== 'WAIT')
    throw new HttpError(409, '접수 상태의 미결제 주문만 변경하거나 취소할 수 있습니다.');
}

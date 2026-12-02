export function formatWon(value) {
  return `${Number(value || 0).toLocaleString('ko-KR')}원`;
}

export function formatYmd(value) {
  const text = String(value || '');
  if (text.length !== 8) return text;
  return `${text.slice(0, 4)}-${text.slice(4, 6)}-${text.slice(6, 8)}`;
}

export function statusLabel(status) {
  if (status === 'ORDERED') return '주문';
  if (status === 'CANCELED' || status === 'CANCELLED') return '취소';
  return status || '';
}

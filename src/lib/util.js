export const money = n => Number(n).toLocaleString('ar-LY', { maximumFractionDigits: 2 }) + ' د.ل'
export const discount = p => (p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0)

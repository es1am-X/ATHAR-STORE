export const money = n => Number(n).toLocaleString('ar-LY', { maximumFractionDigits: 2 }) + ' د.ل'
export const discount = p => (p.old_price > p.price ? Math.round((1 - p.price / p.old_price) * 100) : 0)
export const waDigits = v => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0') && d.length >= 9 && d.length <= 11) d = '218' + d.slice(1); return d }
export const safeLink = u => (/^(https?:\/\/|\/)/.test(String(u || '')) ? u : '')

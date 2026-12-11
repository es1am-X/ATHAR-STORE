const I = ({ children, fill = 'none', ...p }) => (
  <svg viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
)
export const Cart = p => <I {...p}><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.6 12.4a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6"/></I>
export const Heart = ({ filled, ...p }) => <I fill={filled ? 'currentColor' : 'none'} {...p}><path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/></I>
export const Close = p => <I {...p}><path d="M6 6l12 12M18 6L6 18"/></I>
export const Code = p => <I {...p}><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></I>
export const Repeat = p => <I {...p}><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></I>
export const Key = p => <I {...p}><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/></I>
export const Puzzle = p => <I {...p}><path d="M10 3h4v3a2 2 0 1 0 0 4v0h3v4h-3a2 2 0 1 0 0 4v3h-4v-3a2 2 0 1 0-4 0H3v-4h3a2 2 0 1 0 0-4V3z"/></I>
export const Sparkle = p => <I {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 17l.8 2.2L22 20l-2.2.8L19 23l-.8-2.2L16 20l2.2-.8z"/></I>
export const Gamepad = p => <I {...p}><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10.5v4M5 12.5h4M16 11h.01M18.5 14h.01"/></I>
export const Folder = p => <I {...p}><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></I>
const MAP = [[/برمج|سوفت|soft/i, Code], [/اشتراك|sub/i, Repeat], [/ترخيص|مفتاح|licen|key/i, Key], [/تطبيق|أدوات|ادوات|app|tool/i, Puzzle], [/خدم|serv/i, Sparkle], [/لعب|game/i, Gamepad]]
export const CatIcon = ({ name }) => { const C = (MAP.find(([r]) => r.test(name)) || [0, Folder])[1]; return <C /> }

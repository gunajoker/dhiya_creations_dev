// Small inline SVG icon set (no extra dependency). All icons share one look:
// 24px grid, thin rounded strokes, colour taken from the surrounding text (currentColor).
const Svg = ({ children, size = 22, ...rest }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" {...rest}>
    {children}
  </svg>
);

export const SearchIcon = (p) => (<Svg {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Svg>);
export const UserIcon = (p) => (<Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5" /></Svg>);
export const BagIcon = (p) => (<Svg {...p}><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5A3 3 0 0 1 12 3.5a3 3 0 0 1 3 3V8" /></Svg>);
export const OrdersIcon = (p) => (<Svg {...p}><path d="m12 3 8 4.2v9.6L12 21l-8-4.2V7.2L12 3Z" /><path d="m4 7.2 8 4.3 8-4.3M12 11.5V21" /></Svg>);
export const PinIcon = (p) => (<Svg {...p}><path d="M12 21s6.5-5.6 6.5-11a6.5 6.5 0 0 0-13 0c0 5.4 6.5 11 6.5 11Z" /><circle cx="12" cy="10" r="2.4" /></Svg>);
export const DashboardIcon = (p) => (<Svg {...p}><rect x="4" y="4" width="6.5" height="7.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="4.5" rx="1.2" /><rect x="13.5" y="11.5" width="6.5" height="8.5" rx="1.2" /><rect x="4" y="14.5" width="6.5" height="5.5" rx="1.2" /></Svg>);
export const LogOutIcon = (p) => (<Svg {...p}><path d="M10 4H6.5A1.5 1.5 0 0 0 5 5.5v13A1.5 1.5 0 0 0 6.5 20H10" /><path d="M15 8l4 4-4 4M19 12H9.5" /></Svg>);
export const LogInIcon = (p) => (<Svg {...p}><path d="M14 4h3.5A1.5 1.5 0 0 1 19 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14" /><path d="M9 8l-4 4 4 4M5 12h9.5" /></Svg>);
export const ChevronLeftIcon = (p) => (<Svg {...p}><path d="m14.5 5-7 7 7 7" /></Svg>);
export const ChevronRightIcon = (p) => (<Svg {...p}><path d="m9.5 5 7 7-7 7" /></Svg>);
export const PauseIcon = (p) => (<Svg {...p}><path d="M9 6v12M15 6v12" /></Svg>);
export const PlayIcon = (p) => (<Svg {...p}><path d="M8 5.5v13l10.5-6.5L8 5.5Z" fill="currentColor" /></Svg>);

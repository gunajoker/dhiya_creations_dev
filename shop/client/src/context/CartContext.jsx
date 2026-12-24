import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

// Cart rules:
//  - Guests: cart lives in this browser (localStorage).
//  - Logged-in users: cart is saved in the database, so it survives logout and works on any device.
//  - On login the guest cart is merged into the saved cart.
// `selected` is the set of products ticked for ordering (multi-select); the rest stay in the cart.
const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

const LOCAL_KEY = 'shop_guest_cart';
const readLocal = () => {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || []; } catch { return []; }
};
const maxQty = (product) => Math.max(1, Math.min(99, product.stock ?? 99));

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]); // [{ product, qty }]
  const [selected, setSelected] = useState(() => new Set());
  const [ready, setReady] = useState(false);
  const saveTimer = useRef(null);
  const lastSaveToast = useRef(0);
  // Failed cart saves are reported at most once every 10 seconds.
  const notifySaveFailed = useCallback(() => {
    const now = Date.now();
    if (now - lastSaveToast.current < 10000) return;
    lastSaveToast.current = now;
    toast.error('Could not save your cart. Changes may be lost if you leave.');
  }, [toast]);
  const userId = user?.id;

  // Load / merge the cart whenever the logged-in user changes.
  useEffect(() => {
    if (authLoading) return;
    let cancelled = false;
    setReady(false);

    (async () => {
      let next;
      if (!userId) {
        next = readLocal();
      } else {
        const guest = readLocal();
        const { items: saved } = await api('/cart').catch(() => ({ items: [] }));
        const merged = new Map(saved.map((i) => [i.product._id, i]));
        for (const g of guest) {
          const have = merged.get(g.product._id);
          merged.set(g.product._id, { product: g.product, qty: Math.min(99, (have?.qty || 0) + g.qty) });
        }
        next = [...merged.values()];
        if (guest.length) {
          await api('/cart', { method: 'PUT', body: { items: next.map((i) => ({ productId: i.product._id, qty: i.qty })) } }).catch(notifySaveFailed);
          localStorage.removeItem(LOCAL_KEY);
        }
      }
      if (cancelled) return;
      setItems(next);
      setSelected(new Set(next.map((i) => i.product._id)));
      setReady(true);
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, authLoading]);

  // Persist after every change (debounced for logged-in users).
  const persist = useCallback((next) => {
    if (!userId) {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      return;
    }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api('/cart', { method: 'PUT', body: { items: next.map((i) => ({ productId: i.product._id, qty: i.qty })) } }).catch(notifySaveFailed);
    }, 400);
  }, [userId, notifySaveFailed]);

  const update = (fn) => setItems((cur) => { const next = fn(cur); persist(next); return next; });

  const add = (product, qty = 1) => {
    update((cur) => {
      const have = cur.find((i) => i.product._id === product._id);
      if (have) return cur.map((i) => (i === have ? { ...i, qty: Math.min(maxQty(product), i.qty + qty) } : i));
      return [...cur, { product, qty: Math.min(maxQty(product), qty) }];
    });
    setSelected((s) => new Set(s).add(product._id));
  };

  const setQty = (id, qty) =>
    update((cur) => cur.map((i) => (i.product._id === id ? { ...i, qty: Math.max(1, Math.min(maxQty(i.product), qty)) } : i)));

  const remove = (id) => {
    update((cur) => cur.filter((i) => i.product._id !== id));
    setSelected((s) => { const n = new Set(s); n.delete(id); return n; });
  };

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const selectAll = (on) => setSelected(on ? new Set(items.map((i) => i.product._id)) : new Set());

  // Drops items that were just ordered. Ordering needs a login, so the server has already
  // removed them from the saved cart; this only updates what's on screen.
  const removeOrdered = (ids) => {
    clearTimeout(saveTimer.current); // don't let a pending save put them back
    setItems((cur) => cur.filter((i) => !ids.includes(i.product._id)));
    setSelected((s) => { const n = new Set(s); ids.forEach((id) => n.delete(id)); return n; });
  };

  const value = useMemo(() => {
    const selectedItems = items.filter((i) => selected.has(i.product._id));
    return {
      items,
      ready,
      selected,
      selectedItems,
      count: items.reduce((n, i) => n + i.qty, 0),
      subtotal: selectedItems.reduce((s, i) => s + i.product.price * i.qty, 0),
      add, setQty, remove, toggle, selectAll, removeOrdered,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, selected, ready, userId]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

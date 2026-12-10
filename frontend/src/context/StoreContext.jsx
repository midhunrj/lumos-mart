import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { apiFetch } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState({ items: [], totalItems: 0, totalAmount: 0 });
  const [wishlist, setWishlist] = useState([]);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart({ items: [], totalItems: 0, totalAmount: 0 });
      return;
    }
    try {
      const data = await apiFetch('/cart');
      setCart(data);
    } catch {
      // ignore transient errors
    }
  }, [user]);

  const refreshWishlist = useCallback(async () => {
    if (!user) {
      setWishlist([]);
      return;
    }
    try {
      const data = await apiFetch('/wishlist');
      setWishlist(data.items || []);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
    refreshWishlist();
  }, [refreshCart, refreshWishlist]);

  const wishlistIds = useMemo(
    () => new Set(wishlist.map((w) => w.product.id)),
    [wishlist]
  );

  async function addToCart(productId, quantity = 1) {
    const data = await apiFetch('/cart', {
      method: 'POST',
      body: { productId, quantity },
    });
    setCart(data);
    showToast('Added to cart');
  }

  async function updateCartQuantity(itemId, quantity) {
    const data = await apiFetch(`/cart/${itemId}`, {
      method: 'PUT',
      body: { quantity },
    });
    setCart(data);
  }

  async function removeCartItem(itemId) {
    const data = await apiFetch(`/cart/${itemId}`, { method: 'DELETE' });
    setCart(data);
    showToast('Removed from cart', 'info');
  }

  async function clearCart() {
    const data = await apiFetch('/cart', { method: 'DELETE' });
    setCart(data);
  }

  async function toggleWishlist(productId) {
    const exists = wishlistIds.has(productId);
    if (exists) {
      await apiFetch(`/wishlist/${productId}`, { method: 'DELETE' });
      showToast('Removed from wishlist', 'info');
    } else {
      await apiFetch(`/wishlist/${productId}`, { method: 'POST' });
      showToast('Saved to wishlist');
    }
    await refreshWishlist();
  }

  return (
    <StoreContext.Provider
      value={{
        cart,
        wishlist,
        wishlistIds,
        toasts,
        showToast,
        dismissToast,
        refreshCart,
        refreshWishlist,
        addToCart,
        updateCartQuantity,
        removeCartItem,
        clearCart,
        toggleWishlist,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

import React, { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext();

const GUEST_CART_STORAGE_KEY = 'lughmani_guest_cart';

function getGuestCartFromStorage() {
  try {
    const raw = localStorage.getItem(GUEST_CART_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    console.error('Error reading guest cart:', e);
    return [];
  }
}

function saveGuestCartToStorage(items) {
  try {
    localStorage.setItem(GUEST_CART_STORAGE_KEY, JSON.stringify(items));
  } catch (e) {
    console.error('Error saving guest cart:', e);
  }
}

export function CartProvider({ children }) {
  const { user, token } = useAuth();
  const [cartItems, setCartItems] = useState(() => getGuestCartFromStorage());
  const [cartOpen, setCartOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  // Sync / fetch cart on auth state changes
  useEffect(() => {
    if (user && token) {
      syncAndFetchUserCart();
    } else {
      // Guest mode: load guest cart from localStorage
      setCartItems(getGuestCartFromStorage());
    }
  }, [user, token]);

  const syncAndFetchUserCart = async () => {
    setLoading(true);
    try {
      const guestItems = getGuestCartFromStorage();
      if (guestItems.length > 0) {
        // Sync guest items to database
        try {
          await fetch('/api/cart/sync', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ items: guestItems })
          });
          // Clear guest storage after successful sync
          localStorage.removeItem(GUEST_CART_STORAGE_KEY);
        } catch (syncErr) {
          console.error('Cart sync error:', syncErr);
        }
      }

      // Fetch active user cart from database
      const res = await fetch('/api/cart', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data);
      }
    } catch (err) {
      console.error('Error fetching user cart:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchCart = async () => {
    if (user && token) {
      try {
        const res = await fetch('/api/cart', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setCartItems(data);
        }
      } catch (err) {
        console.error('Error fetching cart:', err);
      }
    } else {
      setCartItems(getGuestCartFromStorage());
    }
  };

  const addToCart = async (productOrId, variantOrId, quantity = 1, metadata = {}) => {
    const qty = Math.max(1, parseInt(quantity) || 1);
    const productId = typeof productOrId === 'object' && productOrId !== null ? productOrId.id : productOrId;
    const variantId = typeof variantOrId === 'object' && variantOrId !== null ? variantOrId.id : (variantOrId || null);

    const productName = metadata.product_name || (typeof productOrId === 'object' ? productOrId.name : 'Luxury Fragrance');
    const imageUrl = metadata.image_url || (typeof productOrId === 'object' ? productOrId.image_url : null);
    const variantName = metadata.variant_name || (typeof variantOrId === 'object' && variantOrId?.variant_name ? variantOrId.variant_name : 'Standard (100ml)');
    
    let variantPrice = 0;
    if (metadata.variant_price !== undefined) {
      variantPrice = parseFloat(metadata.variant_price);
    } else if (typeof variantOrId === 'object' && variantOrId?.variant_price) {
      variantPrice = parseFloat(variantOrId.variant_price);
    } else if (typeof productOrId === 'object' && productOrId?.price) {
      variantPrice = parseFloat(productOrId.price);
    }

    if (user && token) {
      // Authenticated cart in DB
      try {
        const res = await fetch('/api/cart', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            product_id: productId,
            variant_id: variantId,
            quantity: qty
          })
        });

        if (res.ok) {
          await fetchCart();
          setCartOpen(true);
        } else {
          const errData = await res.json().catch(() => ({}));
          console.error('Add to cart failed:', errData);
        }
      } catch (err) {
        console.error('Error adding to cart:', err);
      }
    } else {
      // Guest cart in localStorage
      const currentGuestItems = getGuestCartFromStorage();
      const existingIdx = currentGuestItems.findIndex(
        item => String(item.product_id) === String(productId) && String(item.variant_id) === String(variantId)
      );

      let updatedItems;
      if (existingIdx >= 0) {
        updatedItems = [...currentGuestItems];
        updatedItems[existingIdx].quantity += qty;
      } else {
        const newItem = {
          id: 'guest-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
          product_id: productId,
          product_name: productName,
          image_url: imageUrl,
          variant_id: variantId,
          variant_name: variantName,
          variant_price: variantPrice,
          quantity: qty
        };
        updatedItems = [newItem, ...currentGuestItems];
      }

      saveGuestCartToStorage(updatedItems);
      setCartItems(updatedItems);
      setCartOpen(true);
    }
  };

  const updateQuantity = async (id, quantity) => {
    const qty = parseInt(quantity);
    if (qty < 1) {
      return removeFromCart(id);
    }

    if (user && token && !String(id).startsWith('guest-')) {
      try {
        const res = await fetch(`/api/cart/${id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({ quantity: qty })
        });
        if (res.ok) fetchCart();
      } catch (err) {
        console.error('Error updating quantity:', err);
      }
    } else {
      // Guest mode
      const currentGuestItems = getGuestCartFromStorage();
      const updated = currentGuestItems.map(item => item.id === id ? { ...item, quantity: qty } : item);
      saveGuestCartToStorage(updated);
      setCartItems(updated);
    }
  };

  const removeFromCart = async (id) => {
    if (user && token && !String(id).startsWith('guest-')) {
      try {
        const res = await fetch(`/api/cart/${id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) fetchCart();
      } catch (err) {
        console.error('Error removing from cart:', err);
      }
    } else {
      // Guest mode
      const currentGuestItems = getGuestCartFromStorage();
      const updated = currentGuestItems.filter(item => item.id !== id);
      saveGuestCartToStorage(updated);
      setCartItems(updated);
    }
  };

  const cartTotal = cartItems.reduce((total, item) => {
    const price = parseFloat(item.variant_price) || 0;
    return total + (price * item.quantity);
  }, 0);

  const cartCount = cartItems.reduce((count, item) => count + (item.quantity || 1), 0);

  return (
    <CartContext.Provider value={{
      cartItems,
      cartOpen,
      setCartOpen,
      loading,
      addToCart,
      updateQuantity,
      removeFromCart,
      cartTotal,
      cartCount,
      fetchCart
    }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
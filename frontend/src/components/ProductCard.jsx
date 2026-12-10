import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Eye } from 'lucide-react';
import { formatINR } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

export default function ProductCard({ product, onSelect }) {
  const { user } = useAuth();
  const { wishlistIds, toggleWishlist, addToCart, showToast } = useStore();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const isWishlisted = wishlistIds.has(product.id);
  const outOfStock = product.stock <= 0;

  async function handleWishlist(e) {
    e.stopPropagation();
    if (!user) {
      showToast('Please sign in to save items to your wishlist', 'info');
      navigate('/login');
      return;
    }
    try {
      await toggleWishlist(product.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddCart(e) {
    e.stopPropagation();
    if (!user) {
      showToast('Please sign in to add items to your cart', 'info');
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      await addToCart(product.id, 1);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      onClick={() => onSelect?.(product)}
      className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md hover:border-indigo-200 transition-all flex flex-col cursor-pointer"
    >
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <img
          src={product.image_url}
          alt={product.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-white/90 backdrop-blur text-slate-800 shadow-xs">
          {product.category}
        </span>
        <button
          onClick={handleWishlist}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur shadow-xs transition-colors cursor-pointer ${
            isWishlisted
              ? 'bg-rose-500 text-white'
              : 'bg-white/90 text-slate-600 hover:text-rose-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {outOfStock && (
          <div className="absolute inset-0 bg-slate-900/50 flex items-center justify-center">
            <span className="px-3 py-1 rounded-full bg-white text-slate-900 text-xs font-bold uppercase tracking-wide">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2 mb-1">
          <h3 className="font-semibold text-slate-900 line-clamp-1 group-hover:text-indigo-600 transition-colors">
            {product.name}
          </h3>
        </div>
        <p className="text-xs text-slate-500 line-clamp-2 mb-3 flex-1">
          {product.description}
        </p>

        <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
          <span>Seller: {product.seller_name || 'Verified'}</span>
          <span className={product.stock > 0 ? 'text-emerald-600 font-medium' : 'text-rose-600'}>
            {product.stock > 0 ? `${product.stock} in stock` : 'Unavailable'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <span className="text-lg font-extrabold text-slate-900">
            {formatINR(product.price)}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.(product);
              }}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Quick view"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={outOfStock || busy}
              onClick={handleAddCart}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              {busy ? 'Adding...' : 'Add'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

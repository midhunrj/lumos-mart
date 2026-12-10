import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ShoppingCart, Heart, PackageCheck, User } from 'lucide-react';
import { formatINR } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

export default function ProductModal({ product, onClose }) {
  const { user } = useAuth();
  const { addToCart, toggleWishlist, wishlistIds, showToast } = useStore();
  const navigate = useNavigate();
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);

  if (!product) return null;
  const isWishlisted = wishlistIds.has(product.id);

  async function handleAdd() {
    if (!user) {
      showToast('Please sign in to add items to your cart', 'info');
      onClose();
      navigate('/login');
      return;
    }
    setBusy(true);
    try {
      await addToCart(product.id, qty);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl grid md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bg-slate-100 aspect-square md:aspect-auto">
          <img
            src={product.image_url}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 mb-2">
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                {product.category}
              </span>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-xl font-bold text-slate-900 mb-2">{product.name}</h2>
            <p className="text-2xl font-extrabold text-indigo-600 mb-4">
              {formatINR(product.price)}
            </p>
            <p className="text-sm text-slate-600 leading-relaxed mb-4">
              {product.description}
            </p>

            <div className="space-y-1.5 text-xs text-slate-500 border-t border-slate-100 pt-3">
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5" />
                <span>Sold by: {product.seller_name || 'Verified Seller'}</span>
              </div>
              <div className="flex items-center gap-2">
                <PackageCheck className="w-3.5 h-3.5" />
                <span>
                  {product.stock > 0
                    ? `${product.stock} units ready to ship`
                    : 'Currently out of stock'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {product.stock > 0 && (
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700">Quantity</label>
                <input
                  type="number"
                  min={1}
                  max={product.stock}
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.max(1, Math.min(product.stock, Number(e.target.value) || 1)))
                  }
                  className="w-20 px-3 py-1.5 rounded-lg border border-slate-300 text-sm"
                />
              </div>
            )}

            <div className="flex gap-2">
              <button
                disabled={product.stock <= 0 || busy}
                onClick={handleAdd}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                <ShoppingCart className="w-4 h-4" />
                {busy ? 'Adding...' : 'Add to Cart'}
              </button>
              <button
                onClick={async () => {
                  if (!user) {
                    onClose();
                    navigate('/login');
                    return;
                  }
                  await toggleWishlist(product.id);
                }}
                className={`p-2.5 rounded-xl border transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'border-rose-200 bg-rose-50 text-rose-600'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                title="Toggle Wishlist"
              >
                <Heart className={`w-5 h-5 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

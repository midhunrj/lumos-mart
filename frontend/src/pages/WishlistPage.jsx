import { Link } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.jsx';
import { formatINR } from '../api/client.js';

export default function WishlistPage() {
  const { wishlist, toggleWishlist, addToCart, showToast } = useStore();

  async function handleMoveToCart(product) {
    try {
      await addToCart(product.id, 1);
      await toggleWishlist(product.id);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
          My Wishlist
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
        </p>
      </div>

      {wishlist.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Heart className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800 mb-1">Your wishlist is empty</p>
          <p className="text-sm text-slate-500 mb-5">
            Explore the storefront and tap the heart icon on products you love.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {wishlist.map(({ product }) => (
            <div
              key={product.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col"
            >
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full h-48 object-cover bg-slate-100"
              />
              <div className="p-4 flex-1 flex flex-col">
                <span className="text-xs font-semibold text-indigo-600 mb-1">
                  {product.category}
                </span>
                <h3 className="font-bold text-slate-900 mb-1 line-clamp-1">{product.name}</h3>
                <p className="text-lg font-extrabold text-slate-900 mb-4">
                  {formatINR(product.price)}
                </p>

                <div className="mt-auto flex gap-2">
                  <button
                    disabled={product.stock <= 0}
                    onClick={() => handleMoveToCart(product)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    {product.stock > 0 ? 'Move to Cart' : 'Out of Stock'}
                  </button>
                  <button
                    onClick={() => toggleWishlist(product.id)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Remove from wishlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

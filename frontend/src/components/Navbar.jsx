import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  Heart,
  ShoppingCart,
  Package,
  ShieldCheck,
  Store,
  PlusCircle,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useStore } from '../context/StoreContext.jsx';

const ROLE_BADGE_STYLES = {
  admin: 'bg-purple-100 text-purple-800 border-purple-200',
  sales: 'bg-amber-100 text-amber-800 border-amber-200',
  user: 'bg-sky-100 text-sky-800 border-sky-200',
};

export default function Navbar({ onOpenAddProduct }) {
  const { user, logout } = useAuth();
  const { cart, wishlist } = useStore();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const canSell = user && (user.role === 'admin' || user.role === 'sales');
  const isAdmin = user?.role === 'admin';

  function handleLogout() {
    logout();
    setMobileOpen(false);
    navigate('/');
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-50 text-indigo-700'
        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Lumos<span className="text-indigo-600">Mart</span>
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1">
          <NavLink to="/" end className={navLinkClass}>
            Storefront
          </NavLink>

          {user && (
            <>
              <NavLink to="/wishlist" className={navLinkClass}>
                <Heart className="w-4 h-4" />
                <span>Wishlist</span>
                {wishlist.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 text-xs rounded-full bg-rose-100 text-rose-700 font-semibold">
                    {wishlist.length}
                  </span>
                )}
              </NavLink>

              <NavLink to="/cart" className={navLinkClass}>
                <ShoppingCart className="w-4 h-4" />
                <span>Cart</span>
                {cart.totalItems > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 text-xs rounded-full bg-indigo-600 text-white font-semibold">
                    {cart.totalItems}
                  </span>
                )}
              </NavLink>

              <NavLink to="/orders" className={navLinkClass}>
                <Package className="w-4 h-4" />
                <span>My Orders</span>
              </NavLink>
            </>
          )}

          {canSell && (
            <NavLink to="/seller" className={navLinkClass}>
              <Store className="w-4 h-4" />
              <span>Seller Hub</span>
            </NavLink>
          )}

          {isAdmin && (
            <NavLink to="/admin" className={navLinkClass}>
              <ShieldCheck className="w-4 h-4" />
              <span>Admin</span>
            </NavLink>
          )}
        </nav>

        {/* Right Actions */}
        <div className="hidden md:flex items-center gap-3">
          {canSell && (
            <button
              onClick={onOpenAddProduct}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              Add Product
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2.5 pl-2 border-l border-slate-200">
              <div className="text-right leading-tight">
                <p className="text-sm font-semibold text-slate-900 max-w-[140px] truncate">
                  {user.name}
                </p>
                <span
                  className={`inline-block text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border ${
                    ROLE_BADGE_STYLES[user.role] || ROLE_BADGE_STYLES.user
                  }`}
                >
                  {user.role === 'sales' ? 'Sales Person' : user.role}
                </span>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-sm"
              >
                Create Account
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          {user && (
            <Link
              to="/cart"
              className="relative p-2 rounded-lg text-slate-700 hover:bg-slate-100"
              aria-label="Cart"
            >
              <ShoppingCart className="w-5 h-5" />
              {cart.totalItems > 0 && (
                <span className="absolute -top-0.5 -right-0.5 px-1.5 py-0.2 text-[11px] rounded-full bg-indigo-600 text-white font-bold">
                  {cart.totalItems}
                </span>
              )}
            </Link>
          )}
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
            Storefront
          </NavLink>
          {user ? (
            <>
              <NavLink
                to="/wishlist"
                className={navLinkClass}
                onClick={() => setMobileOpen(false)}
              >
                <Heart className="w-4 h-4" />
                Wishlist ({wishlist.length})
              </NavLink>
              <NavLink to="/cart" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                <ShoppingCart className="w-4 h-4" />
                Cart ({cart.totalItems})
              </NavLink>
              <NavLink to="/orders" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                <Package className="w-4 h-4" />
                My Orders
              </NavLink>
              {canSell && (
                <>
                  <NavLink
                    to="/seller"
                    className={navLinkClass}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Store className="w-4 h-4" />
                    Seller Hub
                  </NavLink>
                  <button
                    onClick={() => {
                      setMobileOpen(false);
                      onOpenAddProduct();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white"
                  >
                    <PlusCircle className="w-4 h-4" />
                    Add Product
                  </button>
                </>
              )}
              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={navLinkClass}
                  onClick={() => setMobileOpen(false)}
                >
                  <ShieldCheck className="w-4 h-4" />
                  Admin Dashboard
                </NavLink>
              )}
              <div className="pt-2 mt-2 border-t border-slate-200 flex items-center justify-between">
                <div className="text-sm">
                  <span className="font-semibold text-slate-900">{user.name}</span>{' '}
                  <span className="text-xs uppercase text-indigo-600 font-bold">({user.role})</span>
                </div>
                <button
                  onClick={handleLogout}
                  className="text-sm font-semibold text-rose-600 px-2 py-1"
                >
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <div className="flex gap-2 pt-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-lg border border-slate-200 text-sm font-semibold"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}

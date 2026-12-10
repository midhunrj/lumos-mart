import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, CheckCircle2 } from 'lucide-react';
import { apiFetch, formatINR } from '../api/client.js';

const STATUS_BADGES = {
  pending: 'bg-slate-100 text-slate-700',
  paid: 'bg-emerald-100 text-emerald-800',
  processing: 'bg-amber-100 text-amber-800',
  shipped: 'bg-sky-100 text-sky-800',
  delivered: 'bg-indigo-100 text-indigo-800',
  cancelled: 'bg-rose-100 text-rose-800',
};

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/orders/my-orders')
      .then((data) => setOrders(data.orders || []))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
          <Package className="w-6 h-6 text-indigo-600" />
          My Order History
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Track payments, shipping details, and fulfillment status
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-40 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Package className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-semibold text-slate-800 mb-1">No orders placed yet</p>
          <p className="text-sm text-slate-500 mb-5">
            Once you complete checkout, your verified orders will appear here.
          </p>
          <Link
            to="/"
            className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => (
            <div
              key={order.id}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs"
            >
              <div className="bg-slate-50 px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="flex flex-wrap items-center gap-4">
                  <div>
                    <span className="text-xs text-slate-500 block">Order ID</span>
                    <span className="font-bold text-slate-900">#{order.id}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Placed On</span>
                    <span className="font-medium text-slate-800">
                      {new Date(order.created_at).toLocaleDateString('en-IN', {
                        dateStyle: 'medium',
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Razorpay Payment ID</span>
                    <span className="font-mono text-xs text-slate-700">
                      {order.razorpay_payment_id}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${
                      STATUS_BADGES[order.status] || STATUS_BADGES.paid
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-lg font-extrabold text-slate-900">
                    {formatINR(order.total_amount)}
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-3">
                {order.items.map((item) => (
                  <div key={item.id} className="flex items-center gap-4">
                    <img
                      src={item.product_image}
                      alt={item.product_name}
                      className="w-14 h-14 rounded-xl object-cover bg-slate-100"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-slate-900 truncate">{item.product_name}</p>
                      <p className="text-xs text-slate-500">
                        Qty: {item.quantity} × {formatINR(item.unit_price)}
                      </p>
                    </div>
                    <p className="font-bold text-slate-900">{formatINR(item.subtotal)}</p>
                  </div>
                ))}

                {order.shipping_address && (
                  <div className="pt-3 mt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      Delivering to: <strong>{order.shipping_address.fullName}</strong>,{' '}
                      {order.shipping_address.street}, {order.shipping_address.city},{' '}
                      {order.shipping_address.state} - {order.shipping_address.pincode} (
                      {order.shipping_address.phone})
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

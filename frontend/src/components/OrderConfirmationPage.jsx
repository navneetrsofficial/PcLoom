import React from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Package,
  MapPin,
  Receipt,
  ArrowLeft,
  Calendar,
  CreditCard
} from 'lucide-react';
import { getComponentImage } from '../utils/hardwareImages';
import './OrderConfirmationPage.css';

export default function OrderConfirmationPage({
  order = null,
  loading = false,
  error = null,
  onContinueBuilding = () => {},
  onViewOrders = () => {}
}) {
  if (loading) {
    return (
      <div className="order-confirm-root">
        <div className="confirm-info-card">
          <p className="confirm-subtitle">Loading verified order details...</p>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="order-confirm-root">
        <div className="confirm-info-card">
          <p className="confirm-subtitle">
            {error || 'Sign in or select an order from your Profile Order History to view confirmation details.'}
          </p>
          <div className="confirm-bottom-actions" style={{ marginTop: 14 }}>
            <button type="button" className="btn-continue-building" onClick={onContinueBuilding}>
              <ArrowLeft size={16} />
              <span>Back to PC Configurator</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const formattedDate = order.paid_at || order.created_at
    ? new Date(order.paid_at || order.created_at).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : 'Just now';

  const items = Array.isArray(order.items) ? order.items : [];

  return (
    <div className="order-confirm-root">
      {/* Mandatory Prominent Demo Order Disclaimer */}
      <div className="demo-disclaimer-banner" role="alert">
        <FlaskConical size={20} className="disclaimer-icon" />
        <span>
          DEMO ORDER — Braintree Sandbox (PayPal). No real payment was collected and no physical products will be shipped.
        </span>
      </div>

      {/* Confirmation Hero Card */}
      <section className="confirm-hero-card">
        <div className="confirm-check-circle">
          <CheckCircle2 size={36} />
        </div>
        <div className="confirm-hero-copy">
          <span className="confirm-eyebrow">Payment Verified & Confirmed</span>
          <h1 className="confirm-title">Order {order.order_number}</h1>
          <p className="confirm-subtitle">
            Thank you, <strong>{order.customer_name}</strong>. Your simulated order payment was verified server-side with Braintree Sandbox.
          </p>
        </div>

        <div className="confirm-status-badges">
          <span className="status-badge-paid">Order: {order.order_status}</span>
          <span className="status-badge-captured">Payment: {order.payment_status}</span>
        </div>
      </section>

      {/* Metadata & Delivery Cards */}
      <div className="confirm-meta-grid">
        <div className="confirm-info-card">
          <div className="confirm-card-title">
            <Receipt size={16} />
            <h3>Payment & Transaction Reference</h3>
          </div>
          <div className="confirm-kv-list">
            <div className="kv-row">
              <span>PcLoom Order Number</span>
              <strong>{order.order_number}</strong>
            </div>
            <div className="kv-row">
              <span>Payment Status</span>
              <strong className="text-emerald">{order.payment_status}</strong>
            </div>
            {order.braintree_transaction_id && (
              <div className="kv-row">
                <span>Braintree Transaction ID</span>
                <strong className="mono-text">{order.braintree_transaction_id}</strong>
              </div>
            )}
            {(order.card_type || order.card_last4) && (
              <div className="kv-row">
                <span>Payment Method (Sandbox)</span>
                <strong>
                  {order.card_type || 'Card'}
                  {order.card_last4 ? ` •••• ${order.card_last4}` : ''}
                </strong>
              </div>
            )}
            {order.gateway_charge_amount && Number(order.gateway_charge_amount) > 0 && (
              <div className="kv-row">
                <span>Gateway Sandbox Charge</span>
                <strong>
                  {order.gateway_charge_currency || 'USD'} {Number(order.gateway_charge_amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </strong>
              </div>
            )}
            <div className="kv-row">
              <span>
                <Calendar size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                Order Date
              </span>
              <strong>{formattedDate}</strong>
            </div>
          </div>
        </div>

        <div className="confirm-info-card">
          <div className="confirm-card-title">
            <MapPin size={16} />
            <h3>Customer & Delivery Information</h3>
          </div>
          <div className="confirm-kv-list">
            <div className="kv-row">
              <span>Recipient</span>
              <strong>{order.customer_name}</strong>
            </div>
            <div className="kv-row">
              <span>Email</span>
              <strong>{order.email}</strong>
            </div>
            <div className="kv-row">
              <span>Phone</span>
              <strong>{order.phone}</strong>
            </div>
            <div className="kv-row kv-address">
              <span>Delivery Address</span>
              <strong>
                {order.address_line}, {order.city}, {order.state} — {order.postal_code}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Purchased Components Breakdown */}
      <section className="confirm-items-card">
        <div className="confirm-card-title">
          <Package size={16} />
          <h3>Purchased Components ({items.length})</h3>
        </div>

        <div className="confirm-items-table">
          {items.map((item) => {
            const unitPrice = Math.round(Number(item.unit_price_snapshot || 0));
            const lineTotal = Math.round(Number(item.line_total || 0));
            const thumb = getComponentImage(item.category_snapshot, { id: item.product_id, name: item.product_name_snapshot });

            return (
              <div key={item.id || item.product_id} className="confirm-item-row">
                <img src={thumb} alt={item.product_name_snapshot} className="confirm-item-thumb" />
                <div className="confirm-item-details">
                  <span className="confirm-item-cat">{item.category_snapshot}</span>
                  <span className="confirm-item-name">{item.product_name_snapshot}</span>
                </div>
                <div className="confirm-item-qty">Qty: {item.quantity}</div>
                <div className="confirm-item-unit">₹ {unitPrice.toLocaleString('en-IN')} / unit</div>
                <div className="confirm-item-line">₹ {lineTotal.toLocaleString('en-IN')}</div>
              </div>
            );
          })}
        </div>

        <div className="confirm-total-footer">
          <div className="confirm-total-line">
            <span>
              <CreditCard size={15} />
              <span>Final Total Paid ({order.currency || 'INR'})</span>
            </span>
            <strong>₹ {Math.round(Number(order.total_amount || 0)).toLocaleString('en-IN')}</strong>
          </div>
        </div>
      </section>

      <div className="confirm-bottom-actions">
        <button type="button" className="btn-continue-building" onClick={onContinueBuilding}>
          <ArrowLeft size={16} />
          <span>Back to PC Configurator</span>
        </button>
        <button type="button" className="btn-view-orders-secondary" onClick={onViewOrders}>
          <Package size={16} />
          <span>View Order History</span>
        </button>
      </div>
    </div>
  );
}

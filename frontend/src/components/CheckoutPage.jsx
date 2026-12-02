import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  CreditCard,
  MapPin,
  Phone,
  Mail,
  User,
  RefreshCw,
  Cpu,
  FlaskConical,
  XCircle
} from 'lucide-react';
import {
  AuthExpiredError,
  createCheckoutOrder,
  fetchBraintreeClientToken,
  verifyOrderPayment
} from '../services/api';
import { getProductInrPrice } from '../utils/pricing';
import { getComponentImage } from '../utils/hardwareImages';
import { createBraintreeDropin, requestBraintreePaymentNonce } from '../utils/braintree';
import './CheckoutPage.css';

const CATEGORY_LABELS = {
  cpu: 'CPU',
  gpu: 'GPU',
  motherboard: 'Motherboard',
  ram: 'RAM',
  storage: 'Storage',
  psu: 'PSU',
  cooler: 'Cooler',
  case: 'Case'
};

export default function CheckoutPage({
  build = {},
  currentUser = null,
  onBackToBuilder = () => {},
  onAuthRequired = () => {},
  onOrderConfirmed = () => {},
  showNotification = () => {}
}) {
  // Flatten equipped components from active build
  const cartItems = useMemo(() => {
    const list = [];
    const categories = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'cooler', 'case'];
    categories.forEach((cat) => {
      const val = build[cat];
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach((item) => {
          if (item && item.id) {
            list.push({ ...item, category: cat, quantity: item.quantity || 1 });
          }
        });
      } else if (val.id) {
        list.push({ ...val, category: cat, quantity: val.quantity || 1 });
      }
    });
    return list;
  }, [build]);

  // Display-only totals (authoritative INR & USD totals are computed strictly on backend)
  const displaySubtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      return sum + getProductInrPrice(item) * (item.quantity || 1);
    }, 0);
  }, [cartItems]);

  const displayUsdSubtotal = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      const usd = Number(item.price || 0);
      return sum + (Number.isNaN(usd) ? 0 : usd) * (item.quantity || 1);
    }, 0);
  }, [cartItems]);

  const itemsSignature = useMemo(() => {
    return cartItems.map((i) => `${i.id}:${i.quantity || 1}`).sort().join('|');
  }, [cartItems]);

  // Initialize form with authenticated user, saved delivery profile, or clean demo defaults
  const [formData, setFormData] = useState(() => {
    let saved = {};
    try {
      const raw = localStorage.getItem('pcloom_customer_profile');
      if (raw) saved = JSON.parse(raw);
    } catch {}
    const savedAddress = [saved.addressLine1, saved.addressLine2].filter(Boolean).join(', ');
    return {
      customer_name: currentUser?.name || saved.fullName || 'Demo PC Builder',
      email: currentUser?.email || saved.email || '',
      phone: saved.phone || '+91 98765 43210',
      address_line: savedAddress || 'Plot 42, Cyber Gateway Layout, Outer Ring Road',
      city: saved.city || 'Bengaluru',
      state: saved.state || 'Karnataka',
      postal_code: saved.pinCode || '560103'
    };
  });

  useEffect(() => {
    if (currentUser) {
      setFormData((prev) => ({
        ...prev,
        customer_name: currentUser.name || prev.customer_name || 'Demo PC Builder',
        email: currentUser.email || prev.email || ''
      }));
    }
  }, [currentUser]);

  const [fieldErrors, setFieldErrors] = useState({});
  const [globalError, setGlobalError] = useState(null);
  const [statusBanner, setStatusBanner] = useState(null);
  const [checkoutStage, setCheckoutStage] = useState('idle'); // 'idle' | 'creating_order' | 'tokenizing' | 'verifying' | 'failed' | 'cancelled'
  const [pendingSession, setPendingSession] = useState(null); // { order, braintree, itemsSignature }

  // Payment input mode: 'preset' (pre-filled Braintree Sandbox Visa 4111...1111) | 'dropin' (manual Braintree iframe)
  const [paymentMode, setPaymentMode] = useState('preset');
  const [copiedChip, setCopiedChip] = useState('');

  // Braintree Drop-in UI state
  const [clientToken, setClientToken] = useState(null);
  const [chargeCurrency, setChargeCurrency] = useState('USD');
  const [loadingGateway, setLoadingGateway] = useState(false);
  const [gatewayReady, setGatewayReady] = useState(false);
  const [gatewayError, setGatewayError] = useState(null);

  const dropinContainerRef = useRef(null);
  const dropinInstanceRef = useRef(null);
  const inFlightRef = useRef(false);

  const loadGatewayToken = useCallback(async () => {
    if (!currentUser) {
      setClientToken(null);
      setGatewayReady(false);
      setGatewayError(null);
      return;
    }

    setLoadingGateway(true);
    setGatewayError(null);
    setGatewayReady(false);
    try {
      const res = await fetchBraintreeClientToken();
      setClientToken(res.client_token);
      if (res.charge_currency) {
        setChargeCurrency(res.charge_currency);
      }
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        setGatewayError(err.message);
        onAuthRequired();
        return;
      }
      setGatewayError(err.message || 'Unable to connect to Braintree Sandbox.');
    } finally {
      setLoadingGateway(false);
    }
  }, [currentUser, onAuthRequired]);

  useEffect(() => {
    loadGatewayToken();
  }, [loadGatewayToken]);

  // Mount Braintree Web Drop-in into container whenever clientToken is available
  useEffect(() => {
    if (!clientToken || !dropinContainerRef.current) return undefined;

    let cancelled = false;
    let mountedInstance = null;
    dropinContainerRef.current.innerHTML = '';

    createBraintreeDropin({
      clientToken,
      container: dropinContainerRef.current
    })
      .then((instance) => {
        if (cancelled) {
          instance.teardown().catch(() => {});
          return;
        }
        mountedInstance = instance;
        dropinInstanceRef.current = instance;
        setGatewayReady(true);
        setGatewayError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setGatewayReady(false);
          setGatewayError(err.message || 'Unable to mount Braintree payment fields.');
        }
      });

    return () => {
      cancelled = true;
      setGatewayReady(false);
      if (mountedInstance) {
        dropinInstanceRef.current = null;
        mountedInstance.teardown().catch(() => {});
      }
    };
  }, [clientToken]);

  const handleFieldChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: null }));
    }
    if (globalError) setGlobalError(null);
  };

  const validateForm = () => {
    const errors = {};
    const name = formData.customer_name.trim();
    const email = formData.email.trim();
    const phoneDigits = formData.phone.replace(/\D/g, '');
    const addr = formData.address_line.trim();
    const city = formData.city.trim();
    const stateVal = formData.state.trim();
    const postal = formData.postal_code.trim();

    if (name.length < 2) errors.customer_name = 'Full name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Please enter a valid email address.';
    if (phoneDigits.length < 7 || phoneDigits.length > 15) {
      errors.phone = 'Enter a valid phone number (7 to 15 digits).';
    }
    if (addr.length < 5) errors.address_line = 'Delivery address must be at least 5 characters.';
    if (city.length < 2) errors.city = 'City is required.';
    if (stateVal.length < 2) errors.state = 'State is required.';
    if (!/^[A-Za-z0-9\-\s]{4,10}$/.test(postal)) {
      errors.postal_code = 'Enter a valid postal code (4–10 characters).';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePayNow = async (e) => {
    if (e) e.preventDefault();
    if (inFlightRef.current) return;

    if (!currentUser) {
      showNotification('Please sign in first to place a demo order.');
      onAuthRequired();
      return;
    }

    if (cartItems.length === 0) {
      setGlobalError('Your build is empty. Add components before proceeding to checkout.');
      return;
    }

    if (!validateForm()) {
      setGlobalError('Please correct the highlighted delivery details.');
      return;
    }

    if (paymentMode === 'dropin' && (!dropinInstanceRef.current || !gatewayReady)) {
      setGlobalError('Braintree card form is still loading or unavailable. Switch to Pre-filled Visa or retry.');
      return;
    }

    inFlightRef.current = true;
    setGlobalError(null);
    setStatusBanner(null);

    try {
      // 1. Obtain Braintree payment nonce (from Drop-in iframe or official Sandbox test Visa nonce)
      setCheckoutStage('tokenizing');
      const paymentPayload =
        paymentMode === 'preset'
          ? { nonce: 'fake-valid-visa-nonce' }
          : await requestBraintreePaymentNonce(dropinInstanceRef.current);

      // 2. Initialize or reuse PENDING local order for current build items
      let activeSession = pendingSession;
      if (
        !activeSession ||
        activeSession.itemsSignature !== itemsSignature ||
        activeSession.order?.order_status === 'PAID'
      ) {
        setCheckoutStage('creating_order');
        const payload = {
          customer_name: formData.customer_name.trim(),
          email: formData.email.trim(),
          phone: formData.phone.trim(),
          address_line: formData.address_line.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          postal_code: formData.postal_code.trim(),
          items: cartItems.map((item) => ({
            product_id: item.id,
            quantity: item.quantity || 1
          }))
        };
        const res = await createCheckoutOrder(payload);
        activeSession = {
          order: res.order,
          braintree: res.braintree,
          itemsSignature
        };
        setPendingSession(activeSession);
      }

      // 3. Submit payment_method_nonce to Django for server-computed sale & verification
      setCheckoutStage('verifying');
      const verifyRes = await verifyOrderPayment({
        order_id: activeSession.order.id,
        payment_method_nonce: paymentPayload.nonce,
        outcome: 'verify'
      });

      if (verifyRes?.verified && verifyRes?.order?.order_status === 'PAID') {
        inFlightRef.current = false;
        setCheckoutStage('idle');
        setPendingSession(null);
        showNotification(`Demo order ${verifyRes.order.order_number} confirmed!`);
        onOrderConfirmed(verifyRes.order);
      } else {
        throw new Error('Transaction could not be confirmed by Braintree Sandbox.');
      }
    } catch (err) {
      inFlightRef.current = false;
      if (err instanceof AuthExpiredError) {
        setCheckoutStage('idle');
        setGlobalError(err.message);
        onAuthRequired();
        return;
      }

      if (err.data && typeof err.data === 'object') {
        const mappedFields = {};
        ['customer_name', 'email', 'phone', 'address_line', 'city', 'state', 'postal_code'].forEach((k) => {
          if (err.data[k]) {
            mappedFields[k] = Array.isArray(err.data[k]) ? err.data[k][0] : String(err.data[k]);
          }
        });
        if (Object.keys(mappedFields).length > 0) {
          setFieldErrors((prev) => ({ ...prev, ...mappedFields }));
        }
      }

      const updatedOrder = err.data?.order || pendingSession?.order || null;
      if (updatedOrder) {
        setPendingSession((prev) => ({
          ...(prev || { itemsSignature }),
          order: updatedOrder
        }));
      }

      if (dropinInstanceRef.current?.clearSelectedPaymentMethod) {
        try {
          dropinInstanceRef.current.clearSelectedPaymentMethod();
        } catch {}
      }

      setCheckoutStage('failed');
      setStatusBanner({
        type: 'error',
        title: updatedOrder
          ? `Payment Declined — Order ${updatedOrder.order_number} Not Paid`
          : 'Payment Did Not Complete',
        message: `${err.message || 'Sandbox payment failed.'} You can edit your card details and retry safely.`
      });
    }
  };

  const handleCancelPendingOrder = async () => {
    if (!pendingSession?.order?.id || inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const cancelRes = await verifyOrderPayment({
        order_id: pendingSession.order.id,
        outcome: 'cancelled',
        failure_reason: 'Customer cancelled checkout before payment completion.'
      });
      if (cancelRes?.order) {
        setPendingSession((prev) => ({ ...prev, order: cancelRes.order }));
      }
      setCheckoutStage('cancelled');
      setStatusBanner({
        type: 'warning',
        title: `Order ${pendingSession.order.order_number} Cancelled`,
        message: 'Checkout was cancelled cleanly. You can submit payment anytime to retry.'
      });
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthRequired();
        return;
      }
      setGlobalError(err.message || 'Unable to cancel pending order.');
    } finally {
      inFlightRef.current = false;
    }
  };

  const isBusy =
    checkoutStage === 'creating_order' ||
    checkoutStage === 'tokenizing' ||
    checkoutStage === 'verifying';

  const effectiveInrTotal = pendingSession?.order?.total_amount
    ? Math.round(Number(pendingSession.order.total_amount))
    : displaySubtotal;

  const effectiveGatewayAmount = pendingSession?.order?.gateway_charge_amount
    ? Number(pendingSession.order.gateway_charge_amount)
    : chargeCurrency === 'USD'
      ? displayUsdSubtotal
      : displaySubtotal;

  return (
    <div className="checkout-page-root">
      {/* Top Bar */}
      <div className="checkout-top-header">
        <button
          type="button"
          className="checkout-back-btn"
          onClick={onBackToBuilder}
          disabled={isBusy}
        >
          <ArrowLeft size={16} />
          <span>Back to Configurator</span>
        </button>

        <div className="demo-mode-pill" title="Braintree Sandbox Only (PayPal)">
          <FlaskConical size={14} />
          <span>DEMO — BRAINTREE SANDBOX (PAYPAL)</span>
        </div>
      </div>

      {/* Main Heading & Notice */}
      <div className="checkout-hero-strip">
        <h1 className="checkout-title">Secure Demo Checkout</h1>
        <p className="checkout-subtitle">
          Verify your delivery details and complete simulated payment via the official Braintree Sandbox Drop-in UI. No real money is collected and no physical products will be shipped.
        </p>
      </div>

      {!currentUser && (
        <div className="checkout-auth-gate">
          <div className="auth-gate-left">
            <Lock size={20} className="gate-icon" />
            <div>
              <h3>Sign In Required for Checkout</h3>
              <p>Your build components are preserved. Sign in to load the payment form and create a verified demo order.</p>
            </div>
          </div>
          <button type="button" className="btn-gate-signin" onClick={onAuthRequired}>
            Sign In / Register
          </button>
        </div>
      )}

      {statusBanner && (
        <div className={`checkout-status-banner banner-${statusBanner.type}`}>
          <AlertTriangle size={18} className="banner-icon" />
          <div className="banner-copy">
            <strong>{statusBanner.title}</strong>
            <p>{statusBanner.message}</p>
          </div>
        </div>
      )}

      {globalError && (
        <div className="checkout-status-banner banner-error">
          <AlertTriangle size={18} className="banner-icon" />
          <div className="banner-copy">
            <strong>Checkout Notice</strong>
            <p>{globalError}</p>
          </div>
        </div>
      )}

      <div className="checkout-grid-layout">
        {/* Left: Delivery Details + Braintree Drop-in Form */}
        <form className="checkout-form-card" onSubmit={handlePayNow} noValidate>
          <div className="checkout-card-header">
            <MapPin size={18} className="card-header-icon" />
            <div>
              <h2>Customer & Delivery Information</h2>
              <p>Stored against your PcLoom demo order record</p>
            </div>
          </div>

          <div className="checkout-form-grid">
            <div className="form-field-group full-width">
              <label htmlFor="chk-name">
                <User size={13} />
                <span>Full Name *</span>
              </label>
              <input
                id="chk-name"
                type="text"
                value={formData.customer_name}
                onChange={(e) => handleFieldChange('customer_name', e.target.value)}
                placeholder="e.g. Navneet Sharma"
                disabled={isBusy}
                className={fieldErrors.customer_name ? 'input-invalid' : ''}
              />
              {fieldErrors.customer_name && (
                <span className="field-error-text">{fieldErrors.customer_name}</span>
              )}
            </div>

            <div className="form-field-group">
              <label htmlFor="chk-email">
                <Mail size={13} />
                <span>Email Address *</span>
              </label>
              <input
                id="chk-email"
                type="email"
                value={formData.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="you@example.com"
                disabled={isBusy}
                className={fieldErrors.email ? 'input-invalid' : ''}
              />
              {fieldErrors.email && <span className="field-error-text">{fieldErrors.email}</span>}
            </div>

            <div className="form-field-group">
              <label htmlFor="chk-phone">
                <Phone size={13} />
                <span>Phone Number *</span>
              </label>
              <input
                id="chk-phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                placeholder="+91 98765 43210"
                disabled={isBusy}
                className={fieldErrors.phone ? 'input-invalid' : ''}
              />
              {fieldErrors.phone && <span className="field-error-text">{fieldErrors.phone}</span>}
            </div>

            <div className="form-field-group full-width">
              <label htmlFor="chk-address">Delivery Address *</label>
              <input
                id="chk-address"
                type="text"
                value={formData.address_line}
                onChange={(e) => handleFieldChange('address_line', e.target.value)}
                placeholder="Street, Apartment, Floor, Landmark"
                disabled={isBusy}
                className={fieldErrors.address_line ? 'input-invalid' : ''}
              />
              {fieldErrors.address_line && (
                <span className="field-error-text">{fieldErrors.address_line}</span>
              )}
            </div>

            <div className="form-field-group">
              <label htmlFor="chk-city">City *</label>
              <input
                id="chk-city"
                type="text"
                value={formData.city}
                onChange={(e) => handleFieldChange('city', e.target.value)}
                placeholder="Bengaluru"
                disabled={isBusy}
                className={fieldErrors.city ? 'input-invalid' : ''}
              />
              {fieldErrors.city && <span className="field-error-text">{fieldErrors.city}</span>}
            </div>

            <div className="form-field-group">
              <label htmlFor="chk-state">State *</label>
              <input
                id="chk-state"
                type="text"
                value={formData.state}
                onChange={(e) => handleFieldChange('state', e.target.value)}
                placeholder="Karnataka"
                disabled={isBusy}
                className={fieldErrors.state ? 'input-invalid' : ''}
              />
              {fieldErrors.state && <span className="field-error-text">{fieldErrors.state}</span>}
            </div>

            <div className="form-field-group">
              <label htmlFor="chk-postal">Postal Code *</label>
              <input
                id="chk-postal"
                type="text"
                value={formData.postal_code}
                onChange={(e) => handleFieldChange('postal_code', e.target.value)}
                placeholder="560103"
                disabled={isBusy}
                className={fieldErrors.postal_code ? 'input-invalid' : ''}
              />
              {fieldErrors.postal_code && (
                <span className="field-error-text">{fieldErrors.postal_code}</span>
              )}
            </div>
          </div>

          {/* Braintree Sandbox Payment Method */}
          <div className="braintree-dropin-section">
            <div className="checkout-card-header" style={{ paddingTop: 4 }}>
              <CreditCard size={18} className="card-header-icon" />
              <div>
                <h2>Braintree Sandbox Payment Method</h2>
                <p>Processed via official Braintree (PayPal) Sandbox servers — zero real money</p>
              </div>
            </div>

            {!currentUser ? (
              <div className="braintree-placeholder-box">
                <Lock size={16} />
                <span>Sign in above to enable Braintree Sandbox checkout.</span>
              </div>
            ) : loadingGateway ? (
              <div className="braintree-placeholder-box">
                <Loader2 size={16} className="spin-icon" />
                <span>Connecting to Braintree Sandbox...</span>
              </div>
            ) : gatewayError ? (
              <div className="braintree-error-box">
                <div className="braintree-error-text">
                  <AlertTriangle size={16} />
                  <span>{gatewayError}</span>
                </div>
                <button
                  type="button"
                  className="btn-retry-gateway"
                  onClick={loadGatewayToken}
                >
                  <RefreshCw size={13} />
                  <span>Retry Gateway Connection</span>
                </button>
              </div>
            ) : (
              <>
                <div className="payment-mode-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMode === 'preset'}
                    className={`payment-mode-tab ${paymentMode === 'preset' ? 'tab-active' : ''}`}
                    onClick={() => setPaymentMode('preset')}
                    disabled={isBusy}
                  >
                    <span>Pre-filled Test Visa (Instant)</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={paymentMode === 'dropin'}
                    className={`payment-mode-tab ${paymentMode === 'dropin' ? 'tab-active' : ''}`}
                    onClick={() => setPaymentMode('dropin')}
                    disabled={isBusy}
                  >
                    <span>Manual Braintree Card Form</span>
                  </button>
                </div>

                {paymentMode === 'preset' && (
                  <div className="prefilled-card-preview">
                    <div className="prefilled-card-top">
                      <span className="prefilled-badge">VISA SANDBOX • AUTO-FILLED</span>
                      <span className="prefilled-status">Ready to Pay</span>
                    </div>
                    <div className="prefilled-card-grid">
                      <div className="prefilled-field full-span">
                        <label>Card Number</label>
                        <input type="text" readOnly value="4111  1111  1111  1111" />
                      </div>
                      <div className="prefilled-field">
                        <label>Expiration</label>
                        <input type="text" readOnly value="12 / 28" />
                      </div>
                      <div className="prefilled-field">
                        <label>CVV</label>
                        <input type="text" readOnly value="123" />
                      </div>
                    </div>
                    <p className="prefilled-card-note">
                      Uses Braintree&apos;s official <code>fake-valid-visa-nonce</code> against <code>sandbox.braintreegateway.com</code>. No manual typing required.
                    </p>
                  </div>
                )}
              </>
            )}

            <div
              ref={dropinContainerRef}
              className={`braintree-dropin-mount ${currentUser && !gatewayError && paymentMode === 'dropin' ? 'mount-visible' : 'mount-hidden'}`}
            />
          </div>

          <div className="test-mode-tip-box">
            <ShieldCheck size={16} className="tip-icon" />
            <div>
              <p>
                <strong>Braintree Sandbox Test Card:</strong> Click to copy if entering manually in Braintree Drop-in (browsers restrict auto-filling inside cross-origin payment iframes):
              </p>
              <div className="copy-chips-row">
                {[
                  { label: 'Card: 4111 1111 1111 1111', val: '4111111111111111' },
                  { label: 'Exp: 12/28', val: '12/28' },
                  { label: 'CVV: 123', val: '123' }
                ].map((chip) => (
                  <button
                    key={chip.val}
                    type="button"
                    className="copy-chip-btn"
                    onClick={() => {
                      navigator.clipboard?.writeText(chip.val);
                      setCopiedChip(chip.val);
                      window.setTimeout(() => setCopiedChip(''), 1400);
                    }}
                  >
                    {copiedChip === chip.val ? 'Copied!' : chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </form>

        {/* Right: Order Summary & Pay Action */}
        <aside className="checkout-summary-card">
          <div className="checkout-card-header">
            <CreditCard size={18} className="card-header-icon" />
            <div>
              <h2>Order Summary ({cartItems.length})</h2>
              <p>Authoritative INR & Sandbox USD pricing verified on backend</p>
            </div>
          </div>

          {cartItems.length === 0 ? (
            <div className="checkout-empty-items">
              <Cpu size={28} />
              <p>No components selected in your build.</p>
            </div>
          ) : (
            <div className="checkout-items-list">
              {cartItems.map((item, idx) => {
                const unitInr = getProductInrPrice(item);
                const qty = item.quantity || 1;
                const lineTotal = unitInr * qty;
                const imgSrc = getComponentImage(item.category, item);

                return (
                  <div key={`${item.id}-${idx}`} className="checkout-item-row">
                    <img src={imgSrc} alt={item.name} className="checkout-item-thumb" />
                    <div className="checkout-item-info">
                      <span className="checkout-item-cat">
                        {CATEGORY_LABELS[item.category] || item.category.toUpperCase()}
                      </span>
                      <span className="checkout-item-name" title={item.name}>
                        {item.name}
                      </span>
                      <span className="checkout-item-meta">
                        ₹ {unitInr.toLocaleString('en-IN')} × {qty}
                      </span>
                    </div>
                    <span className="checkout-item-total">
                      ₹ {lineTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="checkout-totals-breakdown">
            <div className="breakdown-row">
              <span>Subtotal (INR)</span>
              <span>₹ {displaySubtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="breakdown-row">
              <span>Shipping & Physical Fulfilment</span>
              <span>₹ 0 (Demo Only)</span>
            </div>
            <div className="breakdown-row breakdown-grand">
              <span>Final Order Total</span>
              <span>₹ {effectiveInrTotal.toLocaleString('en-IN')}</span>
            </div>
            {chargeCurrency === 'USD' && (
              <div className="breakdown-row" style={{ fontSize: '0.78rem' }}>
                <span>Braintree Sandbox Charge (USD)</span>
                <strong>
                  $ {effectiveGatewayAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD
                </strong>
              </div>
            )}
          </div>

          {pendingSession?.order && (
            <div className="pending-order-chip">
              <span>Order Ref: <strong>{pendingSession.order.order_number}</strong></span>
              <span>Status: <strong>{pendingSession.order.order_status}</strong></span>
            </div>
          )}

          <button
            type="button"
            className="checkout-pay-btn"
            onClick={handlePayNow}
            disabled={
              isBusy ||
              cartItems.length === 0 ||
              !currentUser ||
              Boolean(gatewayError) ||
              loadingGateway ||
              (paymentMode === 'dropin' && !gatewayReady)
            }
          >
            {checkoutStage === 'tokenizing' && (
              <>
                <Loader2 size={17} className="spin-icon" />
                <span>Securing Card Nonce...</span>
              </>
            )}
            {checkoutStage === 'creating_order' && (
              <>
                <Loader2 size={17} className="spin-icon" />
                <span>Creating Authoritative Order...</span>
              </>
            )}
            {checkoutStage === 'verifying' && (
              <>
                <Loader2 size={17} className="spin-icon" />
                <span>Settling via Braintree Sandbox...</span>
              </>
            )}
            {(checkoutStage === 'failed' || checkoutStage === 'cancelled') && (
              <>
                <RefreshCw size={16} />
                <span>
                  Retry Payment • ₹ {effectiveInrTotal.toLocaleString('en-IN')}
                </span>
              </>
            )}
            {checkoutStage === 'idle' && (
              <>
                <Lock size={16} />
                <span>Pay ₹ {effectiveInrTotal.toLocaleString('en-IN')} (Sandbox)</span>
              </>
            )}
          </button>

          {pendingSession?.order && pendingSession.order.order_status === 'PENDING' && (
            <button
              type="button"
              className="checkout-cancel-link"
              onClick={handleCancelPendingOrder}
              disabled={isBusy}
            >
              <XCircle size={13} />
              <span>Cancel Pending Order</span>
            </button>
          )}

          <p className="checkout-security-caption">
            <CheckCircle2 size={13} />
            <span>Order is only confirmed after server-side Braintree verification</span>
          </p>
        </aside>
      </div>
    </div>
  );
}

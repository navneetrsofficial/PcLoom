import React, { useState, useEffect, useCallback } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  Home,
  Briefcase,
  CheckCircle2,
  Bookmark,
  Package,
  CreditCard,
  Sliders,
  Shield,
  Save,
  ArrowRight,
  ArrowLeft,
  Clock,
  Sparkles,
  FileText,
  Cpu,
  Tv,
  Loader2,
  AlertTriangle,
  RefreshCw,
  FlaskConical,
  Receipt,
  ChevronRight,
  Lock
} from 'lucide-react';
import { AuthExpiredError, fetchOrders, fetchOrderDetail } from '../services/api';
import { getComponentImage } from '../utils/hardwareImages';
import './ProfilePage.css';

export default function ProfilePage({
  onGoToBuilder = () => {},
  showNotification = () => {},
  currentUser = null,
  initialTab = 'account',
  initialOrderId = null,
  onTabChange = () => {},
  onSelectOrderId = () => {},
  onOpenAuth = () => {},
  onAuthExpired = () => {}
}) {
  const [profile, setProfile] = useState(() => {
    try {
      const stored = localStorage.getItem('pcloom_customer_profile');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (currentUser) {
          parsed.fullName = currentUser.name || parsed.fullName;
          parsed.email = currentUser.email || parsed.email;
        }
        return parsed;
      }
    } catch (e) {}
    return {
      fullName: currentUser?.name || 'Customer Account',
      email: currentUser?.email || 'user@example.com',
      phone: '+91 98765 43210',
      alternatePhone: '+91 91234 56789',
      addressType: 'Home', // 'Home', 'Work', 'Other'
      addressLine1: 'Plot No. 42, Cyber Gateway Layout, Outer Ring Road',
      addressLine2: 'Apartment 4B, Tower 2, Horizon Residency',
      landmark: 'Near Technopark Gate 3, Opposite EcoWorld',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560103',
      country: 'India',
      deliveryNotes: 'High-value PC hardware shipment. Please call customer 30 minutes before arrival. Leave with security only if security OTP is provided.',
      needGst: true,
      companyName: 'Naveen Digital Tech Labs Pvt Ltd',
      gstin: '29ABCDE1234F1Z5',
      primaryUseCase: 'Gaming & 3D Rendering',
      cpuPlatformPref: 'AMD AM5 (Zen 4 / Zen 5)',
      gpuLineupPref: 'NVIDIA GeForce RTX 40-Series',
      formFactorPreference: 'ATX Mid Tower',
      aestheticPreference: 'Cyberpunk Neon ARGB',
      targetBudget: '₹ 1,50,000 - ₹ 2,00,000',
      experienceLevel: 'Enthusiast Builder'
    };
  });

  const [activeTab, setActiveTab] = useState(initialTab || 'account'); // 'account', 'preferences', 'orders'
  const [isSaved, setIsSaved] = useState(false);

  // Real API-backed Order History & Detail state
  const [orders, setOrders] = useState([]);
  const [ordersCount, setOrdersCount] = useState(0);
  const [ordersPage, setOrdersPage] = useState(1);
  const [hasNextOrders, setHasNextOrders] = useState(false);
  const [hasPrevOrders, setHasPrevOrders] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState(null);

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [loadingOrderDetail, setLoadingOrderDetail] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab || 'account');
  }, [initialTab]);

  const handleSelectTab = (tabName) => {
    setActiveTab(tabName);
    if (tabName !== 'orders') {
      setSelectedOrder(null);
      onSelectOrderId(null);
    }
    onTabChange(tabName);
  };

  const loadOrders = useCallback(async (page = 1) => {
    if (!currentUser) {
      setOrders([]);
      setOrdersCount(0);
      setOrdersError(null);
      return;
    }

    setLoadingOrders(true);
    setOrdersError(null);
    try {
      const data = await fetchOrders(page);
      setOrders(data.results || []);
      setOrdersCount(data.count || 0);
      setHasNextOrders(Boolean(data.next));
      setHasPrevOrders(Boolean(data.previous));
      setOrdersPage(page);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthExpired(err.message);
        return;
      }
      setOrdersError(err.message || 'Could not load your order history.');
    } finally {
      setLoadingOrders(false);
    }
  }, [currentUser, onAuthExpired]);

  const loadSingleOrderDetail = useCallback(async (orderId) => {
    if (!currentUser || !orderId) return;
    setLoadingOrderDetail(true);
    setOrderDetailError(null);
    try {
      const detail = await fetchOrderDetail(orderId);
      setSelectedOrder(detail);
      onSelectOrderId(detail.id);
    } catch (err) {
      if (err instanceof AuthExpiredError) {
        onAuthExpired(err.message);
        return;
      }
      setOrderDetailError(err.message || 'Unable to load order details.');
    } finally {
      setLoadingOrderDetail(false);
    }
  }, [currentUser, onAuthExpired, onSelectOrderId]);

  useEffect(() => {
    if (activeTab === 'orders' && currentUser) {
      loadOrders(1);
    } else if (!currentUser) {
      setOrders([]);
      setSelectedOrder(null);
    }
  }, [activeTab, currentUser, loadOrders]);

  useEffect(() => {
    if (activeTab === 'orders' && currentUser && initialOrderId && selectedOrder?.id !== initialOrderId) {
      loadSingleOrderDetail(initialOrderId);
    }
  }, [activeTab, currentUser, initialOrderId, selectedOrder?.id, loadSingleOrderDetail]);

  const handleChange = (field, val) => {
    setProfile((prev) => ({ ...prev, [field]: val }));
    setIsSaved(false);
  };

  const handleSave = (e) => {
    if (e) e.preventDefault();
    try {
      localStorage.setItem('pcloom_customer_profile', JSON.stringify(profile));
    } catch (err) {}
    setIsSaved(true);
    showNotification('Customer Profile & Delivery details updated successfully!');
    setTimeout(() => setIsSaved(false), 3200);
  };

  return (
    <div className="profile-page-root">
      {/* 1. Profile Hero Identity Header */}
      <section className="profile-hero-card">
        <div className="profile-avatar-block">
          <div className="avatar-circle">
            <User size={36} />
          </div>
          <div className="profile-name-block">
            <div className="profile-tag-row">
              <span className="profile-verified-badge">
                <Shield size={12} />
                <span>Verified Builder Account</span>
              </span>
              <span className="profile-tier-badge">
                <Sparkles size={11} />
                <span>PcLoom Elite Member</span>
              </span>
            </div>
            <h1 className="profile-name-title">
              {currentUser ? (currentUser.name || profile.fullName || 'Customer Profile') : 'Guest Account'}
            </h1>
            <p className="profile-email-sub">
              {currentUser
                ? `${currentUser.email || profile.email} • ${profile.city}, ${profile.state}`
                : 'Sign in to access your profile, saved orders, and checkout history'}
            </p>
          </div>
        </div>

        <div className="profile-header-actions">
          <button type="button" className="btn-return-studio" onClick={onGoToBuilder}>
            <span>Back to Build Studio</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </section>

      {/* 2. Profile Tabs Strip */}
      <div className="profile-tabs-strip">
        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'account' ? 'tab-active' : ''}`}
          onClick={() => handleSelectTab('account')}
        >
          <User size={15} />
          <span>Customer & Delivery Details</span>
        </button>

        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'preferences' ? 'tab-active' : ''}`}
          onClick={() => handleSelectTab('preferences')}
        >
          <Sliders size={15} />
          <span>Hardware & Rig Preferences</span>
        </button>

        <button
          type="button"
          className={`profile-tab-btn ${activeTab === 'orders' ? 'tab-active' : ''}`}
          onClick={() => handleSelectTab('orders')}
        >
          <Package size={15} />
          <span>Order History{currentUser && ordersCount > 0 ? ` (${ordersCount})` : ''}</span>
        </button>
      </div>

      {/* 3. Tab Contents */}
      <div className="profile-content-container">
        {activeTab === 'account' && (
          <form className="profile-form-grid" onSubmit={handleSave}>
            {/* Section 1: Customer Contact Information */}
            <div className="form-card-section">
              <div className="section-title-wrap">
                <h3 className="form-section-title">
                  <User size={16} />
                  <span>Personal Contact Information</span>
                </h3>
                <span className="section-hint">Used for order updates, courier tracking, and verification</span>
              </div>

              <div className="form-fields-grid">
                <div className="field-group">
                  <label className="field-label">Customer Full Name *</label>
                  <div className="field-input-box">
                    <User size={15} className="field-icon" />
                    <input
                      type="text"
                      value={profile.fullName}
                      onChange={(e) => handleChange('fullName', e.target.value)}
                      placeholder="e.g. Naveen Kumar"
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Email Address (for invoices & dispatch OTP) *</label>
                  <div className="field-input-box">
                    <Mail size={15} className="field-icon" />
                    <input
                      type="email"
                      value={profile.email}
                      onChange={(e) => handleChange('email', e.target.value)}
                      placeholder="name@example.com"
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Primary Mobile Number (WhatsApp Updates) *</label>
                  <div className="field-input-box">
                    <Phone size={15} className="field-icon" />
                    <input
                      type="tel"
                      value={profile.phone}
                      onChange={(e) => handleChange('phone', e.target.value)}
                      placeholder="+91 98765 43210"
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Alternate Contact Number (Courier Backup)</label>
                  <div className="field-input-box">
                    <Phone size={15} className="field-icon" />
                    <input
                      type="tel"
                      value={profile.alternatePhone}
                      onChange={(e) => handleChange('alternatePhone', e.target.value)}
                      placeholder="+91 91234 56789"
                      className="field-input"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: Full Delivery & Shipping Address */}
            <div className="form-card-section">
              <div className="section-title-wrap">
                <h3 className="form-section-title">
                  <MapPin size={16} />
                  <span>Default Shipping & Delivery Address</span>
                </h3>
                <span className="section-hint">Hardware is packed in double-cushioned anti-static crates</span>
              </div>

              {/* Address Type Selector */}
              <div className="address-type-selector">
                <label className="field-label">Address Type:</label>
                <div className="address-type-chips">
                  {[
                    { id: 'Home', icon: Home, label: 'Home (All-day Delivery)' },
                    { id: 'Work', icon: Briefcase, label: 'Office / Work (10 AM - 6 PM)' },
                    { id: 'Other', icon: Building, label: 'Other / Studio' }
                  ].map((type) => {
                    const TypeIcon = type.icon;
                    return (
                      <button
                        key={type.id}
                        type="button"
                        className={`type-chip ${profile.addressType === type.id ? 'chip-active' : ''}`}
                        onClick={() => handleChange('addressType', type.id)}
                      >
                        <TypeIcon size={14} />
                        <span>{type.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="form-fields-grid">
                <div className="field-group full-width-field">
                  <label className="field-label">Street Address / House No. / Area *</label>
                  <div className="field-input-box">
                    <Home size={15} className="field-icon" />
                    <input
                      type="text"
                      value={profile.addressLine1}
                      onChange={(e) => handleChange('addressLine1', e.target.value)}
                      placeholder="e.g. Plot No. 42, Cyber Gateway Layout, Outer Ring Road"
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Apartment / Suite / Flat & Tower</label>
                  <div className="field-input-box">
                    <Building size={15} className="field-icon" />
                    <input
                      type="text"
                      value={profile.addressLine2}
                      onChange={(e) => handleChange('addressLine2', e.target.value)}
                      placeholder="e.g. Tower B, Flat 402, Horizon Residency"
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Nearby Landmark</label>
                  <div className="field-input-box">
                    <MapPin size={15} className="field-icon" />
                    <input
                      type="text"
                      value={profile.landmark}
                      onChange={(e) => handleChange('landmark', e.target.value)}
                      placeholder="e.g. Near Technopark Gate 3, Opposite EcoWorld"
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">City / Town *</label>
                  <div className="field-input-box">
                    <input
                      type="text"
                      value={profile.city}
                      onChange={(e) => handleChange('city', e.target.value)}
                      placeholder="City"
                      required
                      className="field-input no-icon"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">State / Province *</label>
                  <div className="field-input-box">
                    <input
                      type="text"
                      value={profile.state}
                      onChange={(e) => handleChange('state', e.target.value)}
                      placeholder="State"
                      required
                      className="field-input no-icon"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">PIN / Postal Code *</label>
                  <div className="field-input-box">
                    <input
                      type="text"
                      value={profile.pinCode}
                      onChange={(e) => handleChange('pinCode', e.target.value)}
                      placeholder="e.g. 560103"
                      required
                      className="field-input no-icon"
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label className="field-label">Country *</label>
                  <div className="field-input-box">
                    <input
                      type="text"
                      value={profile.country}
                      onChange={(e) => handleChange('country', e.target.value)}
                      placeholder="Country"
                      required
                      className="field-input no-icon"
                    />
                  </div>
                </div>

                <div className="field-group full-width-field">
                  <label className="field-label">Special Delivery & Handling Instructions for Courier</label>
                  <div className="field-input-box">
                    <textarea
                      rows={2}
                      value={profile.deliveryNotes}
                      onChange={(e) => handleChange('deliveryNotes', e.target.value)}
                      placeholder="e.g. Fragile glass side panel - handle with extreme care. Please call 30 mins before delivery."
                      className="field-textarea"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Section 3: Business & GST Tax Invoicing */}
            <div className="form-card-section">
              <div className="section-title-wrap">
                <div className="gst-toggle-header">
                  <h3 className="form-section-title">
                    <FileText size={16} />
                    <span>Business & GST Invoicing Details</span>
                  </h3>
                  <label className="gst-toggle-switch">
                    <input
                      type="checkbox"
                      checked={profile.needGst}
                      onChange={(e) => handleChange('needGst', e.target.checked)}
                    />
                    <span className="gst-toggle-text">Claim 18% Input Tax Credit (ITC)</span>
                  </label>
                </div>
                <span className="section-hint">Provide registered business info to receive official GST invoices for tax write-offs</span>
              </div>

              {profile.needGst && (
                <div className="form-fields-grid mt-3">
                  <div className="field-group">
                    <label className="field-label">Registered Legal Business Name *</label>
                    <div className="field-input-box">
                      <Briefcase size={15} className="field-icon" />
                      <input
                        type="text"
                        value={profile.companyName}
                        onChange={(e) => handleChange('companyName', e.target.value)}
                        placeholder="e.g. Naveen Digital Tech Labs Pvt Ltd"
                        className="field-input"
                      />
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label">GSTIN (15-Character Tax Number) *</label>
                    <div className="field-input-box">
                      <FileText size={15} className="field-icon" />
                      <input
                        type="text"
                        value={profile.gstin}
                        onChange={(e) => handleChange('gstin', e.target.value.toUpperCase())}
                        placeholder="e.g. 29ABCDE1234F1Z5"
                        maxLength={15}
                        className="field-input"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Action Bar: Save Button */}
            <div className="form-submit-row">
              <button type="submit" className="btn-save-profile">
                <Save size={16} />
                <span>Save All Customer Details</span>
              </button>

              {isSaved && (
                <div className="save-confirmed-pill">
                  <CheckCircle2 size={14} />
                  <span>Profile & Delivery Details Saved Successfully</span>
                </div>
              )}
            </div>
          </form>
        )}

        {activeTab === 'preferences' && (
          <div className="profile-preferences-card">
            <div className="section-title-wrap">
              <h3 className="form-section-title">
                <Sliders size={16} />
                <span>Customer Hardware & Build Customization Preferences</span>
              </h3>
              <p className="section-hint">
                PcLoom algorithms prioritize components and compatibility recommendations tuned to your selected preferences.
              </p>
            </div>

            <div className="preferences-options-grid">
              <div className="pref-box">
                <span className="pref-label">Primary Rig Use Case</span>
                <select
                  value={profile.primaryUseCase}
                  onChange={(e) => handleChange('primaryUseCase', e.target.value)}
                  className="pref-select"
                >
                  <option value="Gaming & 3D Rendering">Gaming & 3D Rendering (Ray Tracing, Blender, Unreal Engine)</option>
                  <option value="Competitive Esports">Competitive Esports (High Refresh 240Hz/360Hz CS2, Valorant)</option>
                  <option value="AI & Machine Learning">AI & Machine Learning / Local LLM Workstation</option>
                  <option value="Software Dev & DevOps">Software Engineering & Docker / Virtualization</option>
                  <option value="Audio & Video Production">4K/8K Video Production & DaVinci Resolve</option>
                </select>
              </div>

              <div className="pref-box">
                <span className="pref-label">Preferred CPU Platform</span>
                <select
                  value={profile.cpuPlatformPref}
                  onChange={(e) => handleChange('cpuPlatformPref', e.target.value)}
                  className="pref-select"
                >
                  <option value="AMD AM5 (Zen 4 / Zen 5)">AMD AM5 (Ryzen 7000 / 9000 & 3D V-Cache)</option>
                  <option value="Intel LGA1700 (13th/14th Gen)">Intel LGA1700 (Core i5 / i7 / i9)</option>
                  <option value="No Platform Preference">Neutral / Best Price-to-Performance Ratio</option>
                </select>
              </div>

              <div className="pref-box">
                <span className="pref-label">Preferred GPU Architecture</span>
                <select
                  value={profile.gpuLineupPref}
                  onChange={(e) => handleChange('gpuLineupPref', e.target.value)}
                  className="pref-select"
                >
                  <option value="NVIDIA GeForce RTX 40-Series">NVIDIA GeForce RTX 40-Series (DLSS 3.5, CUDA)</option>
                  <option value="AMD Radeon RX 7000">AMD Radeon RX 7000 (RDNA 3, DisplayPort 2.1)</option>
                  <option value="Any Verified GPU">Any Brand with Best Frame Rates</option>
                </select>
              </div>

              <div className="pref-box">
                <span className="pref-label">Chassis Form Factor</span>
                <select
                  value={profile.formFactorPreference}
                  onChange={(e) => handleChange('formFactorPreference', e.target.value)}
                  className="pref-select"
                >
                  <option value="ATX Mid Tower">ATX Mid Tower (Optimal Airflow, Dual 360mm Rads)</option>
                  <option value="Micro-ATX">Micro-ATX (Compact Desktop Powerhouse)</option>
                  <option value="Mini-ITX SFF">Mini-ITX SFF (Small Form Factor Sandwich/Cube)</option>
                </select>
              </div>

              <div className="pref-box">
                <span className="pref-label">Aesthetic & Lighting Theme</span>
                <select
                  value={profile.aestheticPreference}
                  onChange={(e) => handleChange('aestheticPreference', e.target.value)}
                  className="pref-select"
                >
                  <option value="Cyberpunk Neon ARGB">Cyberpunk Neon ARGB (Vibrant Teal / Magenta)</option>
                  <option value="Stealth Blackout">Stealth Blackout (Zero LEDs, Anodized Metal)</option>
                  <option value="Minimalist Pure White">Minimalist Pure White (Ice White LEDs)</option>
                  <option value="Full Spectrum RGB">Full Spectrum Chroma RGB</option>
                </select>
              </div>

              <div className="pref-box">
                <span className="pref-label">Target Hardware Budget Range</span>
                <input
                  type="text"
                  value={profile.targetBudget}
                  onChange={(e) => handleChange('targetBudget', e.target.value)}
                  className="pref-input"
                  placeholder="e.g. ₹ 1,50,000 - ₹ 2,00,000"
                />
              </div>

              <div className="pref-box">
                <span className="pref-label">PC Building Experience Level</span>
                <select
                  value={profile.experienceLevel}
                  onChange={(e) => handleChange('experienceLevel', e.target.value)}
                  className="pref-select"
                >
                  <option value="First-Time Builder">First-Time Builder (Request Full Assembly Service)</option>
                  <option value="Enthusiast Builder">Enthusiast Builder (DIY Assembly at Home)</option>
                  <option value="Extreme Overclocker">Extreme Overclocker (Custom Loop / High Tuning)</option>
                </select>
              </div>
            </div>

            <div className="form-submit-row mt-4">
              <button type="button" className="btn-save-profile" onClick={handleSave}>
                <Save size={16} />
                <span>Save Hardware Preferences</span>
              </button>

              {isSaved && (
                <div className="save-confirmed-pill">
                  <CheckCircle2 size={14} />
                  <span>Hardware Preferences Updated!</span>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="profile-orders-container">
            {!currentUser ? (
              <div className="orders-state-card">
                <Lock size={34} className="orders-state-icon" />
                <h3>Sign In to View Your Orders</h3>
                <p>
                  Order history and transaction receipts are tied to your private PcLoom account.
                </p>
                <button type="button" className="btn-orders-primary" onClick={onOpenAuth}>
                  Sign In / Create Account
                </button>
              </div>
            ) : loadingOrderDetail ? (
              <div className="orders-state-card">
                <Loader2 size={30} className="orders-spin-icon" />
                <h3>Loading Order Details...</h3>
                <p>Retrieving verified order snapshot from PcLoom backend.</p>
              </div>
            ) : orderDetailError ? (
              <div className="orders-state-card state-error">
                <AlertTriangle size={30} className="orders-state-icon" />
                <h3>Unable to Load Order</h3>
                <p>{orderDetailError}</p>
                <button
                  type="button"
                  className="btn-orders-secondary"
                  onClick={() => {
                    setOrderDetailError(null);
                    setSelectedOrder(null);
                    onSelectOrderId(null);
                  }}
                >
                  <ArrowLeft size={14} />
                  <span>Back to Order History</span>
                </button>
              </div>
            ) : selectedOrder ? (
              /* INDIVIDUAL ORDER DETAIL VIEW */
              <div className="profile-order-detail-view">
                <div className="order-detail-topbar">
                  <button
                    type="button"
                    className="btn-orders-secondary"
                    onClick={() => {
                      setSelectedOrder(null);
                      onSelectOrderId(null);
                    }}
                  >
                    <ArrowLeft size={14} />
                    <span>Back to Order History</span>
                  </button>

                  <button
                    type="button"
                    className="btn-orders-secondary"
                    onClick={() => loadSingleOrderDetail(selectedOrder.id)}
                  >
                    <RefreshCw size={14} />
                    <span>Refresh Order</span>
                  </button>
                </div>

                <div className="orders-demo-banner">
                  <FlaskConical size={17} />
                  <span>
                    DEMO ORDER — Braintree Sandbox (PayPal). No real payment was collected and no physical products will be shipped.
                  </span>
                </div>

                <div className="order-item-card">
                  <div className="order-top-strip">
                    <div className="order-id-group">
                      <span className="order-id-num">{selectedOrder.order_number}</span>
                      <span className="order-date-tag">
                        Placed on{' '}
                        {new Date(selectedOrder.created_at).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })}
                      </span>
                    </div>

                    <div className="order-badges-cluster">
                      <span className={`order-status-badge status-${selectedOrder.order_status?.toLowerCase()}`}>
                        Order: {selectedOrder.order_status}
                      </span>
                      <span className="order-payment-pill">
                        Payment: {selectedOrder.payment_status}
                      </span>
                    </div>
                  </div>

                  {selectedOrder.failure_reason && selectedOrder.order_status !== 'PAID' && (
                    <div className="order-failure-note">
                      <AlertTriangle size={14} />
                      <span>{selectedOrder.failure_reason}</span>
                    </div>
                  )}

                  <div className="order-detail-meta-grid">
                    <div className="detail-subcard">
                      <h4>
                        <Receipt size={14} />
                        <span>Payment Information</span>
                      </h4>
                      <p>
                        <span>Total ({selectedOrder.currency}):</span>{' '}
                        <strong>₹ {Math.round(Number(selectedOrder.total_amount || 0)).toLocaleString('en-IN')}</strong>
                      </p>
                      <p>
                        <span>Payment Status:</span> <strong>{selectedOrder.payment_status}</strong>
                      </p>
                      {selectedOrder.braintree_transaction_id && (
                        <p>
                          <span>Braintree Transaction ID:</span>{' '}
                          <code className="mono-ref">{selectedOrder.braintree_transaction_id}</code>
                        </p>
                      )}
                      {(selectedOrder.card_type || selectedOrder.card_last4) && (
                        <p>
                          <span>Payment Method:</span>{' '}
                          <strong>
                            {selectedOrder.card_type || 'Card'}
                            {selectedOrder.card_last4 ? ` •••• ${selectedOrder.card_last4}` : ''}
                          </strong>
                        </p>
                      )}
                      {selectedOrder.gateway_charge_amount && Number(selectedOrder.gateway_charge_amount) > 0 && (
                        <p>
                          <span>Gateway Sandbox Charge:</span>{' '}
                          <strong>
                            {selectedOrder.gateway_charge_currency || 'USD'}{' '}
                            {Number(selectedOrder.gateway_charge_amount).toFixed(2)}
                          </strong>
                        </p>
                      )}
                    </div>

                    <div className="detail-subcard">
                      <h4>
                        <MapPin size={14} />
                        <span>Customer & Delivery Details</span>
                      </h4>
                      <p><strong>{selectedOrder.customer_name}</strong></p>
                      <p>{selectedOrder.email} • {selectedOrder.phone}</p>
                      <p>
                        {selectedOrder.address_line}, {selectedOrder.city}, {selectedOrder.state} — {selectedOrder.postal_code}
                      </p>
                    </div>
                  </div>

                  <div className="detail-items-section">
                    <h4>Purchased Components ({selectedOrder.items?.length || 0})</h4>
                    <div className="detail-items-stack">
                      {(selectedOrder.items || []).map((item) => {
                        const unitInr = Math.round(Number(item.unit_price_snapshot || 0));
                        const lineInr = Math.round(Number(item.line_total || 0));
                        const thumb = getComponentImage(item.category_snapshot, {
                          id: item.product_id,
                          name: item.product_name_snapshot
                        });

                        return (
                          <div key={item.id || item.product_id} className="detail-item-row">
                            <img src={thumb} alt={item.product_name_snapshot} className="detail-item-thumb" />
                            <div className="detail-item-info">
                              <span className="detail-item-cat">{item.category_snapshot}</span>
                              <span className="detail-item-name">{item.product_name_snapshot}</span>
                            </div>
                            <span className="detail-item-qty">Qty: {item.quantity}</span>
                            <span className="detail-item-unit">₹ {unitInr.toLocaleString('en-IN')}</span>
                            <span className="detail-item-line">₹ {lineInr.toLocaleString('en-IN')}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* REAL ORDER HISTORY LIST */
              <>
                <div className="orders-header-bar">
                  <div className="section-title-wrap">
                    <h3 className="form-section-title">
                      <Package size={16} />
                      <span>Your PcLoom Order History</span>
                    </h3>
                    <p className="section-hint">
                      Authenticated Braintree Sandbox orders loaded directly from Django backend.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-orders-secondary"
                    onClick={() => loadOrders(ordersPage)}
                    disabled={loadingOrders}
                  >
                    <RefreshCw size={14} className={loadingOrders ? 'orders-spin-icon' : ''} />
                    <span>Refresh</span>
                  </button>
                </div>

                {loadingOrders ? (
                  <div className="orders-state-card">
                    <Loader2 size={30} className="orders-spin-icon" />
                    <h3>Loading Order History...</h3>
                    <p>Fetching your verified orders from the server.</p>
                  </div>
                ) : ordersError ? (
                  <div className="orders-state-card state-error">
                    <AlertTriangle size={30} className="orders-state-icon" />
                    <h3>Could Not Load Orders</h3>
                    <p>{ordersError}</p>
                    <button
                      type="button"
                      className="btn-orders-primary"
                      onClick={() => loadOrders(ordersPage)}
                    >
                      Try Again
                    </button>
                  </div>
                ) : orders.length === 0 ? (
                  <div className="orders-state-card">
                    <Package size={36} className="orders-state-icon" />
                    <h3>No Orders Placed Yet</h3>
                    <p>
                      Configure a PC build in the Configurator and complete a Braintree Sandbox checkout to see your orders here.
                    </p>
                    <button type="button" className="btn-orders-primary" onClick={onGoToBuilder}>
                      <span>Go to Build Studio</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="orders-cards-stack">
                      {orders.map((order) => {
                        const orderTotal = Math.round(Number(order.total_amount || 0));
                        const placedDate = new Date(order.created_at).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        });

                        return (
                          <div key={order.id} className="order-item-card">
                            <div className="order-top-strip">
                              <div className="order-id-group">
                                <span className="order-id-num">{order.order_number}</span>
                                <span className="order-date-tag">{placedDate}</span>
                                <span className="order-courier-tag">
                                  <FlaskConical size={11} />
                                  <span>Test Mode Demo</span>
                                </span>
                              </div>
                              <div className="order-badges-cluster">
                                <span className={`order-status-badge status-${order.order_status?.toLowerCase()}`}>
                                  {order.order_status}
                                </span>
                                <span className="order-payment-pill">
                                  Payment: {order.payment_status}
                                </span>
                              </div>
                            </div>

                            <div className="order-summary-row">
                              <div className="order-details-col">
                                <h4 className="order-rig-name">
                                  {order.item_count || order.items?.length || 0} Component(s)
                                </h4>
                                <p className="order-parts-summary">
                                  {order.items_summary ||
                                    (order.items || []).map((i) => i.product_name_snapshot).join(' • ')}
                                </p>
                                <div className="order-destination">
                                  <MapPin size={13} />
                                  <span>
                                    Deliver to: {order.customer_name}, {order.city}, {order.state} - {order.postal_code}
                                  </span>
                                </div>
                              </div>

                              <div className="order-price-col">
                                <span className="order-cost-label">
                                  Total ({order.currency || 'INR'})
                                </span>
                                <span className="order-cost-num">
                                  ₹ {orderTotal.toLocaleString('en-IN')}
                                </span>
                                <button
                                  type="button"
                                  className="btn-view-order-detail"
                                  onClick={() => loadSingleOrderDetail(order.id)}
                                >
                                  <span>View Order Details</span>
                                  <ChevronRight size={14} />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {(hasPrevOrders || hasNextOrders) && (
                      <div className="orders-pagination-bar">
                        <button
                          type="button"
                          className="btn-orders-secondary"
                          disabled={!hasPrevOrders || loadingOrders}
                          onClick={() => loadOrders(ordersPage - 1)}
                        >
                          Previous
                        </button>
                        <span className="pagination-page-label">Page {ordersPage}</span>
                        <button
                          type="button"
                          className="btn-orders-secondary"
                          disabled={!hasNextOrders || loadingOrders}
                          onClick={() => loadOrders(ordersPage + 1)}
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

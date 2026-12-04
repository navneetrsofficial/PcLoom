import React, { useState, useEffect, useMemo } from 'react';
import HeroSection from './components/HeroSection';
import DashboardNavbar from './components/DashboardNavbar';
import DashboardSidebar from './components/DashboardSidebar';
import BuildWorkspace from './components/BuildWorkspace';
import HardwareEncyclopedia from './components/HardwareEncyclopedia';
import RecommendationsPage from './components/RecommendationsPage';
import ProfilePage from './components/ProfilePage';
import PopularBuilds from './components/PopularBuilds';
import CurrentBuildDrawer from './components/CurrentBuildDrawer';
import SavedBuildsModal from './components/SavedBuildsModal';
import ImagineVisualizerModal from './components/ImagineVisualizerModal';
import CompareModal from './components/CompareModal';
import AuthModal from './components/AuthModal';
import CheckoutPage from './components/CheckoutPage';
import OrderConfirmationPage from './components/OrderConfirmationPage';
import Footer from './components/Footer';
import { getProductInrPrice } from './utils/pricing';
import {
  createSavedBuild,
  fetchSavedBuilds,
  deleteSavedBuild as apiDeleteBuild,
  checkCompatibility,
  fetchCurrentUser,
  getStoredAuth,
  clearStoredAuth,
  fetchOrderDetail,
  AuthExpiredError
} from './services/api';
import './App.css';

export default function App() {
  // Pre-seed with verified canonical DB catalog IDs (AMD Ryzen 7 7800X3D + MSI RTX 4070 Ti AM5 build)
  const [build, setBuild] = useState({
    cpu: {
      id: 'cpu-06',
      category: 'cpu',
      brand: 'AMD',
      name: 'Ryzen 7 7800X3D',
      badge: 'Best Pick',
      price: 389.99,
      price_inr: 33149,
      quantity: 1,
      image: '/images/products/cpu-06.jpg',
      specsLine1: '8 Cores / 16 Threads • 4.2/5.0 GHz',
      specsLine2: 'Socket: AM5 • TDP: 120W',
      specs: {
        socket: 'AM5',
        cores: 8,
        threads: 16,
        base_clock_ghz: 4.2,
        boost_clock_ghz: 5.0,
        tdp_w: 120,
        integrated_graphics: true
      }
    },
    gpu: [
      {
        id: 'gpu-03',
        category: 'gpu',
        brand: 'MSI',
        name: 'GeForce RTX 4070 Ti GAMING X TRIO 12G',
        price: 699.99,
        price_inr: 59499,
        quantity: 1,
        image: '/images/products/gpu-03.jpg',
        specs: {
          chipset: 'GeForce RTX 4070 Ti',
          vram_gb: 12,
          length_mm: 337,
          tdp_w: 285,
          power_connectors: '1x 16-pin'
        }
      }
    ],
    motherboard: {
      id: 'mb-04',
      category: 'motherboard',
      brand: 'MSI',
      name: 'MAG B650 TOMAHAWK WIFI',
      price: 209.99,
      price_inr: 17849,
      quantity: 1,
      image: '/images/products/mb-04.jpg',
      specs: {
        socket: 'AM5',
        chipset: 'B650',
        form_factor: 'ATX',
        memory_type: 'DDR5',
        memory_slots: 4,
        max_memory_gb: 256,
        m2_slots: 3,
        sata_ports: 6
      }
    },
    ram: [
      {
        id: 'ram-08',
        category: 'ram',
        brand: 'G.Skill',
        name: 'Flare X5 32GB (2x16GB) DDR5-6000',
        price: 104.99,
        price_inr: 8924,
        quantity: 1,
        image: '/images/products/ram-08.jpg',
        specs: {
          type: 'DDR5',
          speed_mhz: 6000,
          modules: 2,
          capacity_gb: 32,
          cas_latency: 30
        }
      }
    ],
    storage: [
      {
        id: 'storage-01',
        category: 'storage',
        brand: 'Samsung',
        name: '980 PRO 1TB',
        price: 89.99,
        price_inr: 7649,
        quantity: 1,
        image: '/images/products/storage-01.jpg',
        specs: {
          type: 'NVMe M.2 SSD',
          interface: 'PCIe 4.0 x4',
          capacity_gb: 1000,
          form_factor: 'M.2 2280'
        }
      }
    ],
    psu: {
      id: 'psu-08',
      category: 'psu',
      brand: 'Corsair',
      name: 'RM850x',
      price: 134.99,
      price_inr: 11474,
      quantity: 1,
      image: '/images/products/psu-08.jpg',
      specs: {
        wattage_w: 850,
        efficiency: '80+ Gold',
        modular: 'Fully Modular',
        form_factor: 'ATX'
      }
    },
    cooler: {
      id: 'cooler-03',
      category: 'cooler',
      brand: 'DeepCool',
      name: 'AK620',
      price: 54.99,
      price_inr: 4674,
      quantity: 1,
      image: '/images/products/cooler-03.jpg',
      specs: {
        type: 'Air Cooler',
        height_mm: 160,
        supported_sockets: ['AM4', 'AM5', 'LGA1700'],
        tdp_rating_w: 260
      }
    },
    case: {
      id: 'case-07',
      category: 'case',
      brand: 'NZXT',
      name: 'H5 Flow',
      price: 89.99,
      price_inr: 7649,
      quantity: 1,
      image: '/images/products/case-07.jpg',
      specs: {
        supported_form_factors: ['ATX', 'Micro-ATX', 'Mini-ITX'],
        max_gpu_length_mm: 365,
        max_cooler_height_mm: 165,
        psu_form_factor: 'ATX'
      }
    }
  });

  // Saved builds system (persisted in localStorage + backend)
  const [savedBuilds, setSavedBuilds] = useState(() => {
    try {
      const stored = localStorage.getItem('pcloom_saved_builds');
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [
      {
        id: 'saved-build-01',
        name: 'AMD 1440p Pure Gaming Rig',
        createdAt: 'Today',
        totalPrice: 113895,
        parts: {
          cpu: { id: 'cpu-06', name: 'Ryzen 7 7800X3D', price: 389.99, price_inr: 33149, brand: 'AMD' },
          gpu: { id: 'gpu-03', name: 'GeForce RTX 4070 Ti GAMING X TRIO 12G', price: 699.99, price_inr: 59499, brand: 'MSI' },
          ram: { id: 'ram-08', name: 'Flare X5 32GB (2x16GB) DDR5-6000', price: 104.99, price_inr: 8924, brand: 'G.Skill' },
          cooler: { id: 'cooler-03', name: 'AK620', price: 54.99, price_inr: 4674, brand: 'DeepCool' },
          case: { id: 'case-07', name: 'H5 Flow', price: 89.99, price_inr: 7649, brand: 'NZXT' }
        }
      }
    ];
  });

  // Read initial view/order state from URL search params so page refresh preserves Order Confirmation & Order History
  const initialQuery = (() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      return {
        view: sp.get('view') || 'Build',
        tab: sp.get('tab') || 'account',
        orderId: sp.get('orderId') || null
      };
    } catch {
      return { view: 'Build', tab: 'account', orderId: null };
    }
  })();

  const [activeNav, setActiveNav] = useState(() => {
    const allowed = ['Build', 'Components', 'Recommendations', 'My Builds', 'Profile', 'OrderConfirmation'];
    return allowed.includes(initialQuery.view) ? initialQuery.view : 'Build';
  });
  const [profileTab, setProfileTab] = useState(initialQuery.tab || 'account');
  const [profileOrderId, setProfileOrderId] = useState(
    initialQuery.view === 'Profile' ? initialQuery.orderId : null
  );
  const [confirmationOrderId, setConfirmationOrderId] = useState(
    initialQuery.view === 'OrderConfirmation' ? initialQuery.orderId : null
  );
  const [loadingConfirmedOrder, setLoadingConfirmedOrder] = useState(false);
  const [confirmedOrderError, setConfirmedOrderError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [compareList, setCompareList] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSavedBuildsOpen, setIsSavedBuildsOpen] = useState(false);
  const [isImagineOpen, setIsImagineOpen] = useState(false);
  const [isCompareOpen, setIsCompareOpen] = useState(false);
  const [selectedImagineBuildId, setSelectedImagineBuildId] = useState('saved-build-01');
  const [activeNotification, setActiveNotification] = useState(null);
  const [compatReport, setCompatReport] = useState(null);

  // Multi-user authentication & checkout navigation state
  const [currentUser, setCurrentUser] = useState(() => getStoredAuth()?.user || null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState('register');
  const [pendingCheckoutAfterAuth, setPendingCheckoutAfterAuth] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    fetchCurrentUser().then((user) => {
      setCurrentUser(user || null);
    });
  }, []);

  // Keep URL query params synced for refresh persistence on OrderConfirmation & Profile Orders
  useEffect(() => {
    try {
      const sp = new URLSearchParams();
      if (activeNav === 'OrderConfirmation' && (confirmedOrder?.id || confirmationOrderId)) {
        sp.set('view', 'OrderConfirmation');
        sp.set('orderId', confirmedOrder?.id || confirmationOrderId);
      } else if (activeNav === 'Profile') {
        sp.set('view', 'Profile');
        sp.set('tab', profileTab || 'account');
        if (profileTab === 'orders' && profileOrderId) {
          sp.set('orderId', profileOrderId);
        }
      }
      const nextUrl = sp.toString() ? `${window.location.pathname}?${sp.toString()}` : window.location.pathname;
      window.history.replaceState(null, '', nextUrl);
    } catch {}
  }, [activeNav, confirmedOrder?.id, confirmationOrderId, profileTab, profileOrderId]);

  // Hydrate confirmed order from backend when refreshing OrderConfirmation URL
  useEffect(() => {
    if (
      activeNav === 'OrderConfirmation' &&
      currentUser &&
      confirmationOrderId &&
      (!confirmedOrder || confirmedOrder.id !== confirmationOrderId)
    ) {
      setLoadingConfirmedOrder(true);
      setConfirmedOrderError(null);
      fetchOrderDetail(confirmationOrderId)
        .then((orderData) => {
          if (orderData.order_status !== 'PAID') {
            setConfirmedOrder(null);
            setConfirmedOrderError(
              `Order ${orderData.order_number} is currently ${orderData.order_status} (payment: ${orderData.payment_status}).`
            );
          } else {
            setConfirmedOrder(orderData);
          }
        })
        .catch((err) => {
          if (err instanceof AuthExpiredError) {
            setCurrentUser(null);
          }
          setConfirmedOrderError(err.message || 'Unable to retrieve order confirmation.');
        })
        .finally(() => setLoadingConfirmedOrder(false));
    }
  }, [activeNav, currentUser, confirmationOrderId, confirmedOrder]);

  const handleOpenAuth = (tab = 'register') => {
    setAuthModalTab(tab);
    setIsAuthModalOpen(true);
  };

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    if (pendingCheckoutAfterAuth) {
      setPendingCheckoutAfterAuth(false);
      setActiveNav('Checkout');
      scrollToDashboard();
    }
  };

  const handleLogout = () => {
    clearStoredAuth();
    setCurrentUser(null);
    setPendingCheckoutAfterAuth(false);
    setConfirmedOrder(null);
    setConfirmationOrderId(null);
    setProfileOrderId(null);
    if (activeNav === 'Checkout' || activeNav === 'OrderConfirmation') {
      setActiveNav('Build');
    }
    showNotification('You have signed out successfully.');
  };

  const handleProceedToCheckout = () => {
    if (currentBuildPartsCount === 0) {
      showNotification('Your build is empty! Add components first.');
      return;
    }
    setIsCartOpen(false);
    if (!currentUser) {
      setPendingCheckoutAfterAuth(true);
      showNotification('Please sign in to proceed to checkout. Your build is preserved.');
      handleOpenAuth('login');
      return;
    }
    setActiveNav('Checkout');
    scrollToDashboard();
  };

  // Theme state: 'dark' | 'light', persisted in localStorage
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('pcloom_theme') || 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('pcloom_theme', theme);
    } catch {}
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      showNotification(`Switched to ${next === 'dark' ? 'Dark' : 'Light'} Mode`);
      return next;
    });
  };

  // Sync saved builds to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('pcloom_saved_builds', JSON.stringify(savedBuilds));
    } catch (e) {}
  }, [savedBuilds]);

  // Sync saved builds from backend on mount
  useEffect(() => {
    fetchSavedBuilds().then((backendList) => {
      if (backendList && backendList.length > 0) {
        setSavedBuilds((prev) => {
          const ids = new Set(prev.map((b) => b.id));
          const newItems = backendList.filter((b) => !ids.has(b.id));
          return [...prev, ...newItems];
        });
      }
    });
  }, []);

  // Compute total parts count (including multiple items)
  const currentBuildPartsCount = useMemo(() => {
    let count = 0;
    Object.values(build).forEach((val) => {
      if (!val) return;
      if (Array.isArray(val)) count += val.length;
      else count += 1;
    });
    return count;
  }, [build]);

  // Run backend compatibility check on build changes
  useEffect(() => {
    const partIds = [];
    Object.values(build).forEach((val) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach((item) => item.id && partIds.push(item.id));
      } else if (val.id) {
        partIds.push(val.id);
      }
    });

    if (partIds.length > 0) {
      checkCompatibility(partIds).then((report) => {
        if (report) setCompatReport(report);
      });
    }
  }, [build]);

  const showNotification = (msg) => {
    setActiveNotification(msg);
    setTimeout(() => {
      setActiveNotification((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const scrollToDashboard = () => {
    const el = document.getElementById('dashboard-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Handlers for Hero Section
  const handleStartBuilding = () => {
    setActiveNav('Build');
    showNotification('Launching Active PC Build Workspace...');
    scrollToDashboard();
  };

  const handleExploreCatalog = () => {
    setActiveNav('Components');
    showNotification('Opening Hardware Encyclopedia...');
    scrollToDashboard();
  };

  const handleOpenCompare = () => {
    setIsCompareOpen(true);
  };

  // Add component to active build (supports multi-item for GPU, Storage, RAM)
  const handleAddToBuild = (item) => {
    const isMulti = ['gpu', 'storage', 'ram'].includes(item.category);
    setBuild((prev) => {
      const existing = prev[item.category];
      if (isMulti) {
        if (!existing) {
          return { ...prev, [item.category]: [{ ...item, quantity: 1 }] };
        }
        if (Array.isArray(existing)) {
          const foundIdx = existing.findIndex((e) => e.id === item.id);
          if (foundIdx >= 0) {
            const nextList = [...existing];
            nextList[foundIdx] = {
              ...nextList[foundIdx],
              quantity: (nextList[foundIdx].quantity || 1) + 1
            };
            return { ...prev, [item.category]: nextList };
          }
          return { ...prev, [item.category]: [...existing, { ...item, quantity: 1 }] };
        }
        if (existing.id === item.id) {
          return { ...prev, [item.category]: [{ ...existing, quantity: (existing.quantity || 1) + 1 }] };
        }
        return { ...prev, [item.category]: [existing, { ...item, quantity: 1 }] };
      }
      return { ...prev, [item.category]: { ...item, quantity: 1 } };
    });
    showNotification(`Equipped ${item.name} to Build!`);
  };

  // Remove component from active build
  const handleRemovePart = (category, itemIndex) => {
    setBuild((prev) => {
      const next = { ...prev };
      const val = next[category];
      if (Array.isArray(val)) {
        if (itemIndex !== undefined) {
          const nextArr = val.filter((_, idx) => idx !== itemIndex);
          if (nextArr.length === 0) {
            delete next[category];
          } else {
            next[category] = nextArr;
          }
        } else {
          delete next[category];
        }
      } else {
        delete next[category];
      }
      return next;
    });
    showNotification(`Removed component from build.`);
  };

  // Update item quantity
  const handleUpdateQty = (category, itemIndex, newQty) => {
    if (newQty <= 0) {
      handleRemovePart(category, itemIndex);
      return;
    }
    setBuild((prev) => {
      const next = { ...prev };
      const val = next[category];
      if (Array.isArray(val)) {
        const nextArr = [...val];
        if (nextArr[itemIndex]) {
          nextArr[itemIndex] = { ...nextArr[itemIndex], quantity: newQty };
          next[category] = nextArr;
        }
      } else if (val) {
        next[category] = { ...val, quantity: newQty };
      }
      return next;
    });
  };

  // Clear entire build
  const handleClearBuild = () => {
    setBuild({});
    showNotification('Cleared all components from current build.');
  };

  // Compare Toggle
  const handleToggleCompare = (item) => {
    setCompareList((prev) => {
      const exists = prev.some((c) => c.id === item.id);
      if (exists) {
        showNotification(`Removed ${item.name} from comparison.`);
        return prev.filter((c) => c.id !== item.id);
      } else {
        if (prev.length >= 4) {
          showNotification('You can compare a maximum of 4 components simultaneously.');
          return prev;
        }
        showNotification(`Added ${item.name} to comparison matrix.`);
        return [...prev, item];
      }
    });
  };

  // Save current build to backend & savedBuilds state
  const handleSaveCurrentBuild = async () => {
    if (currentBuildPartsCount === 0) {
      showNotification('Cannot save an empty build! Add components first.');
      return;
    }

    const cpuItem = Array.isArray(build.cpu) ? build.cpu[0] : build.cpu;
    const gpuItem = Array.isArray(build.gpu) ? build.gpu[0] : build.gpu;
    const cpuName = cpuItem?.name?.split(' ')[1] || 'Custom';
    const gpuName = gpuItem?.name?.split(' ')[1] || 'Gaming';
    const buildName = prompt('Enter a name for your custom build:', `${cpuName} ${gpuName} Rig`) || `${cpuName} PC Build`;

    let totalInr = 0;
    Object.values(build).forEach((val) => {
      if (!val) return;
      if (Array.isArray(val)) {
        val.forEach((item) => {
          const inr = getProductInrPrice(item);
          totalInr += inr * (item.quantity || 1);
        });
      } else {
        const inr = getProductInrPrice(val);
        totalInr += inr * (val.quantity || 1);
      }
    });

    const newSaved = {
      id: `build-${Date.now()}`,
      name: buildName,
      createdAt: 'Just Now',
      totalPrice: totalInr,
      parts: { ...build }
    };

    setSavedBuilds((prev) => [newSaved, ...prev]);
    setSelectedImagineBuildId(newSaved.id);
    showNotification(`Saved "${buildName}" successfully!`);

    // Async sync to Django backend
    createSavedBuild(buildName, build).catch(() => {});
  };

  // Load a saved build into active configurator
  const handleLoadSavedBuild = (savedBuild) => {
    if (savedBuild.parts) {
      setBuild(savedBuild.parts);
      setIsSavedBuildsOpen(false);
      setIsCartOpen(true);
      showNotification(`Loaded "${savedBuild.name}" into Configurator!`);
    }
  };

  // Imagine a specific saved build
  const handleImagineSavedBuild = (savedBuild) => {
    setSelectedImagineBuildId(savedBuild.id);
    setIsSavedBuildsOpen(false);
    setIsImagineOpen(true);
  };

  // Delete a saved build
  const handleDeleteSavedBuild = (id) => {
    setSavedBuilds((prev) => prev.filter((b) => b.id !== id));
    apiDeleteBuild(id).catch(() => {});
    showNotification('Build deleted from saved list.');
  };

  // Share build link
  const handleShareBuild = () => {
    navigator.clipboard.writeText(window.location.href);
    showNotification('Shareable build link copied to clipboard!');
  };

  // Load popular preset into active build and open build drawer
  const handleLoadPreset = (preset) => {
    if (preset?.parts) {
      setBuild(preset.parts);
      setIsCartOpen(true);
      showNotification(`Loaded "${preset.title}" into Configurator!`);
    }
    scrollToDashboard();
  };

  return (
    <div className="pcloom-app-root" data-theme={theme}>
      {/* Toast Feedback */}
      {activeNotification && (
        <div className="app-toast-notification">
          <span>{activeNotification}</span>
        </div>
      )}

      {/* 1. Pristine 4K Cinematic Hero Section with Audio */}
      <HeroSection
        onStartBuilding={handleStartBuilding}
        onExploreCatalog={handleExploreCatalog}
        onOpenCompare={handleOpenCompare}
        onSearch={(q) => {
          setSearchQuery(q);
          setActiveNav('Components');
          scrollToDashboard();
        }}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        currentUser={currentUser}
        onOpenAuth={() => handleOpenAuth('register')}
      />

      {/* 2. Main Gaming Dashboard Container */}
      <section className="dashboard-wrapper-section" id="dashboard-section">
        {/* Sticky Top Navbar */}
        <DashboardNavbar
          activeNav={activeNav}
          onNavClick={(item) => {
            if (item === 'Compare') {
              setIsCompareOpen(true);
              return;
            }
            if (item === 'My Builds' || item === 'Saved Builds') {
              setIsSavedBuildsOpen(true);
              return;
            }
            if (item === 'Profile') {
              setActiveNav('Profile');
              scrollToDashboard();
              return;
            }
            setActiveNav(item);
          }}
          cartCount={currentBuildPartsCount}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenProfile={() => {
            setActiveNav('Profile');
            scrollToDashboard();
          }}
          isSavedBuildsOpen={isSavedBuildsOpen}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          currentUser={currentUser}
          onOpenAuth={() => handleOpenAuth('login')}
          onLogout={handleLogout}
        />

        {/* Main Content Layout: Sidebar + Center Workspace / Encyclopedia */}
        <div className="dashboard-content-layout">
          {/* Left Sidebar */}
          <DashboardSidebar
            activeTab={activeNav}
            onTabChange={(tab) => {
              if (tab === 'Cart') {
                setIsCartOpen(true);
                return;
              }
              if (tab === 'Saved Builds' || tab === 'My Builds') {
                setIsSavedBuildsOpen(true);
                return;
              }
              if (tab === 'Compare') {
                setIsCompareOpen(true);
                return;
              }
              if (tab === 'Profile') {
                setActiveNav('Profile');
                scrollToDashboard();
                return;
              }
              setActiveNav(tab);
            }}
            cartCount={currentBuildPartsCount}
            onOpenImagine={() => setIsImagineOpen(true)}
            onOpenAiRecommendations={() => {
              setActiveNav('Recommendations');
              scrollToDashboard();
            }}
            isSavedBuildsOpen={isSavedBuildsOpen}
          />

          {/* Center Column: Build Workspace, Hardware Encyclopedia, Recommendations, Profile, or My Builds */}
          <main className="dashboard-center-column">
            {activeNav === 'Build' && (
              <>
                <BuildWorkspace
                  build={build}
                  onAddToBuild={handleAddToBuild}
                  onRemoveFromBuild={handleRemovePart}
                  onClearBuild={handleClearBuild}
                  onOpenCart={() => setIsCartOpen(true)}
                  onSaveBuild={handleSaveCurrentBuild}
                  onToggleCompare={handleToggleCompare}
                  compareList={compareList}
                  compatReport={compatReport}
                />

                <PopularBuilds
                  onLoadPreset={handleLoadPreset}
                  onViewAll={() => {
                    setActiveNav('Components');
                    showNotification('Opening Hardware Encyclopedia...');
                  }}
                />
              </>
            )}

            {activeNav === 'Components' && (
              <HardwareEncyclopedia
                onAddToBuild={handleAddToBuild}
                onToggleCompare={handleToggleCompare}
                compareList={compareList}
                build={build}
              />
            )}

            {activeNav === 'Recommendations' && (
              <RecommendationsPage
                build={build}
                onAddToBuild={handleAddToBuild}
                onGoToBuilder={() => {
                  setActiveNav('Build');
                  scrollToDashboard();
                }}
              />
            )}

            {activeNav === 'Profile' && (
              <ProfilePage
                onGoToBuilder={() => {
                  setActiveNav('Build');
                  scrollToDashboard();
                }}
                showNotification={showNotification}
                currentUser={currentUser}
                initialTab={profileTab}
                initialOrderId={profileOrderId}
                onTabChange={(nextTab) => setProfileTab(nextTab)}
                onSelectOrderId={(nextOrderId) => setProfileOrderId(nextOrderId)}
                onOpenAuth={() => handleOpenAuth('login')}
                onAuthExpired={(msg) => {
                  setCurrentUser(null);
                  if (msg) showNotification(msg);
                  handleOpenAuth('login');
                }}
              />
            )}

            {activeNav === 'Checkout' && (
              <CheckoutPage
                build={build}
                currentUser={currentUser}
                theme={theme}
                onBackToBuilder={() => {
                  setActiveNav('Build');
                  scrollToDashboard();
                }}
                onAuthRequired={() => {
                  setCurrentUser(null);
                  setPendingCheckoutAfterAuth(true);
                  handleOpenAuth('login');
                }}
                onOrderConfirmed={(orderData) => {
                  setConfirmedOrder(orderData);
                  setConfirmationOrderId(orderData?.id || null);
                  setConfirmedOrderError(null);
                  setActiveNav('OrderConfirmation');
                  scrollToDashboard();
                }}
                showNotification={showNotification}
              />
            )}

            {activeNav === 'OrderConfirmation' && (
              <OrderConfirmationPage
                order={confirmedOrder}
                loading={loadingConfirmedOrder}
                error={confirmedOrderError}
                onContinueBuilding={() => {
                  setActiveNav('Build');
                  scrollToDashboard();
                }}
                onViewOrders={() => {
                  setProfileTab('orders');
                  setProfileOrderId(null);
                  setActiveNav('Profile');
                  scrollToDashboard();
                }}
              />
            )}

            {activeNav === 'My Builds' && (
              <div className="inpage-saved-builds-view">
                <div className="inpage-saved-header">
                  <div className="inpage-title-box">
                    <h2 className="inpage-title">My Saved PC Builds</h2>
                    <p className="inpage-subtitle">
                      Access, customize, or load your saved rigs directly into the builder studio.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-inpage-new-build"
                    onClick={() => {
                      setActiveNav('Build');
                      scrollToDashboard();
                    }}
                  >
                    <span>Assemble New Rig</span>
                  </button>
                </div>

                <div className="inpage-saved-grid">
                  {savedBuilds.length === 0 ? (
                    <div className="inpage-empty-box">
                      <p>No custom builds saved yet. Configure components and click "Save Build" to store rigs here!</p>
                      <button
                        type="button"
                        className="btn-inpage-new-build mt-3"
                        onClick={() => {
                          setActiveNav('Build');
                          scrollToDashboard();
                        }}
                      >
                        Start Building Now
                      </button>
                    </div>
                  ) : (
                    savedBuilds.map((b) => (
                      <div key={b.id} className="inpage-build-card">
                        <div className="inpage-card-top">
                          <h4 className="inpage-card-title">{b.name}</h4>
                          <span className="inpage-card-price">
                            ₹ {(b.totalPrice || 0).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="inpage-card-meta">
                          Created: {b.createdAt || 'Recent'} • {Object.values(b.parts || {}).filter(Boolean).length} Components
                        </p>
                        <div className="inpage-card-chips">
                          {b.parts?.cpu && <span className="inpage-chip">{b.parts.cpu.name}</span>}
                          {b.parts?.gpu && (
                            <span className="inpage-chip">
                              {Array.isArray(b.parts.gpu) ? b.parts.gpu[0]?.name : b.parts.gpu?.name}
                            </span>
                          )}
                        </div>
                        <div className="inpage-card-actions">
                          <button
                            type="button"
                            className="btn-card-load"
                            onClick={() => handleLoadSavedBuild(b)}
                          >
                            Load Into Builder
                          </button>
                          <button
                            type="button"
                            className="btn-card-imagine"
                            onClick={() => handleImagineSavedBuild(b)}
                          >
                            Imagine 45° Rig
                          </button>
                          <button
                            type="button"
                            className="btn-card-del"
                            onClick={() => handleDeleteSavedBuild(b.id)}
                            title="Delete Build"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      </section>

      {/* Modern Professional SaaS Footer */}
      <Footer
        onNavigate={(tab) => {
          if (tab === 'Home') {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (tab === 'Compare') {
            setIsCompareOpen(true);
          } else if (tab === 'My Builds') {
            setIsSavedBuildsOpen(true);
          } else {
            setActiveNav(tab);
            scrollToDashboard();
          }
        }}
        onShareBuild={handleShareBuild}
        onOpenCompare={() => setIsCompareOpen(true)}
      />

      {/* 3. Add to Cart / Current Build Slide-in Drawer */}
      <CurrentBuildDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        build={build}
        onRemovePart={handleRemovePart}
        onUpdateQty={handleUpdateQty}
        onClearBuild={handleClearBuild}
        onSaveBuild={handleSaveCurrentBuild}
        onAddToCart={handleProceedToCheckout}
        onShareBuild={handleShareBuild}
      />

      {/* 4. Saved Builds Modal */}
      <SavedBuildsModal
        isOpen={isSavedBuildsOpen}
        onClose={() => setIsSavedBuildsOpen(false)}
        savedBuilds={savedBuilds}
        onLoadBuild={handleLoadSavedBuild}
        onImagineBuild={handleImagineSavedBuild}
        onDeleteBuild={handleDeleteSavedBuild}
        onGoToBuilder={() => {
          setActiveNav('Build');
          scrollToDashboard();
        }}
      />

      {/* 5. Imagine Build Visualizer for Saved Builds (Dynamic Assembly Preview) */}
      <ImagineVisualizerModal
        isOpen={isImagineOpen}
        onClose={() => setIsImagineOpen(false)}
        savedBuilds={savedBuilds}
        selectedBuildId={selectedImagineBuildId}
        onSelectBuildId={setSelectedImagineBuildId}
        onGoToBuilder={() => {
          setActiveNav('Build');
          scrollToDashboard();
        }}
      />

      {/* 6. Compact Rescaled Hardware Specification Comparison Matrix Modal */}
      <CompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        compareList={compareList}
        onRemoveFromCompare={(id) => {
          setCompareList((prev) => prev.filter((item) => item.id !== id));
        }}
        onClearCompare={() => setCompareList([])}
        onSelectComponent={(item) => handleAddToBuild(item)}
      />

      {/* 7. Sign In & Registration Modal (Amazon-style Multi-User Auth) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => {
          setIsAuthModalOpen(false);
          setPendingCheckoutAfterAuth(false);
        }}
        onAuthSuccess={handleAuthSuccess}
        showNotification={showNotification}
        initialTab={authModalTab}
      />
    </div>
  );
}

// Curated hardware database matching screenshot UI and compatibility engine
export const CATEGORIES = [
  { id: 'cpu', label: 'CPU', count: 12, icon: 'Cpu', desc: 'The brain of your build. Choose a processor that matches your performance needs.' },
  { id: 'gpu', label: 'GPU', count: 18, icon: 'Gamepad2', desc: 'Powers your visuals, frame rates, and creative render workloads.' },
  { id: 'motherboard', label: 'Motherboard', count: 10, icon: 'CircuitBoard', desc: 'The backbone connecting every component with high-speed PCIe & power delivery.' },
  { id: 'ram', label: 'RAM', count: 16, icon: 'MemoryStick', desc: 'High-speed dual-channel memory for seamless multitasking and zero stutters.' },
  { id: 'storage', label: 'Storage', count: 14, icon: 'HardDrive', desc: 'Lightning-fast PCIe Gen 4/5 NVMe SSDs for instant load times.' },
  { id: 'psu', label: 'PSU', count: 10, icon: 'Zap', desc: 'Reliable, 80+ Gold/Platinum certified power with safety headroom.' },
  { id: 'cooler', label: 'Cooler', count: 10, icon: 'Fan', desc: 'Keep thermals sub-65°C under heavy loads with premium air or AIO liquid cooling.' },
  { id: 'case', label: 'Case', count: 12, icon: 'Box', desc: 'Dual-chamber tempered glass chassis with panoramic views and superior airflow.' }
];

export const PRODUCTS_BY_CATEGORY = {
  cpu: [
    {
      id: 'cpu-7800x3d',
      category: 'cpu',
      brand: 'AMD',
      name: 'AMD Ryzen 7 7800X3D',
      badge: 'Best Pick',
      image: '/images/amd_box.png',
      fallbackType: 'amd',
      specsLine1: '8 Cores / 16 Threads • 4.2/5.0 GHz',
      specsLine2: 'L3 Cache: 96MB • AM5',
      price: 34999,
      priceFormatted: '₹ 34,999',
      rating: 4.8,
      reviewsCount: '2.3k',
      socket: 'AM5',
      tdp: 120,
      draw: 120,
      generation: 'Zen 4'
    },
    {
      id: 'cpu-14700k',
      category: 'cpu',
      brand: 'Intel',
      name: 'Intel Core i7-14700K',
      badge: null,
      image: '/images/intel_box.png',
      fallbackType: 'intel',
      specsLine1: '20 Cores / 28 Threads • 3.4/5.6 GHz',
      specsLine2: 'L3 Cache: 33MB • LGA1700',
      price: 32499,
      priceFormatted: '₹ 32,499',
      rating: 4.6,
      reviewsCount: '1.8k',
      socket: 'LGA1700',
      tdp: 253,
      draw: 253,
      generation: 'Raptor Lake Refresh'
    },
    {
      id: 'cpu-7600',
      category: 'cpu',
      brand: 'AMD',
      name: 'AMD Ryzen 5 7600',
      badge: null,
      image: '/images/amd_box.png',
      fallbackType: 'amd',
      specsLine1: '6 Cores / 12 Threads • 3.8/5.1 GHz',
      specsLine2: 'L3 Cache: 32MB • AM5',
      price: 18999,
      priceFormatted: '₹ 18,999',
      rating: 4.7,
      reviewsCount: '1.2k',
      socket: 'AM5',
      tdp: 65,
      draw: 65,
      generation: 'Zen 4'
    },
    {
      id: 'cpu-13600k',
      category: 'cpu',
      brand: 'Intel',
      name: 'Intel Core i5-13600K',
      badge: null,
      image: '/images/intel_box.png',
      fallbackType: 'intel',
      specsLine1: '14 Cores / 20 Threads • 3.5/5.1 GHz',
      specsLine2: 'L3 Cache: 24MB • LGA1700',
      price: 24999,
      priceFormatted: '₹ 24,999',
      rating: 4.5,
      reviewsCount: '1.1k',
      socket: 'LGA1700',
      tdp: 181,
      draw: 181,
      generation: 'Raptor Lake'
    },
    {
      id: 'cpu-7950x',
      category: 'cpu',
      brand: 'AMD',
      name: 'AMD Ryzen 9 7950X',
      badge: null,
      image: '/images/amd_box.png',
      fallbackType: 'amd',
      specsLine1: '16 Cores / 32 Threads • 4.5/5.7 GHz',
      specsLine2: 'L3 Cache: 64MB • AM5',
      price: 54999,
      priceFormatted: '₹ 54,999',
      rating: 4.8,
      reviewsCount: '980',
      socket: 'AM5',
      tdp: 170,
      draw: 170,
      generation: 'Zen 4'
    },
    {
      id: 'cpu-14900k',
      category: 'cpu',
      brand: 'Intel',
      name: 'Intel Core i9-14900K',
      badge: null,
      image: '/images/intel_box.png',
      fallbackType: 'intel',
      specsLine1: '24 Cores / 32 Threads • 3.2/6.0 GHz',
      specsLine2: 'L3 Cache: 36MB • LGA1700',
      price: 52999,
      priceFormatted: '₹ 52,999',
      rating: 4.7,
      reviewsCount: '760',
      socket: 'LGA1700',
      tdp: 253,
      draw: 253,
      generation: 'Raptor Lake Refresh'
    },
    {
      id: 'cpu-7700x',
      category: 'cpu',
      brand: 'AMD',
      name: 'AMD Ryzen 7 7700X',
      badge: null,
      image: '/images/amd_box.png',
      fallbackType: 'amd',
      specsLine1: '8 Cores / 16 Threads • 4.5/5.4 GHz',
      specsLine2: 'L3 Cache: 32MB • AM5',
      price: 31999,
      priceFormatted: '₹ 31,999',
      rating: 4.6,
      reviewsCount: '640',
      socket: 'AM5',
      tdp: 105,
      draw: 105,
      generation: 'Zen 4'
    },
    {
      id: 'cpu-14600k',
      category: 'cpu',
      brand: 'Intel',
      name: 'Intel Core i5-14600K',
      badge: null,
      image: '/images/intel_box.png',
      fallbackType: 'intel',
      specsLine1: '14 Cores / 20 Threads • 3.5/5.3 GHz',
      specsLine2: 'L3 Cache: 24MB • LGA1700',
      price: 26999,
      priceFormatted: '₹ 26,999',
      rating: 4.5,
      reviewsCount: '520',
      socket: 'LGA1700',
      tdp: 181,
      draw: 181,
      generation: 'Raptor Lake Refresh'
    }
  ],

  gpu: [
    {
      id: 'gpu-4080s',
      category: 'gpu',
      brand: 'NVIDIA',
      name: 'NVIDIA GeForce RTX 4080 Super',
      badge: 'Best 4K Gaming',
      image: '/images/hero_rig_45.png',
      fallbackType: 'gpu',
      specsLine1: '16GB GDDR6X • 256-bit • 2550 MHz',
      specsLine2: 'DLSS 3.5 • Ray Tracing Gen 3',
      price: 99999,
      priceFormatted: '₹ 99,999',
      rating: 4.9,
      reviewsCount: '1.4k',
      draw: 320,
      lengthMm: 310
    },
    {
      id: 'gpu-4070tis',
      category: 'gpu',
      brand: 'NVIDIA',
      name: 'NVIDIA GeForce RTX 4070 Ti Super',
      badge: 'Popular',
      image: '/images/hero_rig_45.png',
      fallbackType: 'gpu',
      specsLine1: '16GB GDDR6X • 256-bit • 2610 MHz',
      specsLine2: 'DLSS 3.5 • 8448 CUDA Cores',
      price: 79999,
      priceFormatted: '₹ 79,999',
      rating: 4.8,
      reviewsCount: '2.1k',
      draw: 285,
      lengthMm: 300
    },
    {
      id: 'gpu-7900xtx',
      category: 'gpu',
      brand: 'AMD',
      name: 'AMD Radeon RX 7900 XTX',
      badge: '24GB VRAM',
      image: '/images/hero_rig_45.png',
      fallbackType: 'gpu',
      specsLine1: '24GB GDDR6 • 384-bit • 2500 MHz',
      specsLine2: 'FSR 3.1 • AV1 Encode',
      price: 94999,
      priceFormatted: '₹ 94,999',
      rating: 4.7,
      reviewsCount: '890',
      draw: 355,
      lengthMm: 287
    },
    {
      id: 'gpu-4060',
      category: 'gpu',
      brand: 'NVIDIA',
      name: 'NVIDIA GeForce RTX 4060',
      badge: 'Value 1080p',
      image: '/images/hero_rig_45.png',
      fallbackType: 'gpu',
      specsLine1: '8GB GDDR6 • 128-bit • 2460 MHz',
      specsLine2: 'Ultra Low 115W TDP • DLSS 3',
      price: 28999,
      priceFormatted: '₹ 28,999',
      rating: 4.6,
      reviewsCount: '3.5k',
      draw: 115,
      lengthMm: 242
    }
  ],

  motherboard: [
    {
      id: 'mb-b650',
      category: 'motherboard',
      brand: 'MSI',
      name: 'MSI MAG B650 Tomahawk WiFi',
      badge: 'Best AM5 Value',
      image: '/images/ai_card_pc.png',
      fallbackType: 'motherboard',
      specsLine1: 'ATX • AM5 Socket • PCIe 4.0 x16',
      specsLine2: '4x DDR5 Slots • Wi-Fi 6E & 2.5G LAN',
      price: 21499,
      priceFormatted: '₹ 21,499',
      rating: 4.7,
      reviewsCount: '1.5k',
      socket: 'AM5',
      memoryType: 'DDR5',
      formFactor: 'ATX',
      draw: 50
    },
    {
      id: 'mb-z790',
      category: 'motherboard',
      brand: 'ASUS',
      name: 'ASUS ROG Strix Z790-F Gaming WiFi II',
      badge: 'Intel Flagship',
      image: '/images/ai_card_pc.png',
      fallbackType: 'motherboard',
      specsLine1: 'ATX • LGA1700 • PCIe 5.0 x16',
      specsLine2: '4x DDR5 Slots • Wi-Fi 7 & 5x M.2',
      price: 36999,
      priceFormatted: '₹ 36,999',
      rating: 4.8,
      reviewsCount: '820',
      socket: 'LGA1700',
      memoryType: 'DDR5',
      formFactor: 'ATX',
      draw: 65
    }
  ],

  ram: [
    {
      id: 'ram-trident-32',
      category: 'ram',
      brand: 'G.Skill',
      name: 'G.Skill Trident Z5 RGB 32GB (2x16GB)',
      badge: 'High Speed',
      image: '/images/ai_card_pc.png',
      fallbackType: 'ram',
      specsLine1: 'DDR5-6000 CL30 • Dual Channel Kit',
      specsLine2: 'Intel XMP 3.0 & AMD EXPO Ready',
      price: 11499,
      priceFormatted: '₹ 11,499',
      rating: 4.9,
      reviewsCount: '2.8k',
      type: 'DDR5',
      draw: 20
    }
  ],

  storage: [
    {
      id: 'ssd-990pro',
      category: 'storage',
      brand: 'Samsung',
      name: 'Samsung 990 PRO 2TB NVMe M.2',
      badge: 'Fastest Gen4',
      image: '/images/ai_card_pc.png',
      fallbackType: 'storage',
      specsLine1: 'PCIe 4.0 x4 • 7,450 MB/s Read',
      specsLine2: '6,900 MB/s Write • Heatsink Edition',
      price: 16999,
      priceFormatted: '₹ 16,999',
      rating: 4.9,
      reviewsCount: '4.1k',
      draw: 10
    }
  ],

  psu: [
    {
      id: 'psu-rm850x',
      category: 'psu',
      brand: 'Corsair',
      name: 'Corsair RM850x (2024 Edition)',
      badge: 'Tier A Gold',
      image: '/images/ai_card_pc.png',
      fallbackType: 'psu',
      specsLine1: '850 Watts • 80+ Gold Certified',
      specsLine2: 'ATX 3.1 & PCIe 5.1 Native 12V-2x6',
      price: 12499,
      priceFormatted: '₹ 12,499',
      rating: 4.8,
      reviewsCount: '3.1k',
      wattage: 850
    }
  ],

  cooler: [
    {
      id: 'clr-kraken360',
      category: 'cooler',
      brand: 'NZXT',
      name: 'NZXT Kraken Elite 360 RGB',
      badge: 'Top Liquid AIO',
      image: '/images/hero_rig_45.png',
      fallbackType: 'cooler',
      specsLine1: '360mm Triple Fan Radiator • LCD Display',
      specsLine2: 'Supports AM5 & LGA1700 • F120 RGB Fans',
      price: 24999,
      priceFormatted: '₹ 24,999',
      rating: 4.8,
      reviewsCount: '1.2k',
      type: 'AIO',
      radiatorMm: 360,
      draw: 35
    }
  ],

  case: [
    {
      id: 'cs-o11d',
      category: 'case',
      brand: 'Lian Li',
      name: 'Lian Li O11 Vision Dual Chamber',
      badge: 'Panoramic Glass',
      image: '/images/hero_rig_45.png',
      fallbackType: 'case',
      specsLine1: 'Seamless 3-sided Tempered Glass View',
      specsLine2: 'Supports E-ATX, ATX, mATX • 455mm GPU Limit',
      price: 14499,
      priceFormatted: '₹ 14,499',
      rating: 4.9,
      reviewsCount: '2.5k',
      maxGpuMm: 455,
      maxCoolerMm: 167
    }
  ]
};

export const POPULAR_BUILDS = [
  {
    id: 'build-budget',
    title: 'Budget Build',
    tag: 'Budget Build',
    price: '₹ 63,997',
    image: '/images/pop_budget.png',
    cpu: 'Intel Core i5-12400',
    gpu: 'RTX 4060 8GB',
    ram: '16GB DDR4-3200',
    storage: '1TB Gen4 NVMe',
    fpsTarget: '1080p 120+ FPS Ultra',
    parts: {
      cpu: {
        id: 'cpu-08',
        category: 'cpu',
        brand: 'Intel',
        name: 'Core i5-12400',
        price: 129.99,
        price_inr: 11049,
        quantity: 1,
        specs: { socket: 'LGA1700', cores: 6, threads: 12, base_clock_ghz: 2.5, boost_clock_ghz: 4.4, tdp_w: 65, integrated_graphics: true }
      },
      gpu: [
        {
          id: 'gpu-10',
          category: 'gpu',
          brand: 'ZOTAC',
          name: 'GAMING GeForce RTX 4060 8GB SOLO',
          price: 259.99,
          price_inr: 22099,
          quantity: 1,
          specs: { chipset: 'GeForce RTX 4060', vram_gb: 8, length_mm: 163, tdp_w: 115, power_connectors: '1x 8-pin' }
        }
      ],
      motherboard: {
        id: 'mb-07',
        category: 'motherboard',
        brand: 'MSI',
        name: 'PRO B660M-A DDR4',
        price: 109.99,
        price_inr: 9349,
        quantity: 1,
        specs: { socket: 'LGA1700', chipset: 'B660', form_factor: 'Micro-ATX', memory_type: 'DDR4', memory_slots: 4, max_memory_gb: 128, m2_slots: 2, sata_ports: 4 }
      },
      ram: [
        {
          id: 'ram-02',
          category: 'ram',
          brand: 'TeamGroup',
          name: 'T-Force Vulcan Z 16GB (2x8GB) DDR4-3200',
          price: 34.99,
          price_inr: 2974,
          quantity: 1,
          specs: { type: 'DDR4', speed_mhz: 3200, modules: 2, capacity_gb: 16, cas_latency: 16 }
        }
      ],
      storage: [
        {
          id: 'storage-03',
          category: 'storage',
          brand: 'Crucial',
          name: 'P3 Plus 1TB',
          price: 62.99,
          price_inr: 5354,
          quantity: 1,
          specs: { type: 'NVMe M.2 SSD', interface: 'PCIe 4.0 x4', capacity_gb: 1000, form_factor: 'M.2 2280' }
        }
      ],
      psu: {
        id: 'psu-02',
        category: 'psu',
        brand: 'MSI',
        name: 'MAG A550BN',
        price: 59.99,
        price_inr: 5099,
        quantity: 1,
        specs: { wattage_w: 550, efficiency: '80+ Bronze', modular: 'Non-Modular', form_factor: 'ATX' }
      },
      cooler: {
        id: 'cooler-05',
        category: 'cooler',
        brand: 'Cooler Master',
        name: 'Hyper 212 Black',
        price: 34.99,
        price_inr: 2974,
        quantity: 1,
        specs: { type: 'Air Cooler', height_mm: 152, supported_sockets: ['AM4', 'AM5', 'LGA1700'], tdp_rating_w: 210 }
      },
      case: {
        id: 'case-04',
        category: 'case',
        brand: 'Fractal Design',
        name: 'Pop Mini Air',
        price: 59.99,
        price_inr: 5099,
        quantity: 1,
        specs: { supported_form_factors: ['Micro-ATX', 'Mini-ITX'], max_gpu_length_mm: 365, max_cooler_height_mm: 170, psu_form_factor: 'ATX' }
      }
    }
  },
  {
    id: 'build-midrange',
    title: 'Mid Range',
    tag: 'Mid Range',
    price: '₹ 1,08,870',
    image: '/images/pop_mid.png',
    cpu: 'AMD Ryzen 5 7600',
    gpu: 'RTX 4070 12GB',
    ram: '32GB DDR5-6000',
    storage: '1TB Gen4 NVMe',
    fpsTarget: '1440p 144+ FPS Max',
    parts: {
      cpu: {
        id: 'cpu-04',
        category: 'cpu',
        brand: 'AMD',
        name: 'Ryzen 5 7600',
        price: 199.99,
        price_inr: 16999,
        quantity: 1,
        specs: { socket: 'AM5', cores: 6, threads: 12, base_clock_ghz: 3.8, boost_clock_ghz: 5.1, tdp_w: 65, integrated_graphics: true }
      },
      gpu: [
        {
          id: 'gpu-06',
          category: 'gpu',
          brand: 'Gigabyte',
          name: 'GeForce RTX 4070 WINDFORCE OC 12G',
          price: 549.99,
          price_inr: 46749,
          quantity: 1,
          specs: { chipset: 'GeForce RTX 4070', vram_gb: 12, length_mm: 261, tdp_w: 200, power_connectors: '1x 8-pin' }
        }
      ],
      motherboard: {
        id: 'mb-05',
        category: 'motherboard',
        brand: 'ASRock',
        name: 'B650M Pro RS',
        price: 149.99,
        price_inr: 12749,
        quantity: 1,
        specs: { socket: 'AM5', chipset: 'B650', form_factor: 'Micro-ATX', memory_type: 'DDR5', memory_slots: 4, max_memory_gb: 192, m2_slots: 3, sata_ports: 4 }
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
          specs: { type: 'DDR5', speed_mhz: 6000, modules: 2, capacity_gb: 32, cas_latency: 30 }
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
          specs: { type: 'NVMe M.2 SSD', interface: 'PCIe 4.0 x4', capacity_gb: 1000, form_factor: 'M.2 2280' }
        }
      ],
      psu: {
        id: 'psu-04',
        category: 'psu',
        brand: 'Corsair',
        name: 'RM750e',
        price: 74.99,
        price_inr: 6374,
        quantity: 1,
        specs: { wattage_w: 750, efficiency: '80+ Gold', modular: 'Fully Modular', form_factor: 'ATX' }
      },
      cooler: {
        id: 'cooler-01',
        category: 'cooler',
        brand: 'Thermalright',
        name: 'Peerless Assassin 120 SE',
        price: 35.90,
        price_inr: 3052,
        quantity: 1,
        specs: { type: 'Air Cooler', height_mm: 155, supported_sockets: ['AM4', 'AM5', 'LGA1700'], tdp_rating_w: 245 }
      },
      case: {
        id: 'case-05',
        category: 'case',
        brand: 'ASUS',
        name: 'Prime AP201',
        price: 74.99,
        price_inr: 6374,
        quantity: 1,
        specs: { supported_form_factors: ['Micro-ATX', 'Mini-ITX'], max_gpu_length_mm: 338, max_cooler_height_mm: 170, psu_form_factor: 'ATX' }
      }
    }
  },
  {
    id: 'build-highend',
    title: 'High End',
    tag: 'High End',
    price: '₹ 1,87,417',
    image: '/images/pop_high.png',
    cpu: 'AMD Ryzen 7 7800X3D',
    gpu: 'RTX 4080 Super 16GB',
    ram: '32GB DDR5-6000 CL30',
    storage: '2TB Gen4 7400MB/s',
    fpsTarget: '4K 120+ FPS Ray Tracing',
    parts: {
      cpu: {
        id: 'cpu-06',
        category: 'cpu',
        brand: 'AMD',
        name: 'Ryzen 7 7800X3D',
        price: 389.99,
        price_inr: 33149,
        quantity: 1,
        specs: { socket: 'AM5', cores: 8, threads: 16, base_clock_ghz: 4.2, boost_clock_ghz: 5.0, tdp_w: 120, integrated_graphics: true }
      },
      gpu: [
        {
          id: 'gpu-04',
          category: 'gpu',
          brand: 'Gigabyte',
          name: 'GeForce RTX 4080 SUPER WINDFORCE V2 16G',
          price: 999.99,
          price_inr: 84999,
          quantity: 1,
          specs: { chipset: 'GeForce RTX 4080 SUPER', vram_gb: 16, length_mm: 330, tdp_w: 320, power_connectors: '1x 16-pin' }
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
        specs: { socket: 'AM5', chipset: 'B650', form_factor: 'ATX', memory_type: 'DDR5', memory_slots: 4, max_memory_gb: 256, m2_slots: 3, sata_ports: 6 }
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
          specs: { type: 'DDR5', speed_mhz: 6000, modules: 2, capacity_gb: 32, cas_latency: 30 }
        }
      ],
      storage: [
        {
          id: 'storage-02',
          category: 'storage',
          brand: 'Samsung',
          name: '990 PRO 2TB',
          price: 159.99,
          price_inr: 13599,
          quantity: 1,
          specs: { type: 'NVMe M.2 SSD', interface: 'PCIe 4.0 x4', capacity_gb: 2000, form_factor: 'M.2 2280' }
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
        specs: { wattage_w: 850, efficiency: '80+ Gold', modular: 'Fully Modular', form_factor: 'ATX' }
      },
      cooler: {
        id: 'cooler-08',
        category: 'cooler',
        brand: 'ARCTIC',
        name: 'Liquid Freezer II 240',
        price: 99.99,
        price_inr: 8499,
        quantity: 1,
        specs: { type: 'AIO Liquid Cooler', height_mm: 53, supported_sockets: ['AM4', 'AM5', 'LGA1700'], tdp_rating_w: 250 }
      },
      case: {
        id: 'case-06',
        category: 'case',
        brand: 'Corsair',
        name: '4000D AIRFLOW',
        price: 104.99,
        price_inr: 8924,
        quantity: 1,
        specs: { supported_form_factors: ['ATX', 'Micro-ATX', 'Mini-ITX'], max_gpu_length_mm: 360, max_cooler_height_mm: 170, psu_form_factor: 'ATX' }
      }
    }
  }
];

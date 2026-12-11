## License & Copyright

![Copyright © 2026 Navneet Sharma — All Rights Reserved](./docs/license-banner.svg)

This project and all original source code, designs, visual assets, and documentation contained in this repository are **proprietary** and protected under applicable copyright laws.

- **Copyright © 2026 Navneet Sharma. All Rights Reserved.**
- **Public Viewing Only:** This repository is publicly visible on GitHub solely for portfolio inspection, technical evaluation, and educational reference. Public visibility does **not** make this project open-source and does **not** grant permission to copy, modify, redistribute, republish, or commercially use any original materials without explicit written authorization from the copyright owner.
- **Full Terms:** See [`LICENSE`](./LICENSE) for the complete proprietary license and restrictions.
- **Third-Party Components:** Third-party frameworks, libraries, and dependencies used in this repository remain the property of their respective owners and are governed by their respective licenses.

---

## Overview

**PcLoom** is a full-stack custom PC build configurator, compatibility analysis engine, and sandbox e-commerce web application (**Live Demo:** [pc-loom.vercel.app](https://pc-loom.vercel.app/)).

Built with a decoupled **React 19 + Vite** frontend (Vercel), **Django 5.1 + Django REST Framework** API backend (Render), and **PostgreSQL** database (Neon), PcLoom lets users browse 80 hardware components across 8 categories, evaluate custom rigs against a 13-rule hardware compatibility engine (socket, memory generation, physical clearances, wattage headroom, and slot capacity), compare specifications side-by-side, generate budget-aware build recommendations, manage JWT-authenticated saved builds and order history, and walk through an end-to-end **Braintree Sandbox (PayPal)** demo checkout flow with server-side amount calculation, payment verification, and idempotent webhook handling.

> **Disclaimer:** PcLoom is an independent portfolio demonstration platform and is not affiliated with, endorsed by, or sponsored by NVIDIA, AMD, Intel, ASUS, or any hardware manufacturer or retailer. All product names and trademarks belong to their respective owners. Specifications and simulated sandbox checkout orders are for demonstration only — no real payments are collected and no physical hardware is sold or shipped.

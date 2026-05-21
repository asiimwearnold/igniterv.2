# igniterv.2 — CarHire & CarShip Platform

> **Unified platform for vehicle rentals, shipping logistics, and mobility management.**  
> Built for scale. Designed for people.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Environment Variables](#environment-variables)
  - [Installation](#installation)
  - [Running Locally](#running-locally)
- [Database Migrations](#database-migrations)
- [Development Workflow](#development-workflow)
- [Roadmap](#roadmap)
- [Security & Access](#security--access)
- [License](#license)

---

## Overview

**igniterv.2** is a private, full-stack mobility platform that combines car hire and vehicle shipping into a single, seamless experience. It serves customers, fleet operators, and logistics teams through a unified web and mobile interface — with a shared backend powering every interaction.

Whether you're booking a vehicle, scheduling a cross-country shipment, or managing a carrier fleet, igniterv.2 handles it end-to-end.

---

## Architecture

The platform follows a **shared backend** model — one API layer serves both the web and mobile clients, ensuring consistency in business logic, authentication, and data.

```
┌─────────────────────────────────────────────────────┐
│                    Clients                           │
│   Web (Next.js + TypeScript)  │  Mobile (React Native) │
└────────────────┬────────────────────────┬────────────┘
                 │                        │
                 ▼                        ▼
┌─────────────────────────────────────────────────────┐
│              Shared Backend API                      │
│          Node.js + Express (Django optional)         │
│  Auth · Booking · Shipping · Tracking · Fleet Mgmt  │
└────────────────────────────┬────────────────────────┘
                             │
          ┌──────────────────┼──────────────────┐
          ▼                  ▼                  ▼
    PostgreSQL /       Google Maps API     Stripe / PayPal
      MongoDB          Logistics APIs      Push Notifications
```

**Deployment:** Docker · Kubernetes · CI/CD pipelines

---

## Features

### 🚗 Car Hire
- Full vehicle catalog with availability and pricing
- Booking management and GPS integration
- Fleet administration dashboard

### 🚢 Car Shipping
- Instant shipping quote generation
- Shipment scheduling and real-time tracking
- Carrier management and dispatch dashboard

### 🌐 Web Application (Next.js)
- SEO-optimised public-facing site
- Customer support chat integration
- Booking and account management portal

### 📱 Mobile App (React Native)
- Cross-platform support (iOS & Android)
- Live shipment tracking with map view
- Push notifications for booking and delivery updates

---

## Tech Stack

| Layer | Technology |
|---|---|
| Web Frontend | Next.js, TypeScript, TailwindCSS |
| Mobile App | React Native (iOS + Android) |
| Backend API | Node.js, Express · Django (optional) |
| Database | PostgreSQL / MongoDB |
| Payments | Stripe, PayPal |
| Maps & Location | Google Maps API |
| Logistics | Third-party Logistics APIs |
| Infrastructure | Docker, Kubernetes, CI/CD |

---

## Getting Started

### Prerequisites

Ensure the following are installed before setting up the project:

- **Node.js** v18+
- **Yarn** or npm
- **PostgreSQL** or **MongoDB** (running locally or via Docker)
- **Docker** *(optional — recommended for containerised setup)*
- **React Native CLI** + Android Studio / Xcode *(for mobile builds)*

---

### Environment Variables

Create a `.env` file in the `/backend` directory and populate the following values:

```env
# Database
DATABASE_URL=postgres://user:password@localhost:5432/carhire

# Auth
JWT_SECRET=your-jwt-secret

# Payments
STRIPE_KEY=your-stripe-key

# Maps
MAPS_API_KEY=your-google-maps-key
```

> ⚠️ Never commit `.env` files to version control. Use `.env.example` as a reference template.

---

### Installation

**1. Clone the repository**

```bash
git clone <private-repo-url>
cd carhire-carship
```

**2. Install dependencies**

Web frontend:
```bash
cd frontend
yarn install
```

Mobile app:
```bash
cd mobile
yarn install
```

Backend:
```bash
cd backend
yarn install
```

---

### Running Locally

Start each service in a separate terminal:

```bash
# Backend API — http://localhost:4000
cd backend && yarn dev

# Web frontend — http://localhost:3000
cd frontend && yarn dev

# Mobile app — connects to backend at http://localhost:4000/api
cd mobile && yarn start
```

---

## Database Migrations

Run migrations after initial setup or when schema changes are pulled:

```bash
cd backend
yarn migrate
```

---

## Development Workflow

| Convention | Standard |
|---|---|
| **Branch naming** | `feature/`, `fix/`, `release/` |
| **Commit messages** | [Conventional Commits](https://www.conventionalcommits.org/) |
| **Pull requests** | Require at least **one reviewer approval** before merge |
| **Code style** | Enforced via ESLint + Prettier (configs in repo root) |

---

## Roadmap

- [x] MVP — Car hire booking + shipping quote generation
- [x] Shared backend API for web and mobile
- [ ] Mobile app with live shipment tracking
- [ ] Loyalty programme and referral system
- [ ] AI-powered customer support chatbot
- [ ] Multi-language support for global markets
- [ ] Advanced analytics dashboard for fleet operators

---

## Security & Access

This repository is **private** and intended for authorised team members only.

- Access is managed via role-based permissions on the version control platform
- All sensitive configeration must be stored in environment variables — never hardcoded
- Follow internal documentation for deployment, testing, and production releases
- Report security issues directly to the platform team — do not open public issues

---

## License

**Proprietary — All Rights Reserved.**

Unauthorised use, reproduction, distribution, or modification of this software is strictly prohibited. See internal legal documentation for full terms.

---

*Built with purpose. Engineered for growth.*

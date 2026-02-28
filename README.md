# Smart Queue Management System

A full-stack digital queue/token management system built with **Node.js**, **Express**, and **Vanilla JavaScript**. It enables real-time queue tracking for users and complete queue control for administrators — powered by a local JSON database.

**Live Demo:** [smart-queue-alpha.vercel.app](https://smart-queue-alpha.vercel.app)

---

## 1. Project Overview

Traditional queuing systems rely on physical tokens and manual counters, leading to confusion, long waits, and poor customer experience. This **Smart Queue Management System** digitizes the entire flow — users generate tokens from a kiosk interface, track their position in real-time, and receive estimated wait times, while administrators manage the queue from a dedicated dashboard.

### Key Highlights

- **Zero-dependency frontend** — pure HTML, CSS, JavaScript
- **Local JSON database** — no external DB setup required
- **Real-time updates** — automatic polling every 3 seconds
- **Professional UI** — dark glassmorphism design with Lucide SVG icons
- **Vercel-ready** — deploys as a serverless function out of the box

---

## 2. Actors

| Actor | Role | Access |
|-------|------|--------|
| **User** | A customer or walk-in visitor who joins the queue | Public kiosk page (`/`) |
| **Admin** | A staff member who manages the queue flow | Admin dashboard (`/admin`) |

---

## 3. Functional Requirements

| ID | Requirement | Actor | API Endpoint |
|----|------------|-------|-------------|
| FR-1 | Generate a new queue token with optional name | User | `POST /token` |
| FR-2 | View current serving token number | User, Admin | `GET /queue/status` |
| FR-3 | View estimated waiting time based on position | User | `GET /queue/status` |
| FR-4 | Call the next token in the queue | Admin | `PUT /queue/next` |
| FR-5 | Reset the entire queue (archive & clear) | Admin | `POST /queue/reset` |
| FR-6 | Maintain immutable history of all queue actions | System | Stored in `queueHistory` |
| FR-7 | Persist user's token across page refreshes | User | LocalStorage |
| FR-8 | Auto-calculate rolling average service time | System | Computed on each serve action |

---

## 4. Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Backend | Node.js + Express | REST API server |
| Database | Local JSON file (`db.json`) | Persistent data storage |
| Frontend | HTML5 + CSS3 + JavaScript | UI and client logic |
| Icons | Lucide Icons (CDN) | Clean SVG icon system |
| Fonts | Google Fonts (Inter, JetBrains Mono) | Typography |
| Deployment | Vercel | Serverless hosting |

---

## 5. Database Schema

The application uses a single `db.json` file with four collections:

### 5.1 Users

Stores basic identity for each token holder.

```json
{
  "id": "uuid",
  "name": "Alice",
  "role": "user",
  "createdAt": "2026-02-19T17:00:00Z"
}
```

### 5.2 Tokens

Each generated token with its full lifecycle status.

```json
{
  "id": "uuid",
  "tokenNumber": 1,
  "userId": "uuid",
  "name": "Alice",
  "status": "waiting",
  "createdAt": "2026-02-19T17:00:00Z",
  "servedAt": null,
  "completedAt": null
}
```

| Status | Meaning |
|--------|---------|
| `waiting` | Token is in the queue, not yet called |
| `serving` | Token is currently being served |
| `served` | Token has been completed |

### 5.3 QueueStatus

Single-record live state of the queue system.

```json
{
  "currentToken": 3,
  "nextTokenNumber": 8,
  "totalServed": 3,
  "avgServiceTime": 120,
  "isActive": true,
  "lastResetAt": null
}
```

### 5.4 QueueHistory

Immutable audit log of every action performed on the queue.

```json
{
  "id": "uuid",
  "action": "served",
  "tokenNumber": 3,
  "name": "Alice",
  "performedBy": "admin",
  "timestamp": "2026-02-19T17:05:00Z"
}
```

| Action | Trigger |
|--------|---------|
| `token_generated` | User generates a new token |
| `called` | Admin calls the next token |
| `served` | Previous token marked complete when next is called |
| `reset` | Admin resets the entire queue |

---

## 6. API Reference

### POST /token

Generate a new queue token.

**Request:**
```json
{ "name": "Alice" }
```

**Response (201):**
```json
{
  "success": true,
  "token": {
    "id": "uuid",
    "tokenNumber": 4,
    "name": "Alice",
    "status": "waiting",
    "createdAt": "..."
  },
  "position": 3,
  "estimatedWait": "6 min"
}
```

---

### GET /queue/status

Retrieve the live state of the queue.

**Response (200):**
```json
{
  "currentToken": 1,
  "nowServing": { "tokenNumber": 1, "name": "Alice" },
  "totalWaiting": 5,
  "totalServed": 2,
  "avgServiceTime": 120,
  "estimatedWaitPerToken": "2 min",
  "isActive": true,
  "waitingList": [ ... ],
  "recentHistory": [ ... ]
}
```

---

### PUT /queue/next

Call the next waiting token. Marks current as served, advances to next.

**Response (200):**
```json
{
  "success": true,
  "served": { "tokenNumber": 1, "name": "Alice" },
  "nowServing": { "tokenNumber": 2, "name": "Bob" },
  "remainingWaiting": 4
}
```

---

### POST /queue/reset

Clear all tokens and reset the queue. Archives everything to history.

**Response (200):**
```json
{
  "success": true,
  "archived": 7,
  "message": "Queue has been reset successfully"
}
```

---

## 7. System Architecture

```
┌─────────────────────────────────────────────────┐
│                   Browser                       │
│                                                 │
│  ┌──────────────────┐  ┌─────────────────────┐  │
│  │   User Kiosk     │  │  Admin Dashboard    │  │
│  │   (index.html)   │  │  (admin.html)       │  │
│  │                  │  │                     │  │
│  │  - Get Token     │  │  - Call Next        │  │
│  │  - View Status   │  │  - Reset Queue      │  │
│  │  - My Token      │  │  - Waiting List     │  │
│  │                  │  │  - History Log      │  │
│  └───────┬──────────┘  └──────────┬──────────┘  │
│          │    Poll every 3s       │             │
└──────────┼────────────────────────┼─────────────┘
           │   HTTP REST API        │
┌──────────┼────────────────────────┼─────────────┐
│          ▼                        ▼             │
│  ┌──────────────────────────────────────────┐   │
│  │          Express Server (server.js)      │   │
│  │  POST /token  GET /queue/status          │   │
│  │  PUT /queue/next  POST /queue/reset      │   │
│  └──────────────────┬───────────────────────┘   │
│                     │                           │
│  ┌──────────────────▼───────────────────────┐   │
│  │        Queue Engine (queue.js)           │   │
│  │  generateToken() │ callNextToken()       │   │
│  │  getQueueStatus()│ resetQueue()          │   │
│  │  getEstimatedWait()                      │   │
│  └──────────────────┬───────────────────────┘   │
│                     │                           │
│  ┌──────────────────▼───────────────────────┐   │
│  │       Database Layer (database.js)       │   │
│  │  readDB() │ writeDB() │ initDB()        │   │
│  │  Local: db.json │ Vercel: in-memory      │   │
│  └──────────────────────────────────────────┘   │
│                 Node.js Server                  │
└─────────────────────────────────────────────────┘
```

---

## 8. UI/UX Design

### Design Principles

- **Dark glassmorphism** — frosted glass cards on a deep navy background
- **Lucide icons** — consistent, clean SVG icon set (no emojis)
- **Micro-animations** — pulse on "Now Serving", slide-in for new tokens, fade for toasts
- **Responsive** — fully mobile-optimized with breakpoints at 768px and 480px

### User Kiosk Page

| Section | Description |
|---------|-------------|
| Now Serving Panel | Large animated display of the current token number |
| Get Token Form | Name input + generate button |
| Your Token Card | Shows assigned number, position, estimated wait, live status |
| Queue Stats | Cards showing waiting count, served count, avg time, current token |
| Recent Activity | Log of recent queue actions |

### Admin Dashboard

| Section | Description |
|---------|-------------|
| Now Serving Panel | Current token with Call Next and Reset buttons |
| Queue Overview | Stat cards with live counters |
| Waiting List | Table of all waiting tokens with wait time |
| Queue History | Scrollable log of all actions |
| Reset Modal | Confirmation dialog before clearing the queue |

---

## 9. Project Structure

```
smart-queue-management/
├── server.js                # Express server + API routes
├── package.json             # Project manifest
├── vercel.json              # Vercel deployment config
├── db.json                  # Local JSON database (auto-created)
├── modules/
│   ├── database.js          # Read/write JSON database layer
│   └── queue.js             # Queue business logic engine
└── public/
    ├── index.html           # User kiosk page
    ├── admin.html           # Admin dashboard page
    ├── css/
    │   └── style.css        # Full design system stylesheet
    └── js/
        ├── user.js          # User page client logic
        └── admin.js         # Admin page client logic
```

---

## 10. How to Run

### Local Development

```bash
# Install dependencies
npm install

# Start server
npm start

# Open in browser
# User:  http://localhost:3000
# Admin: http://localhost:3000/admin
```

### Deploy to Vercel

```bash
npx vercel deploy --yes --name smart-queue
```

---

## 11. Future Enhancements

| Feature | Description |
|---------|------------|
| WebSocket real-time | Replace polling with live WebSocket updates |
| Sound notifications | Audio alert when user's token is called |
| SMS/WhatsApp alerts | Notify users via phone when their turn is near |
| Multi-counter support | Multiple service counters with parallel queues |
| Admin authentication | Login-protected admin panel |
| Analytics dashboard | Wait time charts, peak hours, throughput metrics |
| QR code tokens | Generate QR codes for each token for scanning |
| Priority queue | VIP or priority tokens that skip ahead |
| Persistent database | MongoDB/PostgreSQL for production deployments |
#   S m a r t - Q u e u e - H o s p i t a l - M a n a g m e n t - S y s t e m  
 #   S m a r t - Q u e u e - H o s p i t a l - M a n a g m e n t - S y s t e m  
 
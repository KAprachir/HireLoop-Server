# HireLoop Backend operational engine 🌀
### **Express API Service & MongoDB Query Processor**

This is the backend service for HireLoop, an AI-native career platform and job marketplace. It handles the MongoDB database interactions, role-based route protection middlewares, payment notifications, job indexing, application tracking, and admin moderation features.

---

## 🔗 Live Service Link

- **Production API URL:** [https://hire-loop-server-theta.vercel.app](https://hire-loop-server-theta.vercel.app)
- **Frontend App URL:** [https://hire-loop-client-eta.vercel.app](https://hire-loop-client-eta.vercel.app)

---

## 🛠️ Tech Stack & Dependencies

- **Runtime:** Node.js (v18+)
- **Framework:** Express.js (v5.2)
- **Database:** MongoDB (utilizing native drivers v7.2)
- **CORS:** Configuration matrix for frontend cross-origin requests
- **Environment Variables:** Dotenv configuration loader

---

## 🔒 Permission & Middlewares Layer

All protected endpoints enforce structural session validation via session tables:
1. `verifyToken` — Decodes token, validates user sessions against MongoDB session collection, and injects `req.user`.
2. `verfySeeker` — Blocks non-seeker requests (HTTP 403).
3. `verifRecruiter` — Blocks non-recruiter requests (HTTP 403).
4. `verifyAdmin` — Blocks non-admin requests (HTTP 403).

---

## 📡 API Endpoints Matrix

### **1. Users Endpoint**
- `GET /api/users` (Protected, Admin only) — Fetch list of all registered users.
- `PATCH /api/users/:id` (Protected, Admin only) — Modify user permission role or state.

### **2. Jobs Endpoint**
- `GET /api/jobs` (Public) — Query dynamic list of jobs with query filters (`search`, `jobType`, `jobCategory`, `isRemote`, `companyId`, `status`) and dynamic pagination.
- `GET /api/jobs/:id` (Public) — Fetch details of a single job.
- `POST /api/jobs` (Protected, Recruiter only) — Create a new job listing.

### **3. Applications Endpoint**
- `GET /api/applications` (Protected) — Fetch job applications. Recruiters/Seekers can only fetch their related entries.
- `POST /api/applications` (Protected, Seeker only) — Submit an application for a job.

### **4. Companies Endpoint**
- `GET /api/companies` (Protected, Admin only) — View all registered corporate profile entries.
- `GET /api/my/companies` (Protected) — Fetch the logged-in recruiter's company profile.
- `POST /api/companies` (Protected, Recruiter only) — Create a corporate profile.
- `PATCH /api/companies/:id` (Protected, Admin only) — Vetting portal (Approve/Reject company state).

### **5. Plans & Billing Endpoint**
- `GET /api/plans` (Public) — Retrieve package tiers.
- `POST /api/subscriptions` (Protected) — Record active payment state and user plan upgrade.

---

## ⚙️ Running Locally

### 1. Set Up Variables (`.env`)
Create a `.env` in the root of the server directory:
```env
MONGO_DB_URI=your_mongodb_connection_uri
PORT=5000
```

### 2. Install and Start
```bash
npm install
npm start
```
The backend server will list on port `5000`.

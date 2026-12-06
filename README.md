# Gatehouse Visitor Management System

A dark-mode visitor operations app built with React, Vite, Tailwind CSS, Express, MongoDB/Mongoose, Socket.io, `qrcode`, and `html5-qrcode`.

## Requirements

- Node.js 18 or newer and npm
- MongoDB Community Server running locally, or a MongoDB connection string
- A modern browser; camera scanning requires camera permission and a secure context (`localhost` or HTTPS)

## Run locally

From the project root in PowerShell:

1. Install the root and app dependencies:

   ```powershell
   npm install
   ```

2. Configure the backend:

   ```powershell
   Copy-Item .\vms\backend\.env.example .\vms\backend\.env
   ```

   The defaults use `mongodb://127.0.0.1:27017/visitor_management` and port `5000`. Change `MONGO_URI` if MongoDB runs elsewhere. Hosts are automatically seeded when the Host collection is empty.

3. Start MongoDB Community Server if it is not already running.

4. Start both apps:

   ```powershell
   npm run dev
   ```

   Or use separate terminals:

   ```powershell
   npm --prefix .\vms\backend run dev
   npm --prefix .\vms\frontend run dev
   ```

5. Open the Vite URL printed in the terminal (normally `http://localhost:5173`). The Vite development proxy forwards `/api` and Socket.io traffic to `http://localhost:5000`.

To run the backend or frontend independently, use `npm --prefix .\vms\backend start` or `npm --prefix .\vms\frontend run build`. For a frontend hosted separately, copy `vms/frontend/.env.example` to `.env` and set `VITE_API_URL` to the backend origin. Set backend `CLIENT_ORIGIN` to the allowed frontend origin(s), comma-separated.

## 60-second demo checklist

1. Submit a visitor using any name and department for the host. A Pending request and QR pass are created immediately.
2. Open **Dashboard** and approve the request; confirm the status updates live.
3. Open **Scanner** and scan the pass (or upload its PNG). The first scan checks the Approved visitor in; the next scan checks them out.
4. Try scanning a Pending or Rejected request. The scanner shows a prominent Access Denied warning and does not change its status.
5. Return to the dashboard and confirm the status, check-in/check-out time, and live visit counts.

## API overview

- `GET /api/health`, `GET /api/hosts`
- `POST /api/visits/checkin`, `GET /api/visits`, `GET /api/visits/:id`
- `POST /api/visits/scan` or `PATCH /api/visits/:id/scan`
- `PATCH /api/visits/:id/status`, `DELETE /api/visits/:id`

New visitors emit `visit_created`; status changes emit `status_updated`; deletion emits `visit_deleted`. The legacy `new_visitor` event is also emitted for compatibility.

## Deployment notes

Keep MongoDB private, use HTTPS, set explicit `CLIENT_ORIGIN` and `VITE_API_URL` values, and provide environment variables through the hosting platform rather than committing `.env` files. This project does not include user authentication or role-based authorization; add those controls before exposing approval, deletion, or visitor data endpoints to an untrusted network.

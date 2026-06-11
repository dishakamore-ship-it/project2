# NeuroShield AI

A futuristic AI Content Moderation & Hallucination Detection Dashboard built with Node.js, Express, MongoDB, HTML, CSS, and JavaScript.

## Features
- Animated Jarvis-like landing page
- AI moderation panel with hallucination detection
- Report history stored in MongoDB
- Admin dashboard with forbidden word management and export
- Live activity timeline and ASTRA holographic assistant

## Run locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Start MongoDB locally and run:
   ```bash
   npm start
   ```
3. Open `http://localhost:4000`

## Admin access
- Default admin user: `admin`
- Default password: `admin123`
- Admin page: `http://localhost:4000/admin`

## API Endpoints
- `POST /api/analyze`
- `GET /api/history`
- `DELETE /api/history/:id`
- `POST /api/login`
- `POST /api/register`
- `GET /api/admin/reports`
- `GET /api/admin/forbidden-words`
- `POST /api/admin/forbidden-words`
- `DELETE /api/admin/forbidden-words/:id`
- `GET /api/export/json`
- `GET /api/export/csv`

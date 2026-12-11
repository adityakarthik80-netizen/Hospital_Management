# Hospital Management System (MERN)

A teaching/demo MERN project with Patient, Doctor and Receptionist roles, phone OTP login through MSG91, JWT authentication, protected React routes, and administrator approval for staff accounts.

## Requirements
- Node.js 18+
- MongoDB local instance or MongoDB Atlas
- npm

## 1. Backend setup
```bash
cd backend
cp .env.example .env
npm install
npm run dev
```
Edit `.env` and set `MONGO_URI`, `JWT_SECRET`, `ADMIN_API_KEY`, `MSG91_AUTHKEY`, `MSG91_WIDGET_ID`, and `MSG91_TOKEN_AUTH`. Configure a Mobile Number OTP Widget in MSG91. The API runs at `http://localhost:5000`.

## 2. Frontend setup
In another terminal:
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Open the Vite URL, usually `http://localhost:5173`.

## 3. Demo sequence
1. Register a Patient with a phone number. Ten-digit Indian mobile numbers use country code 91 automatically; other numbers must include their country code. Patient accounts are active immediately.
2. Register a Doctor or Receptionist. Their status is `pending`.
3. Approve a staff account using the admin endpoint (see below).
4. Log in using the registered phone number. The backend asks MSG91 to send the OTP to that account's phone.
5. Enter the OTP in the login form; the backend verifies the MSG91 access token and checks its request ID against the server-signed login challenge before creating a JWT.
6. Successful verification routes the user to their role dashboard.
7. Use Logout to clear the browser token.

## 4. Admin approval (trusted administrative process)
The admin key is a server-side secret. Do not expose it in the React app or commit it to Git.
```bash
curl -X PATCH http://localhost:5000/api/admin/users/USER_ID/approve \
  -H "x-admin-key: YOUR_ADMIN_API_KEY"
```
List pending staff:
```bash
curl http://localhost:5000/api/admin/pending \
  -H "x-admin-key: YOUR_ADMIN_API_KEY"
```
For a real deployment, replace this bootstrap endpoint with an audited admin account, MFA, access policies and approval logs. Never give the admin key to ordinary users.

## API
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/register` | Register patient/doctor/receptionist |
| POST | `/api/auth/login` | Validate phone and role, send OTP through MSG91, and create a signed challenge bound to the provider request ID |
| POST | `/api/auth/verify-otp` | Verify the MSG91 access token and its challenge-bound request ID, then return JWT |
| GET | `/api/auth/otp-config` | Return public MSG91 widget settings for the client SDK |
| GET | `/api/users/me` | Current authenticated user |
| GET | `/api/admin/pending` | List pending doctor/receptionist accounts |
| PATCH | `/api/admin/users/:id/approve` | Approve staff account |
| GET | `/api/health` | Health check |

## Postman
Import `postman/Hospital-Management.postman_collection.json`. Set collection variables:
- `baseUrl` = `http://localhost:5000`
- `name`, `email`, `password`, and `phone`
- `adminKey` = value of `ADMIN_API_KEY`

The Login request asks MSG91 to send an OTP and saves the signed challenge and provider request ID. Complete verification in the web app, then set the Postman `accessToken` variable to the MSG91-issued access token to call the Verify request. The returned JWT is saved as `token`. Admin endpoints use `x-admin-key: {{adminKey}}`.

## Security notes
This is an educational starter, not a production-ready hospital system. For production:
- Store JWTs in secure, HttpOnly, SameSite cookies rather than localStorage; add CSRF protections as appropriate.
- Use HTTPS, rate limiting, helmet, strict CORS, audit logs and secret management.
- Keep the MSG91 account Authkey in the backend `.env`; only the widget ID and widget token are exposed to the OTP SDK.
- Add OTP attempt limits, resend throttling, monitoring and account recovery.
- Add validated schemas, tests, backups, least-privilege database credentials and privacy/compliance review.
- Do not store patient clinical data until appropriate security and legal controls are in place.

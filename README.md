# FreelanceTracker — Enhanced Edition

A premium freelance management SaaS with email/phone verification, user profiles, and account security.

## ✨ What's New

### 🔐 Email Verification
- 6-digit OTP sent to user's email on registration
- 10-minute OTP expiry with 60-second resend cooldown
- Beautiful OTP input UI with auto-focus and paste support
- Verification states: sent → verified → expired handled cleanly

### 📱 Phone Verification
- Add phone number and verify via 6-digit SMS OTP
- Ready to plug in Twilio / Firebase Auth (see `routes/auth.js`)
- Same cooldown system as email verification
- `phoneVerified`, `phoneVerifiedAt` stored in DB

### 👤 Premium Profile Page (`/profile`)
- **Profile tab** — view/edit name, username, email, phone, hourly rate
- **Security tab** — trust score bar, checklist, last login, activity log
- **Verification tab** — dedicated email + phone OTP flows
- Profile photo upload (base64, <2MB), instant preview, remove option
- Change password with current password confirmation
- Delete account with password confirmation modal
- Verification badges next to user's name

### 🧭 Navigation
- Profile link added to sidebar
- Sidebar avatar reflects uploaded profile photo
- Clicking sidebar user info navigates to profile

## 🗂 Project Structure

```
freelance-tracker/
├── backend/
│   ├── middleware/
│   │   └── auth.js              # JWT authentication middleware
│   ├── models/
│   │   └── User.js              # Enhanced with verification fields
│   ├── routes/
│   │   └── auth.js              # All auth + profile + verification endpoints
│   ├── .env.example
│   └── server.js                # 5MB body limit for profile images
└── frontend/
    └── src/
        ├── App.jsx              # Profile + VerifyEmail routes added
        ├── api.js               # DELETE with body support
        ├── components/
        │   ├── Layout.jsx       # Profile nav + avatar image support
        │   ├── OtpInput.jsx     # Premium 6-cell OTP input component
        │   └── OtpInput.css
        └── pages/
            ├── Profile.jsx      # Full profile page (3 tabs)
            ├── Profile.css
            └── VerifyEmail.jsx  # Standalone email verify page
```

## 🧑‍💻 User Model Fields Added

```js
username         // @handle
profileImage     // base64 string or URL
emailVerified    // Boolean
emailVerifiedAt  // Date
emailOtp         // Hashed OTP (hidden from JSON)
emailOtpExpiry   // Date
emailOtpSentAt   // Date (for cooldown)
phoneNumber      // String
phoneVerified    // Boolean
phoneVerifiedAt  // Date
phoneOtp         // Hidden from JSON
phoneOtpExpiry   // Date
phoneOtpSentAt   // Date (for cooldown)
lastLoginAt      // Date
```

## 🔌 API Endpoints

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | — | Register + auto-send email OTP |
| POST | `/api/auth/login` | — | Login, updates `lastLoginAt` |
| GET | `/api/auth/me` | ✓ | Get current user |
| PUT | `/api/auth/profile` | ✓ | Update profile / photo |
| PUT | `/api/auth/change-password` | ✓ | Change password |
| DELETE | `/api/auth/account` | ✓ | Delete account (password required) |
| POST | `/api/auth/send-email-otp` | ✓ | Send/resend email OTP |
| POST | `/api/auth/verify-email` | ✓ | Verify email OTP |
| POST | `/api/auth/send-phone-otp` | ✓ | Send/resend SMS OTP |
| POST | `/api/auth/verify-phone` | ✓ | Verify phone OTP |

## 🚀 Getting Started

```bash
# Backend
cd backend
cp .env.example .env   # fill in your secrets
npm install
npm run dev

# Frontend
cd frontend
npm install
npm run dev
```

## 📡 Connecting Real Email/SMS Providers

**Email (Nodemailer + Gmail):**
```js
// In backend/routes/auth.js, replace sendEmailOtp():
const nodemailer = require('nodemailer')
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
})
await transporter.sendMail({
  to: email,
  subject: 'Verify your FreelanceTracker email',
  html: `<p>Your code: <strong>${otp}</strong> (expires in 10 minutes)</p>`
})
```

**SMS (Twilio):**
```js
// In backend/routes/auth.js, replace sendSmsOtp():
const twilio = require('twilio')
const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
await client.messages.create({
  to: phone,
  from: process.env.TWILIO_FROM,
  body: `Your FreelanceTracker code: ${otp}`
})
```

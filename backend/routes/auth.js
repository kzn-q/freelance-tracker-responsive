const router  = require('express').Router()
const jwt     = require('jsonwebtoken')
const nodemailer = require('nodemailer')
const User    = require('../models/User')
const { authenticate } = require('../middleware/auth')

// ─── helpers ────────────────────────────────────────────────────────────────

function makeToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET || 'dev_secret', { expiresIn: '30d' })
}

function generateOtp() {
  // 6-digit cryptographically-enough random number
  return String(Math.floor(100000 + Math.random() * 900000))
}

// ─── email transport (nodemailer) ────────────────────────────────────────────

function createTransporter() {
  // Only create if credentials are set
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })
}

async function sendEmailOtp(email, otp) {
  const transporter = createTransporter()

  if (!transporter) {
    // DEV MODE: no SMTP configured → print to console so you can test
    console.log('\n╔══════════════════════════════════════╗')
    console.log('║       DEV MODE — EMAIL OTP           ║')
    console.log(`║  To:   ${email.padEnd(30)}║`)
    console.log(`║  Code: ${otp.padEnd(30)}║`)
    console.log('║  (set SMTP_USER + SMTP_PASS to send) ║')
    console.log('╚══════════════════════════════════════╝\n')
    return
  }

  const fromName = process.env.FROM_NAME || 'FreelanceTracker'

  await transporter.sendMail({
    from: `"${fromName}" <${process.env.SMTP_USER}>`,
    to: email,
    subject: `${otp} – Your FreelanceTracker verification code`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;background:#17171a;color:#e8e8ed;padding:40px;border-radius:12px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:28px;">
          <div style="width:36px;height:36px;background:#c8f135;border-radius:8px;display:flex;align-items:center;justify-content:center;font-weight:800;color:#0e0e10;font-size:14px;">FT</div>
          <span style="font-weight:700;font-size:16px;">FreelanceTracker</span>
        </div>
        <h2 style="margin:0 0 8px;font-size:22px;font-weight:700;">Verify your email</h2>
        <p style="color:#7a7a8a;margin:0 0 28px;font-size:15px;">Enter this code in the app to verify your email address.</p>
        <div style="background:#1f1f24;border:1px solid #2a2a30;border-radius:10px;padding:24px;text-align:center;margin-bottom:24px;">
          <div style="font-size:36px;font-weight:800;letter-spacing:10px;color:#c8f135;font-family:monospace;">${otp}</div>
          <p style="color:#7a7a8a;font-size:13px;margin:10px 0 0;">Expires in 10 minutes</p>
        </div>
        <p style="color:#4a4a58;font-size:12px;margin:0;">If you didn't request this, ignore this email.</p>
      </div>
    `,
    text: `Your FreelanceTracker verification code: ${otp}\n\nExpires in 10 minutes.`,
  })
}

async function sendSmsOtp(phone, otp) {
  // ── Twilio (uncomment + install twilio package to enable) ──────────────────
  // const twilio = require('twilio')
  // if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
  //   const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
  //   await client.messages.create({
  //     to: phone,
  //     from: process.env.TWILIO_FROM,
  //     body: `Your FreelanceTracker verification code: ${otp} (expires in 10 min)`,
  //   })
  //   return
  // }

  // DEV MODE fallback
  console.log('\n╔══════════════════════════════════════╗')
  console.log('║        DEV MODE — SMS OTP            ║')
  console.log(`║  To:   ${phone.padEnd(30)}║`)
  console.log(`║  Code: ${otp.padEnd(30)}║`)
  console.log('║  (configure Twilio to send real SMS) ║')
  console.log('╚══════════════════════════════════════╝\n')
}

// ─── routes ─────────────────────────────────────────────────────────────────

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, hourlyRate } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email and password are required' })
    }

    const existing = await User.findOne({ email })
    if (existing) {
      return res.status(400).json({ message: 'Email already in use' })
    }

    // Create user — password gets hashed by pre-save hook
    const user = await User.create({ name, email, password, hourlyRate: hourlyRate || 75 })

    // Generate OTP and save using updateOne to avoid triggering pre-save hook again
    const otp = generateOtp()
    await User.updateOne({ _id: user._id }, {
      emailOtp: otp,
      emailOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
      emailOtpSentAt: new Date(),
    })

    // Send email (non-blocking — don't fail registration if email fails)
    sendEmailOtp(email, otp).catch(err => console.error('Email send error:', err))

    const token = makeToken(user._id)
    res.status(201).json({ user, token })
  } catch (e) {
    console.error('register error:', e)
    res.status(500).json({ message: 'Registration failed' })
  }
})

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const user = await User.findOne({ email })
    if (!user) return res.status(401).json({ message: 'Invalid email or password' })

    const ok = await user.comparePassword(password)
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' })

    // Update lastLoginAt without triggering pre-save
    await User.updateOne({ _id: user._id }, { lastLoginAt: new Date() })
    user.lastLoginAt = new Date()

    const token = makeToken(user._id)
    res.json({ user, token })
  } catch (e) {
    console.error('login error:', e)
    res.status(500).json({ message: 'Login failed' })
  }
})

// POST /api/auth/send-email-otp  (authenticated)
router.post('/send-email-otp', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    if (user.emailVerified) return res.status(400).json({ message: 'Email already verified' })

    // 60-second cooldown
    if (user.emailOtpSentAt) {
      const elapsed = Date.now() - new Date(user.emailOtpSentAt).getTime()
      if (elapsed < 60_000) {
        const wait = Math.ceil((60_000 - elapsed) / 1000)
        return res.status(429).json({ message: `Please wait ${wait}s before resending`, cooldown: wait })
      }
    }

    const otp = generateOtp()
    // Use updateOne to avoid pre-save password re-hash
    await User.updateOne({ _id: user._id }, {
      emailOtp: otp,
      emailOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
      emailOtpSentAt: new Date(),
    })

    await sendEmailOtp(user.email, otp)
    res.json({ message: 'Verification code sent to your email' })
  } catch (e) {
    console.error('send-email-otp error:', e)
    res.status(500).json({ message: 'Failed to send verification code' })
  }
})

// POST /api/auth/verify-email  (authenticated)
router.post('/verify-email', authenticate, async (req, res) => {
  try {
    const { otp } = req.body
    if (!otp) return res.status(400).json({ message: 'OTP code is required' })

    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    if (user.emailVerified) return res.status(400).json({ message: 'Email already verified' })

    if (!user.emailOtp) {
      return res.status(400).json({ message: 'No verification code found. Please request a new one.' })
    }
    if (!user.emailOtpExpiry || new Date() > new Date(user.emailOtpExpiry)) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' })
    }
    if (user.emailOtp !== String(otp).trim()) {
      return res.status(400).json({ message: 'Invalid verification code' })
    }

    await User.updateOne({ _id: user._id }, {
      emailVerified: true,
      emailVerifiedAt: new Date(),
      emailOtp: null,
      emailOtpExpiry: null,
    })

    // Return fresh user from DB
    const updated = await User.findById(req.userId)
    res.json({ message: 'Email verified successfully!', user: updated })
  } catch (e) {
    console.error('verify-email error:', e)
    res.status(500).json({ message: 'Verification failed' })
  }
})

// POST /api/auth/send-phone-otp  (authenticated)
router.post('/send-phone-otp', authenticate, async (req, res) => {
  try {
    const { phoneNumber } = req.body
    if (!phoneNumber) return res.status(400).json({ message: 'Phone number is required' })

    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    // 60-second cooldown
    if (user.phoneOtpSentAt) {
      const elapsed = Date.now() - new Date(user.phoneOtpSentAt).getTime()
      if (elapsed < 60_000) {
        const wait = Math.ceil((60_000 - elapsed) / 1000)
        return res.status(429).json({ message: `Please wait ${wait}s before resending`, cooldown: wait })
      }
    }

    const otp = generateOtp()
    await User.updateOne({ _id: user._id }, {
      phoneNumber,
      phoneVerified: false,
      phoneOtp: otp,
      phoneOtpExpiry: new Date(Date.now() + 10 * 60 * 1000),
      phoneOtpSentAt: new Date(),
    })

    await sendSmsOtp(phoneNumber, otp)
    res.json({ message: 'Verification code sent to your phone' })
  } catch (e) {
    console.error('send-phone-otp error:', e)
    res.status(500).json({ message: 'Failed to send verification code' })
  }
})

// POST /api/auth/verify-phone  (authenticated)
router.post('/verify-phone', authenticate, async (req, res) => {
  try {
    const { otp } = req.body
    if (!otp) return res.status(400).json({ message: 'OTP code is required' })

    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    if (!user.phoneOtp) {
      return res.status(400).json({ message: 'No verification code found. Please request a new one.' })
    }
    if (!user.phoneOtpExpiry || new Date() > new Date(user.phoneOtpExpiry)) {
      return res.status(400).json({ message: 'Verification code has expired. Please request a new one.' })
    }
    if (user.phoneOtp !== String(otp).trim()) {
      return res.status(400).json({ message: 'Invalid verification code' })
    }

    await User.updateOne({ _id: user._id }, {
      phoneVerified: true,
      phoneVerifiedAt: new Date(),
      phoneOtp: null,
      phoneOtpExpiry: null,
    })

    const updated = await User.findById(req.userId)
    res.json({ message: 'Phone verified successfully!', user: updated })
  } catch (e) {
    console.error('verify-phone error:', e)
    res.status(500).json({ message: 'Verification failed' })
  }
})

// GET /api/auth/me  (authenticated)
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })
    res.json({ user })
  } catch (e) {
    res.status(500).json({ message: 'Failed to fetch user' })
  }
})

// PUT /api/auth/profile  (authenticated)
router.put('/profile', authenticate, async (req, res) => {
  try {
    const { name, username, email, phoneNumber, hourlyRate, profileImage } = req.body
    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const updates = {}

    if (email !== undefined && email !== user.email) {
      const existing = await User.findOne({ email })
      if (existing) return res.status(400).json({ message: 'Email already in use' })
      updates.email = email
      updates.emailVerified = false
      updates.emailVerifiedAt = null
    }
    if (username !== undefined && username !== user.username) {
      if (username) {
        const existing = await User.findOne({ username: username.toLowerCase() })
        if (existing && String(existing._id) !== String(user._id)) {
          return res.status(400).json({ message: 'Username already taken' })
        }
      }
      updates.username = username ? username.toLowerCase() : username
    }
    if (name !== undefined) updates.name = name
    if (phoneNumber !== undefined) {
      if (phoneNumber !== user.phoneNumber) {
        updates.phoneVerified = false
        updates.phoneVerifiedAt = null
      }
      updates.phoneNumber = phoneNumber
    }
    if (hourlyRate !== undefined) updates.hourlyRate = hourlyRate
    if (profileImage !== undefined) updates.profileImage = profileImage

    // Use findByIdAndUpdate to avoid pre-save hook
    const updated = await User.findByIdAndUpdate(req.userId, updates, { new: true })
    res.json({ user: updated, message: 'Profile updated successfully' })
  } catch (e) {
    console.error('profile update error:', e)
    res.status(500).json({ message: 'Failed to update profile' })
  }
})

// PUT /api/auth/change-password  (authenticated)
router.put('/change-password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' })
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' })
    }

    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const ok = await user.comparePassword(currentPassword)
    if (!ok) return res.status(400).json({ message: 'Current password is incorrect' })

    // Use user.save() here — we WANT the pre-save hook to hash the new password
    user.password = newPassword
    await user.save()
    res.json({ message: 'Password changed successfully' })
  } catch (e) {
    console.error('change-password error:', e)
    res.status(500).json({ message: 'Failed to change password' })
  }
})

// DELETE /api/auth/account  (authenticated)
router.delete('/account', authenticate, async (req, res) => {
  try {
    const { password } = req.body
    if (!password) return res.status(400).json({ message: 'Password confirmation required' })

    const user = await User.findById(req.userId)
    if (!user) return res.status(404).json({ message: 'User not found' })

    const ok = await user.comparePassword(password)
    if (!ok) return res.status(400).json({ message: 'Incorrect password' })

    await User.findByIdAndDelete(req.userId)
    res.json({ message: 'Account deleted successfully' })
  } catch (e) {
    console.error('delete-account error:', e)
    res.status(500).json({ message: 'Failed to delete account' })
  }
})

module.exports = router

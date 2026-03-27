const mongoose = require('mongoose')
const bcrypt   = require('bcryptjs')

const userSchema = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:      { type: String, required: true },
  username:      { type: String, trim: true, lowercase: true, default: null, sparse: true },
  hourlyRate:    { type: Number, default: 75 },
  profileImage:  { type: String, default: null },

  // Email verification
  emailVerified:    { type: Boolean, default: false },
  emailVerifiedAt:  { type: Date,    default: null },
  emailOtp:         { type: String,  default: null },
  emailOtpExpiry:   { type: Date,    default: null },
  emailOtpSentAt:   { type: Date,    default: null },

  // Phone verification
  phoneNumber:      { type: String,  trim: true, default: null },
  phoneVerified:    { type: Boolean, default: false },
  phoneVerifiedAt:  { type: Date,    default: null },
  phoneOtp:         { type: String,  default: null },
  phoneOtpExpiry:   { type: Date,    default: null },
  phoneOtpSentAt:   { type: Date,    default: null },

  lastLoginAt:      { type: Date,    default: null },
}, { timestamps: true })

// Hash password ONLY when it is actually being changed
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next()
  this.password = await bcrypt.hash(this.password, 10)
  next()
})

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password)
}

// Strip sensitive fields from every JSON response sent to the client
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password
    delete ret.emailOtp
    delete ret.emailOtpExpiry
    delete ret.phoneOtp
    delete ret.phoneOtpExpiry
    return ret
  },
})

module.exports = mongoose.model('User', userSchema)

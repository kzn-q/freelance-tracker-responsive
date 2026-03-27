const mongoose = require('mongoose')

const projectSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true, trim: true },
  client: { type: String, trim: true },
  hourlyRate: { type: Number, default: 75 },
  color: { type: String, default: '#c8f135' },
  status: { type: String, enum: ['active', 'paused', 'completed'], default: 'active' },
  notes: { type: String },
}, { timestamps: true })

module.exports = mongoose.model('Project', projectSchema)

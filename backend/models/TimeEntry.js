const mongoose = require('mongoose')

const timeEntrySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
  description: { type: String, trim: true },
  minutes: { type: Number, required: true, min: 1 },
  date: { type: Date, required: true, default: Date.now },
}, { timestamps: true })

module.exports = mongoose.model('TimeEntry', timeEntrySchema)

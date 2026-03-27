const mongoose = require('mongoose')

const invoiceSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  dateFrom: { type: Date, required: true },
  dateTo: { type: Date, required: true },
  totalMinutes: { type: Number, required: true },
  hourlyRate: { type: Number, required: true },
  total: { type: Number, required: true },
  status: { type: String, enum: ['draft', 'sent', 'paid', 'void'], default: 'sent' },
  // store snapshot of entries at time of invoice creation
  entryIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'TimeEntry' }],
}, { timestamps: true })

module.exports = mongoose.model('Invoice', invoiceSchema)

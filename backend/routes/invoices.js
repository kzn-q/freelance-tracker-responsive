const router = require('express').Router()
const { authenticate: auth } = require('../middleware/auth')
const Invoice = require('../models/Invoice')
const TimeEntry = require('../models/TimeEntry')
const Project = require('../models/Project')

router.use(auth)

// GET /api/invoices
router.get('/', async (req, res) => {
  try {
    const invoices = await Invoice.find({ user: req.userId })
      .populate('project', 'name client color')
      .sort({ createdAt: -1 })
    res.json({ invoices })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// GET /api/invoices/preview - check hours before generating
router.get('/preview', async (req, res) => {
  try {
    const { project, from, to } = req.query
    if (!project || !from || !to) {
      return res.status(400).json({ message: 'project, from, and to are required' })
    }

    const proj = await Project.findOne({ _id: project, user: req.userId })
    if (!proj) return res.status(404).json({ message: 'Project not found' })

    const entries = await TimeEntry.find({
      user: req.userId,
      project,
      date: { $gte: new Date(from), $lte: new Date(to + 'T23:59:59') },
    })

    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0)
    const total = (totalMinutes / 60) * proj.hourlyRate

    res.json({
      totalMinutes,
      hourlyRate: proj.hourlyRate,
      total,
      entryCount: entries.length,
    })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// POST /api/invoices
router.post('/', async (req, res) => {
  try {
    const { projectId, dateFrom, dateTo } = req.body

    const proj = await Project.findOne({ _id: projectId, user: req.userId })
    if (!proj) return res.status(404).json({ message: 'Project not found' })

    const entries = await TimeEntry.find({
      user: req.userId,
      project: projectId,
      date: { $gte: new Date(dateFrom), $lte: new Date(dateTo + 'T23:59:59') },
    })

    if (entries.length === 0) {
      return res.status(400).json({ message: 'No time entries found for this period' })
    }

    const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0)
    const total = (totalMinutes / 60) * proj.hourlyRate

    const invoice = await Invoice.create({
      user: req.userId,
      project: projectId,
      dateFrom: new Date(dateFrom),
      dateTo: new Date(dateTo),
      totalMinutes,
      hourlyRate: proj.hourlyRate,
      total,
      entryIds: entries.map(e => e._id),
      status: 'sent',
    })

    const populated = await invoice.populate('project', 'name client color')
    res.status(201).json({ invoice: populated })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// PUT /api/invoices/:id - update status
router.put('/:id', async (req, res) => {
  try {
    const { status } = req.body
    const invoice = await Invoice.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { status },
      { new: true }
    ).populate('project', 'name client color')

    if (!invoice) return res.status(404).json({ message: 'Invoice not found' })
    res.json({ invoice })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

module.exports = router

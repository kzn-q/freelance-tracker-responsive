const router = require('express').Router()
const { authenticate: auth } = require('../middleware/auth')
const TimeEntry = require('../models/TimeEntry')
const Project = require('../models/Project')
const Invoice = require('../models/Invoice')

router.use(auth)

// GET /api/stats
router.get('/', async (req, res) => {
  try {
    const userId = req.userId

    const now = new Date()
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59)

    // entries this month
    const monthEntries = await TimeEntry.find({
      user: userId,
      date: { $gte: monthStart, $lte: monthEnd }
    }).populate('project', 'hourlyRate')

    const minutesThisMonth = monthEntries.reduce((sum, e) => sum + e.minutes, 0)
    const earnedThisMonth = monthEntries.reduce((sum, e) => {
      const rate = e.project?.hourlyRate || 0
      return sum + (e.minutes / 60) * rate
    }, 0)

    // projects
    const allProjects = await Project.find({ user: userId })
    const activeProjects = allProjects.filter(p => p.status === 'active').length

    // unpaid invoices
    const unpaidInvoices = await Invoice.find({ user: userId, status: 'sent' })
    const unpaidAmount = unpaidInvoices.reduce((sum, i) => sum + i.total, 0)

    // avg hourly rate (weighted by hours) across all entries
    const allEntries = await TimeEntry.find({ user: userId }).populate('project', 'hourlyRate')
    let totalWeightedRate = 0
    let totalHoursWithRate = 0
    for (const e of allEntries) {
      if (e.project?.hourlyRate) {
        const hrs = e.minutes / 60
        totalWeightedRate += hrs * e.project.hourlyRate
        totalHoursWithRate += hrs
      }
    }
    const avgHourlyRate = totalHoursWithRate > 0 ? totalWeightedRate / totalHoursWithRate : 0

    res.json({
      minutesThisMonth,
      earnedThisMonth,
      activeProjects,
      totalProjects: allProjects.length,
      unpaidAmount,
      unpaidCount: unpaidInvoices.length,
      avgHourlyRate,
    })
  } catch (e) {
    console.error('stats error:', e)
    res.status(500).json({ message: e.message })
  }
})

module.exports = router

// GET /api/stats/trend  - last 6 months earnings
router.get('/trend', async (req, res) => {
  try {
    const userId = req.userId
    const trend = []

    for (let i = 5; i >= 0; i--) {
      const now = new Date()
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59)

      const entries = await TimeEntry.find({ user: userId, date: { $gte: start, $lte: end } })
        .populate('project', 'hourlyRate')

      const earned = entries.reduce((s, e) => s + (e.minutes / 60) * (e.project?.hourlyRate || 0), 0)
      const minutes = entries.reduce((s, e) => s + e.minutes, 0)

      trend.push({
        month: start.toLocaleString('default', { month: 'short' }),
        year: start.getFullYear(),
        earned: Math.round(earned),
        minutes,
      })
    }

    res.json({ trend })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

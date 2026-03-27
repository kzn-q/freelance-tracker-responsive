const router = require('express').Router()
const { authenticate: auth } = require('../middleware/auth')
const TimeEntry = require('../models/TimeEntry')

router.use(auth)

// GET /api/time
router.get('/', async (req, res) => {
  try {
    const { limit = 20, page = 1, project } = req.query
    const skip = (parseInt(page) - 1) * parseInt(limit)

    const filter = { user: req.userId }
    if (project) filter.project = project

    const [entries, total] = await Promise.all([
      TimeEntry.find(filter)
        .populate('project', 'name color hourlyRate')
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      TimeEntry.countDocuments(filter)
    ])

    res.json({
      entries,
      hasMore: skip + entries.length < total,
      total,
    })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// POST /api/time
router.post('/', async (req, res) => {
  try {
    const { description, projectId, minutes, date } = req.body

    if (!minutes || minutes < 1) {
      return res.status(400).json({ message: 'Minutes must be at least 1' })
    }

    const entry = await TimeEntry.create({
      user: req.userId,
      project: projectId || null,
      description,
      minutes: parseInt(minutes),
      date: date ? new Date(date) : new Date(),
    })

    const populated = await entry.populate('project', 'name color hourlyRate')
    res.status(201).json({ entry: populated })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// DELETE /api/time/:id
router.delete('/:id', async (req, res) => {
  try {
    const entry = await TimeEntry.findOneAndDelete({ _id: req.params.id, user: req.userId })
    if (!entry) return res.status(404).json({ message: 'Entry not found' })
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

module.exports = router

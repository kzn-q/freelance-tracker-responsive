const router = require('express').Router()
const { authenticate: auth } = require('../middleware/auth')
const Project = require('../models/Project')
const TimeEntry = require('../models/TimeEntry')

router.use(auth)

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    const projects = await Project.find({ user: req.userId }).sort({ createdAt: -1 })

    // attach total hours for each project
    const withHours = await Promise.all(projects.map(async (proj) => {
      const entries = await TimeEntry.find({ user: req.userId, project: proj._id })
      const totalMinutes = entries.reduce((sum, e) => sum + e.minutes, 0)
      return { ...proj.toJSON(), totalHours: totalMinutes / 60 }
    }))

    res.json({ projects: withHours })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// POST /api/projects
router.post('/', async (req, res) => {
  try {
    const { name, client, hourlyRate, color, status, notes } = req.body
    if (!name) return res.status(400).json({ message: 'Name is required' })

    const proj = await Project.create({
      user: req.userId, name, client, hourlyRate, color, status, notes
    })
    res.status(201).json({ project: proj })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// PUT /api/projects/:id
router.put('/:id', async (req, res) => {
  try {
    const proj = await Project.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    )
    if (!proj) return res.status(404).json({ message: 'Project not found' })
    res.json({ project: proj })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

// DELETE /api/projects/:id
router.delete('/:id', async (req, res) => {
  try {
    const proj = await Project.findOneAndDelete({ _id: req.params.id, user: req.userId })
    if (!proj) return res.status(404).json({ message: 'Project not found' })
    // Note: not deleting related time entries - could be a feature later
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ message: e.message })
  }
})

module.exports = router

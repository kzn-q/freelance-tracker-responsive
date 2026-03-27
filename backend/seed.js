// Run this to create a demo account with sample data
// Usage: node seed.js

require('dotenv').config()
const mongoose = require('mongoose')
const User = require('./models/User')
const Project = require('./models/Project')
const TimeEntry = require('./models/TimeEntry')
const Invoice = require('./models/Invoice')

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/freelance_tracker'

async function seed() {
  await mongoose.connect(MONGO_URI)
  console.log('Connected to MongoDB')

  // Clean up existing demo user
  const existingUser = await User.findOne({ email: 'demo@test.com' })
  if (existingUser) {
    await TimeEntry.deleteMany({ user: existingUser._id })
    await Invoice.deleteMany({ user: existingUser._id })
    await Project.deleteMany({ user: existingUser._id })
    await User.deleteOne({ _id: existingUser._id })
    console.log('Cleaned up old demo data')
  }

  // Create demo user
  const user = await User.create({
    name: 'Alex Johnson',
    email: 'demo@test.com',
    password: 'demo123',
    hourlyRate: 90,
  })
  console.log('Created demo user: demo@test.com / demo123')

  // Create projects
  const projects = await Project.insertMany([
    { user: user._id, name: 'Acme Corp Redesign', client: 'Acme Corporation', hourlyRate: 120, color: '#c8f135', status: 'active', notes: 'Full brand refresh + website rebuild. Figma files shared.' },
    { user: user._id, name: 'TechStart Mobile App', client: 'TechStart Inc', hourlyRate: 95, color: '#4d9fff', status: 'active', notes: 'React Native. Backend is their responsibility.' },
    { user: user._id, name: 'Old Client Blog', client: 'Blog Co', hourlyRate: 60, color: '#ff9f43', status: 'completed', notes: 'WordPress migration. Done.' },
  ])
  console.log('Created 3 projects')

  // Helper to create time entries over the past few weeks
  const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r }
  const today = new Date()

  const entries = []
  const descs = [
    'Design review and feedback session',
    'Component refactoring',
    'API integration work',
    'Bug fixes and testing',
    'Client call + notes',
    'Setup CI/CD pipeline',
    'Responsive layout fixes',
    'Code review',
    'Database schema updates',
    'Documentation',
  ]

  for (let i = 0; i < 30; i++) {
    const daysAgo = Math.floor(Math.random() * 30)
    const proj = projects[Math.floor(Math.random() * 2)] // first 2 active projects
    const mins = [30, 45, 60, 90, 120, 150, 180][Math.floor(Math.random() * 7)]
    entries.push({
      user: user._id,
      project: proj._id,
      description: descs[Math.floor(Math.random() * descs.length)],
      minutes: mins,
      date: addDays(today, -daysAgo),
    })
  }

  await TimeEntry.insertMany(entries)
  console.log('Created 30 time entries')

  // Create a couple of invoices
  const proj0entries = entries.filter(e => e.project.toString() === projects[0]._id.toString()).slice(0, 8)
  const totalMins = proj0entries.reduce((s, e) => s + e.minutes, 0)
  await Invoice.create({
    user: user._id,
    project: projects[0]._id,
    dateFrom: addDays(today, -30),
    dateTo: addDays(today, -1),
    totalMinutes: totalMins,
    hourlyRate: projects[0].hourlyRate,
    total: (totalMins / 60) * projects[0].hourlyRate,
    status: 'sent',
  })
  console.log('Created 1 invoice')

  console.log('\nSeed complete! Login with: demo@test.com / demo123')
  process.exit(0)
}

seed().catch(e => { console.error(e); process.exit(1) })

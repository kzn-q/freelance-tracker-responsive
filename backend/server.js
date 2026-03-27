require('dotenv').config()
const express = require('express')
const cors = require('cors')
const mongoose = require('mongoose')

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:3000'],
  credentials: true,
}))
app.use(express.json({ limit: '5mb' })) // larger limit for base64 profile images

mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/freelance_tracker')
  .then(() => console.log('MongoDB connected'))
  .catch(err => {
    console.error('DB connection failed:', err.message)
    process.exit(1)
  })

app.use('/api/auth', require('./routes/auth'))
app.use('/api/projects', require('./routes/projects'))
app.use('/api/time', require('./routes/time'))
app.use('/api/invoices', require('./routes/invoices'))
app.use('/api/stats', require('./routes/stats'))

app.get('/api/ping', (req, res) => res.json({ ok: true }))

app.use((err, req, res, next) => {
  console.error(err)
  res.status(err.status || 500).json({ message: err.message || 'Server error' })
})

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`)
})

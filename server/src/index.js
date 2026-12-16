import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import cookieParser from 'cookie-parser'
import rateLimit from 'express-rate-limit'
import authRoutes from './routes/auth.js'
import photoRoutes from './routes/photos.js'

const app = express()
const PORT = process.env.PORT || 4000
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173'

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }))
app.use(express.json({ limit: '200kb' }))
app.use(cookieParser())

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 40, standardHeaders: true, legacyHeaders: false })
app.use('/api/auth/login', authLimiter)
app.use('/api/auth/register', authLimiter)

app.get('/api/health', (_req, res) => res.json({ ok: true, name: 'aelume-server' }))
app.use('/api/auth', authRoutes)
app.use('/api/photos', photoRoutes)

app.use((err, _req, res, _next) => {
  console.error(err)
  if (err && err.message && err.message.includes('Only PNG')) return res.status(400).json({ error: err.message })
  if (err && err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Image is too large (max 10MB).' })
  res.status(500).json({ error: 'Something went wrong.' })
})

app.listen(PORT, () => {
  console.log(`Aelume server running on http://localhost:${PORT}`)
})

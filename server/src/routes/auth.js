import { Router } from 'express'
import { createUser, verifyUser, createSession, setSessionCookie, clearSessionCookie, readSessionToken, deleteSessionByToken, getUserForToken } from '../auth.js'

const router = Router()

function validEmail(email){ return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 200 }
function validPassword(pw){ return typeof pw === 'string' && pw.length >= 8 && pw.length <= 200 }

router.post('/register', async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!validEmail(email)) return res.status(400).json({ error: 'A valid email is required.' })
    if (!validPassword(password)) return res.status(400).json({ error: 'Password must be at least 8 characters.' })
    const user = await createUser(email, password)
    const { token, expires } = await createSession(user.id)
    setSessionCookie(res, token, expires)
    res.json({ user })
  } catch (e) {
    if (e && String(e.message).includes('UNIQUE')) return res.status(409).json({ error: 'An account with this email already exists.' })
    next(e)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {}
    if (!validEmail(email) || typeof password !== 'string') return res.status(400).json({ error: 'Invalid email or password.' })
    const user = await verifyUser(email, password)
    if (!user) return res.status(401).json({ error: 'Incorrect email or password.' })
    const { token, expires } = await createSession(user.id)
    setSessionCookie(res, token, expires)
    res.json({ user })
  } catch (e) { next(e) }
})

router.post('/logout', async (req, res, next) => {
  try {
    const token = readSessionToken(req)
    await deleteSessionByToken(token)
    clearSessionCookie(res)
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.get('/me', async (req, res, next) => {
  try {
    const token = readSessionToken(req)
    const user = await getUserForToken(token)
    res.json({ user: user || null })
  } catch (e) { next(e) }
})

export default router

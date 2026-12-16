import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { db } from '../db.js'

const COOKIE = 'aelume_session'
const SESSION_DAYS = 14

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

export function makeId() { return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex') }
export function makeToken() { return crypto.randomBytes(32).toString('hex') }

export async function createUser(email, password) {
  const id = makeId()
  const password_hash = await bcrypt.hash(password, 12)
  const created_at = new Date().toISOString()
  await db.run('INSERT INTO users (id,email,password_hash,created_at) VALUES (?,?,?,?)', [id, email.toLowerCase().trim(), password_hash, created_at])
  return { id, email: email.toLowerCase().trim(), created_at }
}

export async function verifyUser(email, password) {
  const user = await db.get('SELECT * FROM users WHERE email = ?', [email.toLowerCase().trim()])
  if (!user) return null
  const ok = await bcrypt.compare(password, user.password_hash)
  if (!ok) return null
  return { id: user.id, email: user.email, created_at: user.created_at }
}

export async function createSession(userId) {
  const token = makeToken()
  const tokenHash = hashToken(token)
  const id = makeId()
  const now = new Date()
  const expires = new Date(now.getTime() + SESSION_DAYS*24*60*60*1000)
  await db.run('INSERT INTO sessions (id,user_id,token_hash,created_at,expires_at) VALUES (?,?,?,?,?)',
    [id, userId, tokenHash, now.toISOString(), expires.toISOString()])
  return { token, expires }
}

export async function deleteSessionByToken(token) {
  if (!token) return
  await db.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
}

export async function getUserForToken(token) {
  if (!token) return null
  const row = await db.get(
    `SELECT users.id, users.email, users.created_at, sessions.expires_at
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ?`, [hashToken(token)])
  if (!row) return null
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await deleteSessionByToken(token)
    return null
  }
  return { id: row.id, email: row.email, created_at: row.created_at }
}

export function setSessionCookie(res, token, expires) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    expires,
    path: '/'
  })
}

export function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' })
}

export function readSessionToken(req) {
  return req.cookies?.[COOKIE] || null
}

export async function requireAuth(req, res, next) {
  try {
    const token = readSessionToken(req)
    const user = await getUserForToken(token)
    if (!user) return res.status(401).json({ error: 'Not signed in' })
    req.user = user
    next()
  } catch (e) { next(e) }
}

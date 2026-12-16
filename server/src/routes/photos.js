import { Router } from 'express'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import crypto from 'crypto'
import { fileURLToPath } from 'url'
import { db } from '../db.js'
import { requireAuth, makeId } from '../auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const uploadDir = path.resolve(process.cwd(), process.env.UPLOAD_DIR || path.join(__dirname, '../../uploads'))
fs.mkdirSync(uploadDir, { recursive: true })

const allowed = new Map([
  ['image/png', '.png'],
  ['image/jpeg', '.jpg'],
  ['image/webp', '.webp'],
])

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = allowed.get(file.mimetype) || '.bin'
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`)
  }
})

function fileFilter(_req, file, cb) {
  if (!allowed.has(file.mimetype)) return cb(new Error('Only PNG, JPG, and WEBP images are allowed.'))
  cb(null, true)
}

const upload = multer({ storage, fileFilter, limits: { fileSize: 10 * 1024 * 1024 } }) // 10MB
const router = Router()

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const rows = await db.all(
      `SELECT id, original_name, mime_type, size, caption, layout_id, created_at
       FROM photos WHERE user_id = ? ORDER BY created_at DESC`, [req.user.id])
    res.json({ photos: rows })
  } catch (e) { next(e) }
})

router.post('/', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'An image file is required.' })
    const id = makeId()
    const created_at = new Date().toISOString()
    const caption = typeof req.body.caption === 'string' ? req.body.caption.slice(0, 120) : null
    const layout_id = typeof req.body.layout_id === 'string' ? req.body.layout_id.slice(0, 40) : null
    await db.run(
      `INSERT INTO photos (id,user_id,filename,original_name,mime_type,size,caption,layout_id,created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [id, req.user.id, req.file.filename, req.file.originalname?.slice(0,200) || null, req.file.mimetype, req.file.size, caption, layout_id, created_at]
    )
    res.status(201).json({ photo: { id, original_name: req.file.originalname, mime_type: req.file.mimetype, size: req.file.size, caption, layout_id, created_at } })
  } catch (e) { next(e) }
})

router.get('/:id/file', requireAuth, async (req, res, next) => {
  try {
    const row = await db.get('SELECT * FROM photos WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!row) return res.status(404).json({ error: 'Not found' })
    const filePath = path.join(uploadDir, row.filename)
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' })
    res.setHeader('Content-Type', row.mime_type)
    res.setHeader('Cache-Control', 'private, max-age=3600')
    fs.createReadStream(filePath).pipe(res)
  } catch (e) { next(e) }
})

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const row = await db.get('SELECT * FROM photos WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!row) return res.status(404).json({ error: 'Not found' })
    await db.run('DELETE FROM photos WHERE id = ?', [row.id])
    const filePath = path.join(uploadDir, row.filename)
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
    res.json({ ok: true })
  } catch (e) { next(e) }
})

router.post('/:id/share', requireAuth, async (req, res, next) => {
  try {
    const row = await db.get('SELECT id FROM photos WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
    if (!row) return res.status(404).json({ error: 'Not found' })
    const id = makeId()
    const token = crypto.randomBytes(24).toString('hex')
    const now = new Date()
    const expires = new Date(now.getTime() + 7*24*60*60*1000) // 7 days
    await db.run('INSERT INTO shares (id,photo_id,user_id,token,created_at,expires_at,revoked_at) VALUES (?,?,?,?,?,?,NULL)',
      [id, row.id, req.user.id, token, now.toISOString(), expires.toISOString()])
    res.status(201).json({ share: { token, expires_at: expires.toISOString(), url: `/api/photos/shared/${token}` } })
  } catch (e) { next(e) }
})

router.post('/shares/:token/revoke', requireAuth, async (req, res, next) => {
  try {
    const share = await db.get('SELECT * FROM shares WHERE token = ? AND user_id = ?', [req.params.token, req.user.id])
    if (!share) return res.status(404).json({ error: 'Not found' })
    await db.run('UPDATE shares SET revoked_at = ? WHERE id = ?', [new Date().toISOString(), share.id])
    res.json({ ok: true })
  } catch (e) { next(e) }
})

// public share view (metadata) - image served separately
router.get('/shared/:token', async (req, res, next) => {
  try {
    const share = await db.get(`SELECT shares.*, photos.filename, photos.mime_type, photos.caption, photos.layout_id, photos.created_at as photo_created_at
      FROM shares JOIN photos ON photos.id = shares.photo_id WHERE shares.token = ?`, [req.params.token])
    if (!share) return res.status(404).json({ error: 'Share not found' })
    if (share.revoked_at) return res.status(410).json({ error: 'This share link has been revoked.' })
    if (new Date(share.expires_at).getTime() < Date.now()) return res.status(410).json({ error: 'This share link has expired.' })
    res.json({ photo: { caption: share.caption, layout_id: share.layout_id, created_at: share.photo_created_at, url: `/api/photos/shared/${share.token}/file`, expires_at: share.expires_at } })
  } catch (e) { next(e) }
})

router.get('/shared/:token/file', async (req, res, next) => {
  try {
    const share = await db.get(`SELECT shares.*, photos.filename, photos.mime_type FROM shares JOIN photos ON photos.id = shares.photo_id WHERE shares.token = ?`, [req.params.token])
    if (!share) return res.status(404).json({ error: 'Not found' })
    if (share.revoked_at || new Date(share.expires_at).getTime() < Date.now()) return res.status(410).json({ error: 'Link unavailable' })
    const filePath = path.join(uploadDir, share.filename)
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File missing' })
    res.setHeader('Content-Type', share.mime_type)
    res.setHeader('Cache-Control', 'private, max-age=300')
    fs.createReadStream(filePath).pipe(res)
  } catch (e) { next(e) }
})

export default router

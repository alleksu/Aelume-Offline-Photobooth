import { loadImage } from './utils'

function fitCover(sw, sh, dw, dh) {
  const sr = sw / sh
  const dr = dw / dh
  let w, h, sx, sy
  if (sr > dr) { h = sh; w = h * dr; sx = (sw - w) / 2; sy = 0 }
  else { w = sw; h = w / dr; sx = 0; sy = (sh - h) / 2 }
  return { sx, sy, sw: w, sh: h }
}

function applyFilterToContext(ctx, filterId, w, h) {
  // canvas filter for base
  const map = {
    original: 'none',
    mono: 'grayscale(100%) contrast(1.1)',
    vintage: 'sepia(35%) contrast(1.05) saturate(0.85) brightness(1.02)',
    dreamy: 'brightness(1.06) saturate(1.15) contrast(0.95) sepia(10%)',
    y2k: 'saturate(1.5) contrast(1.1) hue-rotate(-10deg) brightness(1.02)',
    grain: 'sepia(20%) contrast(1.1) saturate(0.9) brightness(0.98)',
  }
  ctx.filter = map[filterId] || 'none'
}

function addGrain(ctx, w, h, amount=18) {
  const img = ctx.getImageData(0,0,w,h)
  const d = img.data
  for (let i=0; i<d.length; i+=4) {
    const n = (Math.random() - 0.5) * amount
    d[i] = Math.min(255, Math.max(0, d[i] + n))
    d[i+1] = Math.min(255, Math.max(0, d[i+1] + n))
    d[i+2] = Math.min(255, Math.max(0, d[i+2] + n))
  }
  ctx.putImageData(img,0,0)
}

function addVignette(ctx, w, h) {
  const g = ctx.createRadialGradient(w*0.5,h*0.5, Math.min(w,h)*0.2, w*0.5,h*0.5, Math.max(w,h)*0.75)
  g.addColorStop(0,'rgba(0,0,0,0)')
  g.addColorStop(1,'rgba(40,25,10,0.22)')
  ctx.fillStyle = g
  ctx.fillRect(0,0,w,h)
}

export async function renderStrip({ layout, photos, filterId, frameColor, framePattern='solid', borderThickness=1, caption, dateText, stickers, format='image/png', quality=0.94, includeDate=true }) {
  const W = layout.width
  const H = layout.height
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')

  // frame background
  ctx.fillStyle = frameColor || '#FAF5EE'
  ctx.fillRect(0,0,W,H)

  // frame pattern
  if (framePattern === 'dots') {
    ctx.fillStyle = isDark(frameColor) ? 'rgba(255,255,255,0.08)' : 'rgba(48,43,45,0.06)'
    for (let y=18;y<H;y+=28){ for(let x=18;x<W;x+=28){ ctx.beginPath(); ctx.arc(x,y,2.2,0,Math.PI*2); ctx.fill() } }
  } else if (framePattern === 'stripes') {
    ctx.strokeStyle = isDark(frameColor) ? 'rgba(255,255,255,0.08)' : 'rgba(48,43,45,0.05)'
    ctx.lineWidth = 2
    for (let x=-H; x<W; x+=24){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+H,H); ctx.stroke() }
  } else {
    // subtle paper texture
    ctx.fillStyle = isDark(frameColor) ? 'rgba(255,255,255,0.02)' : 'rgba(48,43,45,0.015)'
    for (let y=0;y<H;y+=18){ for(let x=(y%36===0?0:9);x<W;x+=18){ ctx.fillRect(x,y,1,1) } }
  }

  const pad = W * (layout.pad || 0.06) * (0.75 + (borderThickness || 1) * 0.25)
  const innerX = pad
  const innerY = pad
  const innerW = W - pad*2
  const innerH = H - pad*2
  const captionSpace = caption || includeDate ? H * 0.07 : H * 0.035
  const photoAreaH = innerH - captionSpace

  // draw photos
  for (let i=0; i<layout.slots.length; i++) {
    const slot = layout.slots[i]
    const sx = innerX + slot[0]*innerW
    const sy = innerY + slot[1]*photoAreaH
    const sw = slot[2]*innerW
    const sh = slot[3]*photoAreaH
    // photo well
    ctx.save()
    ctx.beginPath()
    const r = Math.min(18, sw*0.03)
    roundRect(ctx, sx, sy, sw, sh, r)
    ctx.closePath()
    ctx.clip()
    ctx.fillStyle = '#ddd6cf'
    ctx.fillRect(sx,sy,sw,sh)

    const src = photos[i]
    if (src) {
      const img = await loadImage(src)
      const crop = fitCover(img.naturalWidth, img.naturalHeight, sw, sh)
      ctx.filter = ( {original:'none',mono:'grayscale(100%) contrast(1.1)',vintage:'sepia(35%) contrast(1.05) saturate(0.85) brightness(1.02)',dreamy:'brightness(1.06) saturate(1.15) contrast(0.95) sepia(10%)',y2k:'saturate(1.5) contrast(1.1) hue-rotate(-10deg) brightness(1.02)',grain:'sepia(20%) contrast(1.1) saturate(0.9) brightness(0.98)'}[filterId] || 'none')
      ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, sx, sy, sw, sh)
      ctx.filter = 'none'
      if (filterId === 'grain' || filterId === 'vintage') {
        // subtle vignette per photo
        const g = ctx.createRadialGradient(sx+sw/2,sy+sh/2, Math.min(sw,sh)*0.2, sx+sw/2,sy+sh/2, Math.max(sw,sh)*0.75)
        g.addColorStop(0,'rgba(0,0,0,0)')
        g.addColorStop(1,'rgba(45,28,10,0.18)')
        ctx.fillStyle = g
        ctx.fillRect(sx,sy,sw,sh)
      }
      if (filterId === 'grain') {
        // light grain overlay using tiny noise pattern
        ctx.globalAlpha = 0.08
        for (let gy=sy; gy<sy+sh; gy+=4) {
          for (let gx=sx; gx<sx+sw; gx+=4) {
            const n = Math.floor(Math.random()*255)
            ctx.fillStyle = `rgb(${n},${n},${n})`
            ctx.fillRect(gx,gy,2,2)
          }
        }
        ctx.globalAlpha = 1
      }
    } else {
      ctx.fillStyle = '#b9b2ab'
      ctx.font = `${Math.floor(sw*0.08)}px "DM Sans", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('Empty shot', sx+sw/2, sy+sh/2)
    }
    ctx.restore()
  }

  // stickers (drawn in canvas space; stickers are {text,x,y,size} normalized 0-1)
  if (Array.isArray(stickers)) {
    for (const s of stickers) {
      ctx.save()
      ctx.font = `${Math.floor((s.size || 0.06) * W)}px serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(s.text, s.x * W, s.y * H)
      ctx.restore()
    }
  }

  // caption / date footer
  const footerY = H - pad - captionSpace * 0.25
  ctx.textAlign = 'center'
  ctx.fillStyle = isDark(frameColor) ? '#F6F1EA' : '#302B2D'
  if (caption) {
    ctx.font = `500 ${Math.floor(W*0.045)}px "Playfair Display", Georgia, serif`
    ctx.fillText(caption, W/2, footerY - H*0.018)
  }
  if (includeDate && dateText) {
    ctx.font = `400 ${Math.floor(W*0.024)}px "DM Sans", sans-serif`
    ctx.globalAlpha = 0.8
    ctx.fillText(dateText, W/2, footerY + H*0.018)
    ctx.globalAlpha = 1
  }
  // small brand mark
  ctx.font = `500 ${Math.floor(W*0.02)}px "DM Sans", sans-serif`
  ctx.globalAlpha = 0.45
  ctx.fillText('AELUME', W/2, H - pad*0.35)
  ctx.globalAlpha = 1

  const blob = await new Promise(resolve => canvas.toBlob(resolve, format, quality))
  const dataUrl = canvas.toDataURL(format, quality)
  return { blob, dataUrl, width: W, height: H }
}

function isDark(hex) {
  if (!hex) return false
  const h = hex.replace('#','')
  const full = h.length===3 ? h.split('').map(c=>c+c).join('') : h
  const n = parseInt(full,16)
  const r=(n>>16)&255,g=(n>>8)&255,b=n&255
  return (r*299+g*587+b*114)/1000 < 120
}

function roundRect(ctx,x,y,w,h,r){
  ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
}

export function drawVideoToCanvas(video, canvas, filterCss='none', mirror=true) {
  const w = video.videoWidth
  const h = video.videoHeight
  if (!w || !h) return null
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.save()
  ctx.filter = filterCss
  if (mirror) { ctx.translate(w,0); ctx.scale(-1,1) }
  ctx.drawImage(video, 0, 0, w, h)
  ctx.restore()
  return canvas.toDataURL('image/jpeg', 0.92)
}

import { useEffect, useRef, useState } from 'react'
import { sized } from './imageUrl'

// Zoom follows the pointer by moving the transform origin.
function follow(event) {
  const box = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--x', `${((event.clientX - box.left) / box.width) * 100}%`)
  event.currentTarget.style.setProperty('--y', `${((event.clientY - box.top) / box.height) * 100}%`)
}

export default function ProductGallery({ images, name, onClose }) {
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const track = useRef(null)
  const count = images.length

  const show = (next) => {
    const target = (next + count) % count
    setIndex(target)
    setZoomed(false)
    track.current?.scrollTo({ left: target * track.current.clientWidth, behavior: 'instant' })
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        if (full) setFull(false)
        else onClose()
      }
      if (count > 1 && event.key === 'ArrowRight') show(index + 1)
      if (count > 1 && event.key === 'ArrowLeft') show(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Keep the visible photo aligned when the window is resized or the phone is rotated.
  useEffect(() => {
    const onResize = () => track.current?.scrollTo({ left: index * track.current.clientWidth, behavior: 'instant' })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [index])

  if (!count) return <div className="pv-gallery pv-empty">Product photograph coming soon</div>

  const arrows = count > 1 && <>
    <button type="button" className="pv-arrow pv-prev" onClick={() => show(index - 1)} aria-label="Previous photo">‹</button>
    <button type="button" className="pv-arrow pv-next" onClick={() => show(index + 1)} aria-label="Next photo">›</button>
  </>

  return <div className="pv-gallery">
    {count > 1 && <div className="pv-thumbs">
      {images.map((image, i) => <button key={`${image}-${i}`} type="button" className={i === index ? 'active' : ''} onClick={() => show(i)} onPointerEnter={(event) => event.pointerType === 'mouse' && show(i)} aria-label={`Photo ${i + 1}`} aria-pressed={i === index}>
        <img src={sized(image, 160)} alt="" />
      </button>)}
    </div>}

    <div className="pv-stage">
      <div className="pv-track" ref={track} onScroll={(event) => {
        const { scrollLeft, clientWidth } = event.currentTarget
        if (clientWidth) setIndex(Math.round(scrollLeft / clientWidth))
      }}>
        {images.map((image, i) => <button key={`${image}-${i}`} type="button" className="pv-slide" tabIndex={i === index ? 0 : -1} onPointerMove={follow} onClick={() => setFull(true)} aria-label={`Open photo ${i + 1} full screen`}>
          <img src={sized(image, 1200)} alt={`${name}, photo ${i + 1}`} loading={i ? 'lazy' : 'eager'} />
        </button>)}
      </div>
      {arrows}
      {count > 1 && <span className="pv-counter">{index + 1} / {count}</span>}
      <span className="pv-hint pv-hint-mouse">Hover to zoom, click for full screen</span>
      <span className="pv-hint pv-hint-touch">{count > 1 ? 'Swipe for more, tap to enlarge' : 'Tap to enlarge'}</span>
    </div>

    {full && <div className="pv-full" role="dialog" aria-modal="true" aria-label={`${name} full screen photo`}>
      <button type="button" className={`pv-full-image ${zoomed ? 'zoomed' : ''}`} onPointerMove={follow} onClick={(event) => { follow(event); setZoomed(!zoomed) }} aria-label={zoomed ? 'Zoom out' : 'Zoom in'}>
        <img src={sized(images[index], 2000)} alt={`${name}, photo ${index + 1}`} />
      </button>
      {arrows}
      <button type="button" className="pv-full-close" onClick={() => setFull(false)} aria-label="Close full screen">×</button>
    </div>}
  </div>
}

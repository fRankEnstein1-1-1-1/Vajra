import { useEffect, useMemo, useState } from 'react'
import { collection, onSnapshot, query, where } from 'firebase/firestore'
import { db } from './config/firebase'
import AdminApp from './admin/AdminApp'
import ProductGallery from './components/ProductGallery'
import { sized } from './components/imageUrl'
import './App.css'
import './storefront.css'

const WHATSAPP_NUMBER = import.meta.env.VITE_WHATSAPP_NUMBER || ''

const categories = [
  { name: 'Kurtis', eyebrow: 'Everyday elegance', image: 'https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=900&q=85' },
  { name: 'Sarees', eyebrow: 'Draped in tradition', image: 'https://images.unsplash.com/photo-1610030468706-9a6dbad49b0a?auto=format&fit=crop&w=900&q=85' },
  { name: 'Kids', eyebrow: 'Little celebrations', image: 'https://images.unsplash.com/photo-1519238263530-99bdd11df2ea?auto=format&fit=crop&w=900&q=85' },
]

function Icon({ name, size = 18 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
  if (name === 'search') return <svg {...common}><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
  if (name === 'menu') return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>
  if (name === 'close') return <svg {...common}><path d="m18 6-12 12M6 6l12 12" /></svg>
  if (name === 'arrow') return <svg {...common}><path d="M4 12h15m-6-6 6 6-6 6" /></svg>
  if (name === 'whatsapp') return <svg {...common}><path d="M20.2 11.8a8.2 8.2 0 0 1-12.1 7.2L4 20l1.1-4A8.2 8.2 0 1 1 20.2 11.8Z" /><path d="M8.5 8.5c.5 2.5 2.5 4.5 5 5l1.2-1.2 2 .9c-.2 1.4-1.2 2.2-2.6 2.1-3.7-.4-6.8-3.5-7.2-7.2-.1-1.4.7-2.4 2.1-2.6l.9 2-1.4 1Z" /></svg>
  return null
}

function Brand({ light = false }) {
  return <a className={`brand ${light ? 'brand-light' : ''}`} href="#home" aria-label="Vajra by Vaiga home">
    <span className="brand-mark">V<span>✦</span></span>
    <span className="brand-name">VAJRA <small>BY VAIGA</small></span>
  </a>
}

function ProductCard({ product, onOpen }) {
  const isAvailable = product.availableSizes.length > 0
  const secondImage = product.images[1]?.url || (typeof product.images[1] === 'string' ? product.images[1] : '')
  return <article className="product-card">
    <button className="product-image-button" onClick={() => onOpen(product)} aria-label={`View ${product.name}`}>
      {product.image && <img src={sized(product.image, 600)} alt={product.name} loading="lazy" />}
      {secondImage && <img className="second-image" src={sized(secondImage, 600)} alt="" loading="lazy" />}
      {product.images.length > 1 && <span className="photo-count">{product.images.length} photos</span>}
      <span className="product-tag">{product.tag}</span>
      <span className={`availability-dot ${isAvailable ? '' : 'sold-out'}`}>{isAvailable ? 'Available' : 'Sold out'}</span>
    </button>
    <div className="product-info">
      <div className="product-meta"><span>{product.category}</span><span>{product.id}</span></div>
      <button className="product-name" onClick={() => onOpen(product)}>{product.name}</button>
      <div className="product-bottom"><strong>₹{product.price.toLocaleString('en-IN')}</strong><button className="round-arrow" onClick={() => onOpen(product)} aria-label={`Enquire about ${product.name}`}><Icon name="arrow" size={16} /></button></div>
    </div>
  </article>
}

function ProductModal({ product, onClose, onEnquire }) {
  const [selectedSize, setSelectedSize] = useState(product.availableSizes[0] || '')
  const productImages = (Array.isArray(product.images) ? product.images : [])
    .map((image) => typeof image === 'string' ? image : image?.url)
    .filter(Boolean)
  const galleryImages = productImages.length ? productImages : (product.image ? [product.image] : [])
  const selectedVariant = product.variants?.find((variant) => variant.size === selectedSize)
  const displayPrice = selectedVariant?.price ?? product.price
  const canEnquire = Boolean(selectedSize && product.availableSizes.includes(selectedSize))

  // Stop the page behind the viewer from scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previous }
  }, [])

  return <div className="pv-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="pv-modal" role="dialog" aria-modal="true" aria-label={`${product.name} details`}>
      <button className="pv-close" onClick={onClose} aria-label="Close" autoFocus><Icon name="close" /></button>
      <ProductGallery images={galleryImages} name={product.name} onClose={onClose} />
      <div className="pv-info">
        <span className="eyebrow">{product.category} · {product.id}</span>
        <h2>{product.name}</h2>
        <p className="pv-price">₹{Number(displayPrice).toLocaleString('en-IN')}</p>
        <div className="size-heading"><span>Select size</span><small>Choose your preferred fit</small></div>
        <div className="size-options">{product.sizes.map((size) => {
          const available = product.availableSizes.includes(size)
          return <button key={size} disabled={!available} className={`${selectedSize === size ? 'selected' : ''} ${!available ? 'unavailable' : ''}`} onClick={() => setSelectedSize(size)}>{size}</button>
        })}</div>
        <p className="stock-note">{canEnquire ? '✓ Available to enquire' : 'This size is currently unavailable'}</p>
        <button className="button button-gold modal-enquire" disabled={!canEnquire} onClick={() => onEnquire(product, selectedSize, displayPrice, selectedVariant?.sku)}><Icon name="whatsapp" /> Enquire on WhatsApp</button>
        <p className="modal-footnote">No checkout needed. Our team will help you personally.</p>
        {product.description && <div className="pv-about"><h3>Product details</h3><p>{product.description}</p></div>}
      </div>
    </section>
  </div>
}

function Storefront() {
  const [activeCategory, setActiveCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('featured')
  const [searchOpen, setSearchOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [notice, setNotice] = useState('')
  const [products, setProducts] = useState([])
  const [productsLoading, setProductsLoading] = useState(true)

  useEffect(() => onSnapshot(
    query(collection(db, 'products'), where('published', '==', true)),
    (snapshot) => {
      const liveProducts = snapshot.docs.map((item) => {
        const data = item.data()
        const variants = Array.isArray(data.variants) ? data.variants : []
        return {
          ...data,
          id: data.productId || item.id,
          images: Array.isArray(data.images) ? data.images : [],
          image: data.images?.[0]?.url || (typeof data.images?.[0] === 'string' ? data.images[0] : ''),
          sizes: variants.map((variant) => variant.size),
          availableSizes: variants.filter((variant) => variant.available && Number(variant.quantity || 0) > 0).map((variant) => variant.size),
          price: variants.find((variant) => variant.available && Number(variant.quantity || 0) > 0)?.price ?? variants[0]?.price ?? data.price ?? 0,
          tag: data.featured ? 'Featured' : 'VAJRA edit',
        }
      })
      setProducts(liveProducts)
      setProductsLoading(false)
    },
    (error) => {
      console.error('Unable to load the published catalogue:', error)
      setNotice('We could not load the catalogue right now. Please refresh the page.')
      setProductsLoading(false)
    },
  ), [])

  const visibleProducts = useMemo(() => products.filter((product) => {
    const categoryMatch = activeCategory === 'All' || product.category === activeCategory
    const searchMatch = `${product.name} ${product.id} ${product.category}`.toLowerCase().includes(search.toLowerCase())
    return categoryMatch && searchMatch
  }).sort((a, b) => {
    if (sort === 'low') return a.price - b.price
    if (sort === 'high') return b.price - a.price
    return Number(Boolean(b.featured)) - Number(Boolean(a.featured))
  }), [products, activeCategory, search, sort])

  const chooseCategory = (category) => {
    setActiveCategory(category)
    setMenuOpen(false)
    document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' })
  }

  const enquire = (product, size, selectedPrice = product.price, variantSku) => {
    const message = `Hello VAJRA by VAIGA! I'm interested in this product.\n\nProduct: ${product.name}\nProduct ID: ${product.id}\nSKU: ${variantSku || `${product.id}-${String(size).toUpperCase().replace(/\s+/g, '')}`}\nSize: ${size}\nPrice: ₹${selectedPrice}\n\nPlease let me know if this is available.`
    if (!WHATSAPP_NUMBER) {
      setNotice('WhatsApp number is not configured yet. Add VITE_WHATSAPP_NUMBER to your .env file.')
      return
    }
    window.open(`https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  }

  return <>
    <div className="announcement"><span>✦</span> A little luxury, woven into every day <span>✦</span></div>
    <header className="site-header">
      <div className="header-inner">
        <button className="mobile-menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu"><Icon name={menuOpen ? 'close' : 'menu'} size={22} /></button>
        <Brand />
        <nav className={`main-nav ${menuOpen ? 'nav-open' : ''}`}>
          <a href="#home" onClick={() => setMenuOpen(false)}>Home</a>
          <a href="#collection" onClick={() => { setActiveCategory('All'); setMenuOpen(false) }}>Collections</a>
          <a href="#story" onClick={() => setMenuOpen(false)}>Our story</a>
          <a href="#contact" onClick={() => setMenuOpen(false)}>Contact</a>
        </nav>
        <div className="header-actions">
          {searchOpen && <input className="header-search" autoFocus placeholder="Search pieces..." value={search} onChange={(e) => { setSearch(e.target.value); document.getElementById('collection')?.scrollIntoView({ behavior: 'smooth' }) }} onKeyDown={(e) => e.key === 'Escape' && setSearchOpen(false)} />}
          <button className="icon-button" onClick={() => setSearchOpen(!searchOpen)} aria-label="Search products"><Icon name="search" size={20} /></button>
          <a className="header-contact" href="#contact">Get in touch <Icon name="arrow" size={15} /></a>
        </div>
      </div>
    </header>

    <main>
      <section className="hero" id="home">
        <div className="hero-glow" />
        <div className="hero-inner">
          <div className="hero-copy">
            <div className="hero-kicker"><span /> THE ART OF DRESSING BEAUTIFULLY</div>
            <h1>Tradition, with<br /><em>a touch of</em> <span>radiance.</span></h1>
            <p>Discover thoughtfully chosen pieces that celebrate the beauty of Indian dressing — from everyday elegance to moments worth remembering.</p>
            <div className="hero-actions"><a href="#collection" className="button button-gold">Explore the collection <Icon name="arrow" /></a><a href="#story" className="text-link">Discover our story <span>↗</span></a></div>
            <div className="hero-note"><span className="note-line" /> CURATED WITH LOVE · VAJRA BY VAIGA</div>
          </div>
          <div className="hero-art">
            <div className="hero-image-frame"><img src="https://images.unsplash.com/photo-1610189012906-4c0aa9b9781e?auto=format&fit=crop&w=1200&q=90" alt="Elegant Indian ethnic fashion" fetchPriority="high" /></div>
            <div className="hero-seal"><img src="/vajra-brand.webp" alt="Vajra by Vaiga emblem" /></div>
            <div className="hero-side-caption">ROOTED IN HERITAGE <span>✦</span> MADE FOR TODAY</div>
          </div>
        </div>
        <div className="hero-bottom"><span>01 — 03</span><span className="hero-scroll">SCROLL TO DISCOVER <i /></span><span>EST. WITH LOVE</span></div>
      </section>

      <section className="trust-strip" aria-label="Shopping highlights"><div><span>✧</span> Thoughtfully selected styles</div><i /><div><span>✧</span> Personal assistance</div><i /><div><span>✧</span> Easy WhatsApp enquiries</div></section>

      <section className="category-section section-wrap" id="categories">
        <div className="section-heading"><div><span className="eyebrow">A WORLD OF ELEGANCE</span><h2>Find your <em>kind</em> of beautiful.</h2></div><p>Pieces for every mood, every age and every occasion.</p></div>
        <div className="category-grid">{categories.map((category, index) => <button className={`category-card category-card-${index + 1}`} key={category.name} onClick={() => chooseCategory(category.name)}>
          <img src={category.image} alt={`${category.name} collection`} loading="lazy" /><span className="category-shade" /><span className="category-number">0{index + 1}</span><span className="category-copy"><small>{category.eyebrow}</small><strong>{category.name === 'Kids' ? 'Kidswear' : category.name}</strong><span>Explore collection <Icon name="arrow" size={15} /></span></span>
        </button>)}</div>
      </section>

      <section className="collection-section" id="collection">
        <div className="section-wrap">
          <div className="section-heading collection-heading"><div><span className="eyebrow">THE VAJRA EDIT</span><h2>Pieces to <em>fall for.</em></h2></div><p>Explore our latest finds, chosen to make your moments feel a little more special.</p></div>
          <div className="collection-toolbar"><div className="filter-tabs">{['All', 'Kurtis', 'Sarees', 'Kids'].map((category) => <button key={category} className={activeCategory === category ? 'active' : ''} onClick={() => setActiveCategory(category)}>{category === 'All' ? 'All pieces' : category === 'Kids' ? 'Kidswear' : category}</button>)}</div><div className="sort-control"><span className="result-count">{visibleProducts.length} {visibleProducts.length === 1 ? 'piece' : 'pieces'}</span><select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}><option value="featured">Featured first</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option></select></div></div>
          {productsLoading ? <div className="empty-state"><span>✧</span><h3>Curating your collection…</h3><p>Please wait while we bring the latest pieces to you.</p></div> : visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} onOpen={setSelectedProduct} />)}</div> : <div className="empty-state"><span>✧</span><h3>{search || activeCategory !== 'All' ? 'No pieces found' : 'A new collection is on its way'}</h3><p>{search || activeCategory !== 'All' ? 'Try another search or browse all collections.' : 'Our latest garments will appear here soon. Please check back shortly.'}</p><button className="text-link" onClick={() => { setSearch(''); setActiveCategory('All') }}>Clear filters ↗</button></div>}
          <div className="collection-footnote">A considered collection. A personal experience. <span>❤️</span></div>
        </div>
      </section>

      <section className="brand-story" id="story">
        <div className="story-image"><img src="/vajra-brand.webp" alt="VAJRA by VAIGA brand emblem" loading="lazy" /><span className="story-image-caption">THE SIGNATURE OF VAJRA</span></div>
        <div className="story-copy"><span className="eyebrow">A NOTE FROM VAJRA</span><h2>Beauty in every detail.<br /><em>Meaning in every thread.</em></h2><p>At VAJRA by VAIGA, we believe what you wear should feel as special as the person wearing it. Our collections bring together the grace of Indian tradition and the ease of modern living.</p><p>From the first look to the final detail, every piece is an invitation to express your own kind of radiance.</p><a href="#collection" className="text-link story-link">Find your favourite piece <Icon name="arrow" size={16} /></a><div className="story-signature">With love, <strong>VAJRA <small>BY VAIGA</small></strong></div></div>
      </section>

      <section className="contact-banner" id="contact"><div className="contact-ornament">✧</div><span className="eyebrow">WE WOULD LOVE TO HELP</span><h2>Your next favourite<br /><em>is waiting to be found.</em></h2><p>Have a question about a piece, its size or availability? We are just a message away.</p><a href={WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent('Hello VAJRA by VAIGA! I would love to know more about your collection.')}` : '#collection'} target={WHATSAPP_NUMBER ? '_blank' : undefined} rel="noreferrer" className="button button-gold"><Icon name="whatsapp" /> Chat with us on WhatsApp</a></section>
    </main>

    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Brand light />
          <p>Indian elegance, thoughtfully<br />curated for the way you live.</p>
        </div>
        <div className="footer-links">
          <span className="eyebrow">EXPLORE</span>
          <a href="#collection">All collections</a>
          <a href="#categories">Kurtis · Sarees · Kidswear</a>
          <a href="#story">Our story</a>
        </div>
        <div className="footer-links">
          <span className="eyebrow">CONNECT</span>
          <a
            href={
              WHATSAPP_NUMBER
                ? `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent('Hello VAJRA by VAIGA! I would love to know more about your collection.')}`
                : '#contact'
            }
            target={WHATSAPP_NUMBER ? '_blank' : undefined}
            rel="noreferrer"
          >
            WhatsApp enquiries
          </a>
          <a
            href={`https://mail.google.com/mail/?view=cm&fs=1&to=vajrabyvaiga@gmail.com&su=${encodeURIComponent('Enquiry - VAJRA by VAIGA')}&body=${encodeURIComponent('Hello VAJRA by VAIGA!')}`}
            target="_blank"
            rel="noreferrer"
          >
            Email us
          </a>
          <span className="footer-note">Personal assistance, always.</span>
        </div>
        <div className="footer-seal">
          <img src="/vajra-brand.webp" alt="Vajra by Vaiga" />
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} VAJRA BY VAIGA. ALL RIGHTS RESERVED.</span>
        <span>MADE WITH <b>♥</b> AND A LITTLE GOLD.</span>
      </div>
    </footer>

    {selectedProduct && <ProductModal key={selectedProduct.id} product={selectedProduct} onClose={() => setSelectedProduct(null)} onEnquire={enquire} />}
    {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss"><Icon name="close" size={16} /></button></div>}
    <a className="floating-whatsapp" href={WHATSAPP_NUMBER ? `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent('Hello VAJRA by VAIGA!')}` : '#contact'} aria-label="Contact on WhatsApp" target={WHATSAPP_NUMBER ? '_blank' : undefined} rel="noreferrer"><Icon name="whatsapp" size={23} /></a>
  </>
}

function App() {
  return window.location.pathname.startsWith('/admin') ? <AdminApp /> : <Storefront />
}

export default App;
import { useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore'
import { auth, db } from '../config/firebase'
import {
  CLOUDINARY_CLOUD_NAME,
  CLOUDINARY_UPLOAD_PRESET,
  CLOUDINARY_UPLOAD_URL,
} from '../config/cloudinary'
import './AdminApp.css'

const EMPTY_DRAFT = {
  productId: '',
  name: '',
  category: 'Kurtis',
  description: '',
  images: [],
  variants: [{ size: 'S', price: '', quantity: 1, available: true }],
  published: false,
  featured: false,
}

const CATEGORY_PREFIX = { Kurtis: 'KUR', Sarees: 'SAR', Kids: 'KID' }

function makeProductFromDoc(snapshot) {
  const data = snapshot.data()
  const variants = Array.isArray(data.variants) ? data.variants : []
  const firstAvailable = variants.find((variant) => variant.available)
  return {
    ...data,
    id: snapshot.id,
    images: Array.isArray(data.images) ? data.images : [],
    variants,
    image: data.images?.[0]?.url || '',
    price: firstAvailable?.price ?? variants[0]?.price ?? data.price ?? 0,
  }
}

function AdminLogin({ onLogin, busy, error }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const submit = (event) => {
    event.preventDefault()
    onLogin(email.trim(), password)
  }

  return <main className="admin-login-shell">
    <section className="admin-login-card">
      <a className="admin-back-link" href="/">← Back to VAJRA website</a>
      <div className="admin-login-emblem">V<span>✦</span></div>
      <p className="admin-eyebrow">VAJRA BY VAIGA</p>
      <h1>Welcome <em>back.</em></h1>
      <p className="admin-muted">Sign in to manage your clothing catalogue.</p>
      <form onSubmit={submit} className="admin-form-stack">
        <label>Email address<input type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="owner@example.com" required/></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" required/></label>
        {error && <p className="admin-error" role="alert">{error}</p>}
        <button className="admin-primary-button" disabled={busy}>{busy ? 'Signing in…' : 'Sign in to dashboard'}</button>
      </form>
      <p className="admin-login-footnote">Administrator access only. Customer accounts cannot access this area.</p>
    </section>
  </main>
}

function ProductEditor({ initialProduct, isEditing, onSave, onCancel, onCategoryChange, saving }) {
  const [draft, setDraft] = useState(() => initialProduct ? {
    ...EMPTY_DRAFT,
    ...initialProduct,
    productId: initialProduct.productId || initialProduct.id || '',
    images: initialProduct.images || [],
    variants: initialProduct.variants?.length ? initialProduct.variants : EMPTY_DRAFT.variants,
  } : EMPTY_DRAFT)
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')

  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }))
  const updateVariant = (index, field, value) => setDraft((current) => ({
    ...current,
    variants: current.variants.map((variant, variantIndex) => variantIndex === index ? { ...variant, [field]: value } : variant),
  }))

  const uploadImages = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''
    if (!files.length) return
    if (!draft.productId.trim()) {
      setUploadError('Enter the product ID before uploading photographs.')
      return
    }
    if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
      setUploadError('Cloudinary is not configured. Check the VITE_CLOUDINARY_* values in frontend/.env.')
      return
    }
    setUploading(true)
    setUploadError('')
    try {
      const uploaded = []
      for (const file of files) {
        if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image.`)
        const body = new FormData()
        body.append('file', file)
        body.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
        body.append('folder', `vajra/${draft.category.toLowerCase()}/${draft.productId.trim()}`)
        const response = await fetch(CLOUDINARY_UPLOAD_URL, { method: 'POST', body })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error?.message || `Upload failed for ${file.name}.`)
        uploaded.push({ url: result.secure_url, publicId: result.public_id })
      }
      update('images', [...draft.images, ...uploaded])
    } catch (error) {
      setUploadError(error.message || 'Unable to upload photographs. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  const submit = (event) => {
    event.preventDefault()
    const normalizedSizes = draft.variants.map((variant) => String(variant.size).trim().toUpperCase())
    if (new Set(normalizedSizes).size !== normalizedSizes.length) {
      setUploadError('Each size can only be added once for a product.')
      return
    }
    if (draft.published && draft.images.length === 0) {
      setUploadError('Upload at least one product photograph before publishing.')
      return
    }
    setUploadError('')
    const normalizedVariants = draft.variants.map((variant) => ({
      sku: `${draft.productId.trim()}-${String(variant.size).trim().toUpperCase().replace(/\s+/g, '')}`,
      size: String(variant.size).trim(),
      price: Number(variant.price),
      quantity: Math.max(0, Number(variant.quantity || 0)),
      available: Boolean(variant.available) && Number(variant.quantity || 0) > 0,
    }))
    onSave({
      ...draft,
      productId: draft.productId.trim().toUpperCase(),
      name: draft.name.trim(),
      description: draft.description.trim(),
      variants: normalizedVariants,
    })
  }

  return <div className="admin-editor-overlay" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onCancel()}>
    <section className="admin-editor" role="dialog" aria-modal="true" aria-label={isEditing ? 'Edit product' : 'Add product'}>
      <div className="admin-editor-header">
        <div><p className="admin-eyebrow">CATALOGUE MANAGEMENT</p><h2>{isEditing ? 'Edit product' : 'Add a new product'}</h2></div>
        <button className="admin-icon-button" onClick={onCancel} aria-label="Close editor">×</button>
      </div>
      <form onSubmit={submit} className="admin-editor-form">
        <div className="admin-form-grid">
          <label>Product ID / design code<input value={draft.productId} onChange={(event) => update('productId', event.target.value.toUpperCase())} placeholder="e.g. KUR001" required disabled={isEditing}/></label>
          <label>Product name<input value={draft.name} onChange={(event) => update('name', event.target.value)} placeholder="e.g. Floral Cotton Kurti" required/></label>
          <label>Category<select value={draft.category} disabled={isEditing} onChange={async (event) => { const nextCategory = event.target.value; update('category', nextCategory); if (!isEditing && onCategoryChange) update('productId', await onCategoryChange(nextCategory)) }}><option>Kurtis</option><option>Sarees</option><option>Kids</option></select></label>
          <label className="admin-full-field">Description<textarea rows="3" value={draft.description} onChange={(event) => update('description', event.target.value)} placeholder="Describe the fabric, design or occasion…"/></label>
        </div>

        <div className="admin-editor-section">
          <div className="admin-section-title"><div><h3>Product photographs</h3><p>Upload clear front, back and detail photographs.</p></div><label className="admin-upload-button">{uploading ? 'Uploading…' : '＋ Add photos'}<input type="file" accept="image/*" multiple onChange={uploadImages} disabled={uploading}/></label></div>
          {uploadError && <p className="admin-error" role="alert">{uploadError}</p>}
          <div className="admin-image-list">{draft.images.map((image, index) => <div className="admin-image-thumb" key={`${image.publicId || image.url}-${index}`}><img src={image.url} alt={`Product ${index + 1}`}/><button type="button" onClick={() => update('images', draft.images.filter((_, imageIndex) => imageIndex !== index))} aria-label="Remove image">×</button></div>)}</div>
          {!draft.images.length && <p className="admin-empty-inline">No photographs uploaded yet.</p>}
        </div>

        <div className="admin-editor-section">
          <div className="admin-section-title"><div><h3>Size, price & availability</h3><p>Each size gets its own SKU, such as KUR001-M.</p></div><button type="button" className="admin-text-button" onClick={() => update('variants', [...draft.variants, { size: '', price: draft.variants[0]?.price || '', quantity: 1, available: true }])}>＋ Add size</button></div>
          <div className="admin-variant-head"><span>Size</span><span>Price (₹)</span><span>Qty</span><span>Available</span><span/></div>
          {draft.variants.map((variant, index) => <div className="admin-variant-row" key={`${index}-${variant.size}`}>
            <input aria-label="Size" value={variant.size} onChange={(event) => updateVariant(index, 'size', event.target.value)} placeholder="M" required/>
            <input aria-label="Price" type="number" min="0" value={variant.price} onChange={(event) => updateVariant(index, 'price', event.target.value)} placeholder="799" required/>
            <input aria-label="Quantity" type="number" min="0" value={variant.quantity} onChange={(event) => updateVariant(index, 'quantity', event.target.value)} required/>
            <label className="admin-switch"><input type="checkbox" checked={Boolean(variant.available)} onChange={(event) => updateVariant(index, 'available', event.target.checked)}/><span/></label>
            <button type="button" className="admin-remove-variant" disabled={draft.variants.length === 1} onClick={() => update('variants', draft.variants.filter((_, variantIndex) => variantIndex !== index))} aria-label="Remove size">×</button>
          </div>)}
        </div>

        <div className="admin-publish-row">
          <label className="admin-check-label"><input type="checkbox" checked={draft.published} onChange={(event) => update('published', event.target.checked)}/> Publish on customer website</label>
          <label className="admin-check-label"><input type="checkbox" checked={draft.featured} onChange={(event) => update('featured', event.target.checked)}/> Mark as featured</label>
        </div>
        <div className="admin-editor-actions"><button type="button" className="admin-secondary-button" onClick={onCancel}>Cancel</button><button className="admin-primary-button" disabled={saving || uploading}>{saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save product'}</button></div>
      </form>
    </section>
  </div>
}

function AdminDashboard({ user, onLogout }) {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [editorProduct, setEditorProduct] = useState(null)
  const [editorOpen, setEditorOpen] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => onSnapshot(collection(db, 'products'), (snapshot) => {
    setProducts(snapshot.docs.map(makeProductFromDoc).sort((a, b) => (a.name || '').localeCompare(b.name || '')))
    setLoading(false)
  }, (error) => {
    setNotice(`Could not load products: ${error.message}`)
    setLoading(false)
  }), [])

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = category === 'All' || product.category === category
    const matchesSearch = `${product.productId || product.id} ${product.name || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesCategory && matchesSearch
  }), [products, category, search])

  const totalUnits = products.reduce((total, product) => total + product.variants.reduce((sum, variant) => sum + Number(variant.quantity || 0), 0), 0)
  const availableVariants = products.reduce((total, product) => total + product.variants.filter((variant) => variant.available && Number(variant.quantity || 0) > 0).length, 0)

  const nextProductId = async (selectedCategory) => {
    const prefix = CATEGORY_PREFIX[selectedCategory]
    const snapshot = await getDocs(query(collection(db, 'products'), where('category', '==', selectedCategory)))
    const highest = snapshot.docs.reduce((max, item) => {
      const match = String(item.id).match(new RegExp(`^${prefix}(\\d+)$`))
      return match ? Math.max(max, Number(match[1])) : max
    }, 0)
    return `${prefix}${String(highest + 1).padStart(3, '0')}`
  }

  const openNewProduct = async () => {
    try {
      const productId = await nextProductId('Kurtis')
      setEditorProduct({ ...EMPTY_DRAFT, productId })
      setIsEditing(false)
      setEditorOpen(true)
    } catch (error) {
      setNotice(`Could not generate a product ID: ${error.message}`)
    }
  }

  const saveProduct = async (product) => {
    setSaving(true)
    try {
      const productRef = doc(db, 'products', product.productId)
      const existing = await getDoc(productRef)
      if (!isEditing && existing.exists()) throw new Error('That product ID is already in use. Please generate a new ID.')
      const payload = {
        productId: product.productId,
        name: product.name,
        category: product.category,
        description: product.description,
        images: product.images,
        variants: product.variants,
        published: Boolean(product.published),
        featured: Boolean(product.featured),
        updatedAt: serverTimestamp(),
        ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
      }
      await setDoc(productRef, payload, { merge: true })
      setEditorOpen(false)
      setEditorProduct(null)
      setIsEditing(false)
      setNotice(`${product.name} saved successfully.`)
    } catch (error) {
      setNotice(`Unable to save product: ${error.message}`)
    } finally {
      setSaving(false)
    }
  }

  const removeProduct = async (product) => {
    if (!window.confirm(`Delete ${product.name} (${product.productId || product.id})? This removes the catalogue record but does not delete its Cloudinary photographs.`)) return
    try {
      await deleteDoc(doc(db, 'products', product.id))
      setNotice(`${product.name} was deleted from the catalogue.`)
    } catch (error) {
      setNotice(`Unable to delete product: ${error.message}`)
    }
  }

  const editProduct = (product) => {
    setEditorProduct(product)
    setIsEditing(true)
    setEditorOpen(true)
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <a className="admin-sidebar-brand" href="/"><span className="admin-sidebar-mark">V</span><span>VAJRA<small>BY VAIGA</small></span></a>
      <div className="admin-sidebar-label">WORKSPACE</div>
      <a className="admin-side-link active" href="#catalogue">▦ <span>Product catalogue</span></a>
      <a className="admin-side-link" href="/" target="_blank" rel="noreferrer">↗ <span>View website</span></a>
      <div className="admin-sidebar-bottom"><div className="admin-user-chip"><span>{user.email?.[0]?.toUpperCase() || 'A'}</span><div><strong>Administrator</strong><small>{user.email}</small></div></div><button onClick={onLogout} className="admin-logout-button">↪ Sign out</button></div>
    </aside>

    <main className="admin-main" id="catalogue">
      <header className="admin-topbar"><div><p className="admin-eyebrow">VAJRA BY VAIGA · ADMINISTRATION</p><h1>Product <em>catalogue.</em></h1></div><button className="admin-primary-button" onClick={openNewProduct}>＋ Add product</button></header>
      {notice && <div className="admin-notice" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification">×</button></div>}

      <section className="admin-stats-grid">
        <article><span>DESIGN LISTINGS</span><strong>{products.length}</strong><small>Products in your catalogue</small></article>
        <article><span>TOTAL UNITS</span><strong>{totalUnits}</strong><small>Across all sizes</small></article>
        <article><span>AVAILABLE SIZES</span><strong>{availableVariants}</strong><small>Variants customers can enquire about</small></article>
        <article><span>PUBLISHED</span><strong>{products.filter((product) => product.published).length}</strong><small>Visible on the customer website</small></article>
      </section>

      <section className="admin-products-panel">
        <div className="admin-products-heading"><div><h2>Your products</h2><p>Manage photographs, sizes, prices and availability.</p></div><span className="admin-count-pill">{filteredProducts.length} shown</span></div>
        <div className="admin-product-filters"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by product name or ID…"/><select value={category} onChange={(event) => setCategory(event.target.value)}><option>All</option><option>Kurtis</option><option>Sarees</option><option>Kids</option></select></div>
        {loading ? <div className="admin-loading">Loading your catalogue…</div> : filteredProducts.length ? <div className="admin-product-list">
          {filteredProducts.map((product) => <article className="admin-product-row" key={product.id}>
            <div className="admin-product-photo">{product.image ? <img src={product.image} alt={product.name}/> : <span>V</span>}</div>
            <div className="admin-product-description"><strong>{product.name}</strong><span>{product.productId || product.id} · {product.category}</span><small>{product.variants.length} size variant{product.variants.length === 1 ? '' : 's'} · {product.variants.reduce((sum, variant) => sum + Number(variant.quantity || 0), 0)} units</small></div>
            <div className="admin-product-status"><span className={product.published ? 'is-published' : 'is-draft'}>{product.published ? 'Published' : 'Draft'}</span><small>{product.variants.some((variant) => variant.available && Number(variant.quantity || 0) > 0) ? 'In stock' : 'Unavailable'}</small></div>
            <div className="admin-product-actions"><button onClick={() => editProduct(product)}>Edit</button><button className="admin-delete-button" onClick={() => removeProduct(product)} aria-label={`Delete ${product.name}`}>Delete</button></div>
          </article>)}
        </div> : <div className="admin-empty-state"><span>✧</span><h3>Your catalogue starts here.</h3><p>Add your first design, upload its photographs and list the available sizes.</p><button className="admin-primary-button" onClick={openNewProduct}>＋ Add your first product</button></div>}
      </section>
      <p className="admin-security-note">Your catalogue is stored in Firebase. Only approved administrator accounts can make changes.</p>
    </main>
    {editorOpen && <ProductEditor key={editorProduct?.productId || 'new'} initialProduct={editorProduct} isEditing={isEditing} onSave={saveProduct} onCategoryChange={nextProductId} onCancel={() => { setEditorOpen(false); setEditorProduct(null); setIsEditing(false) }} saving={saving}/>}
  </div>
}

export default function AdminApp() {
  const [user, setUser] = useState(null)
  const [access, setAccess] = useState('checking')
  const [loginBusy, setLoginBusy] = useState(false)
  const [loginError, setLoginError] = useState('')

  useEffect(() => onAuthStateChanged(auth, async (currentUser) => {
    setUser(currentUser)
    if (!currentUser) {
      setAccess('signed-out')
      return
    }
    setAccess('checking')
    try {
      const adminSnapshot = await getDoc(doc(db, 'admins', currentUser.uid))
      if (adminSnapshot.exists() && adminSnapshot.data().role === 'admin' && adminSnapshot.data().active === true) {
        setAccess('admin')
      } else {
        setAccess('denied')
      }
    } catch (error) {
      setLoginError(`Unable to verify administrator access: ${error.message}`)
      setAccess('denied')
    }
  }), [])

  const login = async (email, password) => {
    setLoginBusy(true)
    setLoginError('')
    try {
      await signInWithEmailAndPassword(auth, email, password)
    } catch (error) {
      setLoginError(error.code === 'auth/invalid-credential' ? 'Email or password is incorrect.' : error.message)
    } finally {
      setLoginBusy(false)
    }
  }

  const logout = async () => {
    await signOut(auth)
    setLoginError('')
  }

  if (access === 'checking') return <main className="admin-loading-screen"><div className="admin-login-emblem">V</div><p>Verifying administrator access…</p></main>
  if (access === 'denied') return <main className="admin-login-shell"><section className="admin-login-card"><div className="admin-login-emblem">V</div><p className="admin-eyebrow">VAJRA BY VAIGA</p><h1>Access <em>restricted.</em></h1><p className="admin-muted">This account is not registered as an active administrator. Ask the project owner to add your Firebase UID to the <code>admins</code> collection.</p>{loginError && <p className="admin-error">{loginError}</p>}<button className="admin-primary-button" onClick={logout}>Sign out</button><a className="admin-back-link centered" href="/">Return to website</a></section></main>
  if (!user) return <AdminLogin onLogin={login} busy={loginBusy} error={loginError}/>
  return <AdminDashboard user={user} onLogout={logout}/>
}

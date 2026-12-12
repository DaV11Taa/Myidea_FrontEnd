import { useEffect, useState } from 'react'
import { shopFetch } from './customer'
import { addOrLogin, money } from './cart'
import StockPill from './StockPill'
import PartRow from './PartRow'
import QuantityStepper from './QuantityStepper'
import { usePageMeta, productData, shortDescription } from './seo'

// Nobody may put more than 10 of one part in the cart (the server says the same)
const MAX_QUANTITY = 10

// Up to 2 parts from OTHER categories that are in stock, each from a different category
function boughtTogether(products, product) {
	const picked = []
	for (const p of products) {
		const category = p.category?._id
		if (p.stock === 0 || category === product.category?._id) continue
		if (picked.some((q) => q.category?._id === category)) continue
		picked.push(p)
		if (picked.length === 2) break
	}
	return picked
}

// The big picture, and up to 4 small ones under it. Clicking a small one shows it big
function Pictures({ product }) {
	const images = (product.images || []).slice(0, 4)
	const [shown, setShown] = useState(0)

	return (
		<div className="item-pictures">
			{images.length > 0 ? (
				<img className="item-big" src={images[shown].url} alt={product.title} />
			) : (
				<div className="item-big thumb-empty">{product.specs?.[0]?.value}</div>
			)}
			{images.length > 1 && (
				<div className="item-smalls">
					{images.map((image, i) => (
						<button
							key={image.url}
							className={i === shown ? 'item-small item-small-shown' : 'item-small'}
							onClick={() => setShown(i)}
							aria-label={`Picture ${i + 1}`}
						>
							<img src={image.url} alt="" />
						</button>
					))}
				</div>
			)}
		</div>
	)
}

// Quantity, "Add to cart", and what happened
function BuyBox({ product }) {
	const [quantity, setQuantity] = useState(1)
	const [state, setState] = useState('ready') // ready, busy, added
	const [error, setError] = useState('')
	const max = Math.min(MAX_QUANTITY, product.stock)

	async function handleAdd() {
		setError('')
		setState('busy')
		try {
			const added = await addOrLogin(product._id, quantity)
			setState(added ? 'added' : 'ready')
			if (added) setTimeout(() => setState('ready'), 2000)
		} catch (err) {
			setError(err.message)
			setState('ready')
		}
	}

	return (
		<div className="buy-box">
			<div className="buy-row">
				<QuantityStepper value={quantity} max={max} onChange={setQuantity} disabled={product.stock === 0} />
				<button
					className="button button-primary"
					onClick={handleAdd}
					disabled={product.stock === 0 || state === 'busy'}
				>
					{state === 'added' ? 'Added ✓' : state === 'busy' ? 'Adding...' : 'Add to cart'}
				</button>
			</div>
			{error && <p className="error">{error}</p>}
			<p className="ships-today">Ships today if you order before 15:00.</p>
		</div>
	)
}

export default function ItemPage({ id }) {
	const [product, setProduct] = useState(null)
	const [others, setOthers] = useState([])
	const [error, setError] = useState('')

	useEffect(() => {
		// A new part: start at the top of the page
		window.scrollTo(0, 0)
		shopFetch(`/api/shop/products/${id}`)
			.then(setProduct)
			.catch((err) => setError(err.message))
		shopFetch('/api/shop/products')
			.then(setOthers)
			.catch(() => setOthers([])) // the page still works without "Often bought together"
	}, [id])

	// Title, description, picture and price for Google. A missing part is not shown in search (noindex)
	usePageMeta({
		title: product?.title || (error ? 'Part not found' : ''),
		description: product ? shortDescription(product) : undefined,
		image: product?.images?.[0]?.url,
		noindex: Boolean(error),
		data: product ? productData(product) : null,
	})

	if (error) {
		return (
			<section className="content item-missing">
				<h1>This part is not for sale right now.</h1>
				{error !== 'Product not found' && <p className="error">{error}</p>}
				<a className="button" href="/">
					Back to the catalog
				</a>
			</section>
		)
	}
	if (!product) return <p className="content muted">Loading the part...</p>

	const category = product.category
	const related = boughtTogether(others, product)

	return (
		<div className="content item-page">
			<nav className="breadcrumb" aria-label="Breadcrumb">
				<a href="/">Parts</a>
				{category && (
					<>
						{' / '}
						<a href={`/?category=${category._id}`}>{category.name}</a>
					</>
				)}
				{' / '}
				<span>{product.title}</span>
			</nav>

			<div className="item-top">
				<Pictures product={product} />

				<div className="item-info">
					<p className="eyebrow">{[product.brand, category?.name].filter(Boolean).join(' · ')}</p>
					<h1>{product.title}</h1>
					<div className="item-price-row">
						<span className="item-price">{money(product.price)}</span>
						<StockPill stock={product.stock} />
					</div>
					<p className="item-description">{product.description}</p>
					<BuyBox product={product} />
				</div>
			</div>

			<div className="item-bottom">
				<section>
					<h2 className="item-heading">Spec sheet</h2>
					<dl className="spec-sheet">
						{(product.specs || []).map((spec) => (
							<div key={spec.label}>
								<dt>{spec.label}</dt>
								<dd>{spec.value}</dd>
							</div>
						))}
					</dl>
				</section>

				{related.length > 0 && (
					<section>
						<h2 className="item-heading">Often bought together</h2>
						<ul className="parts parts-compact">
							{related.map((p) => (
								<PartRow key={p._id} product={p} />
							))}
						</ul>
					</section>
				)}
			</div>
		</div>
	)
}

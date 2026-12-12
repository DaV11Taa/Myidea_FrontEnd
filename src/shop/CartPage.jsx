import { useState } from 'react'
import { useCustomer } from './customer'
import { usePageMeta } from './seo'
import { useCart, setQuantity, goToCheckout, money } from './cart'
import { getCheckoutQuery, goToLogin } from './route'
import QuantityStepper from './QuantityStepper'
import CheckoutResult from './CheckoutResult'

// The server allows at most 10 of one part
const MAX_QUANTITY = 10

// One line of the cart: picture, name, price, quantity, line total, Remove
function CartLine({ item }) {
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState('')

	// 0 removes the line
	async function change(quantity) {
		setError('')
		setBusy(true)
		try {
			await setQuantity(item.productId, quantity)
		} catch (err) {
			setError(err.message)
		} finally {
			setBusy(false)
		}
	}

	return (
		<li className="cart-line">
			{item.image ? (
				<img className="cart-thumb thumb-image" src={item.image} alt="" />
			) : (
				<div className="cart-thumb thumb-empty" />
			)}

			<div className="cart-line-info">
				<a className="cart-line-title" href={`/part/${item.productId}`}>
					{item.title}
				</a>
				<span className="cart-line-price">{money(item.price)}</span>
				{item.priceChanged && <span className="muted cart-was">was {money(item.addedPrice)} when you added it</span>}
				{item.problem && <span className="problem-pill">{item.problem}</span>}
				{error && <span className="error">{error}</span>}
			</div>

			<div className="cart-line-controls">
				<QuantityStepper value={item.quantity} max={MAX_QUANTITY} onChange={change} disabled={busy} />
				<span className="cart-line-total">{money(item.lineTotal)}</span>
				<button className="text-button muted" onClick={() => change(0)} disabled={busy}>
					Remove
				</button>
			</div>
		</li>
	)
}

// The box on the right: the numbers and the Pay button
function Summary({ cart }) {
	const [waiting, setWaiting] = useState(false)
	const [error, setError] = useState('')

	async function pay() {
		setError('')
		setWaiting(true)
		try {
			await goToCheckout() // leaves the site for Stripe's page
		} catch (err) {
			setError(err.message)
			setWaiting(false)
		}
	}

	return (
		<aside className="summary">
			<h2>Summary</h2>
			<div className="summary-row">
				<span>Items</span>
				<span>{cart.count}</span>
			</div>
			<div className="summary-row">
				<span>Subtotal</span>
				<span>{money(cart.total)}</span>
			</div>
			<hr />
			<div className="summary-row summary-total">
				<span>Total</span>
				<strong>{money(cart.total)}</strong>
			</div>
			<button className="button button-primary summary-pay" onClick={pay} disabled={!cart.canCheckout || waiting}>
				{waiting ? 'Opening the payment page...' : 'Pay with card'}
			</button>
			{error && <p className="error">{error}</p>}
			{cart.canCheckout ? (
				<p className="summary-note muted">You pay on Stripe's secure page. Test mode: no real money.</p>
			) : (
				<p className="summary-note error">One item has a problem. Fix it or remove it to pay.</p>
			)}
		</aside>
	)
}

function EmptyCart() {
	return (
		<div className="empty-cart">
			<h2>Your cart is empty.</h2>
			<p className="muted">Start with a part from the categories, or a full kit.</p>
			<a className="button" href="/">
				Shop parts
			</a>
		</div>
	)
}

export default function CartPage() {
	usePageMeta({ title: 'Cart', noindex: true })
	const customer = useCustomer()
	const cart = useCart()
	const { checkout, sessionId } = getCheckoutQuery()
	const result = checkout && <CheckoutResult checkout={checkout} sessionId={sessionId} />

	if (!customer) {
		return (
			<section className="content cart-page">
				{result}
				<div className="empty-cart">
					<h2>Log in to see your cart.</h2>
					<button className="button button-primary" onClick={() => goToLogin()}>
						Log in
					</button>
				</div>
			</section>
		)
	}

	if (!cart) {
		return (
			<section className="content cart-page">
				{result}
				<p className="muted">Loading your cart...</p>
			</section>
		)
	}

	return (
		<section className="content cart-page">
			{result}
			<h1>Your cart ({cart.count})</h1>
			{cart.items.length === 0 ? (
				<EmptyCart />
			) : (
				<div className="cart-columns">
					<ul className="cart-lines">
						{cart.items.map((item) => (
							<CartLine key={item.productId} item={item} />
						))}
					</ul>
					<Summary cart={cart} />
				</div>
			)}
		</section>
	)
}

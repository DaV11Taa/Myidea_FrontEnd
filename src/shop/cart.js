import { useEffect, useState } from 'react'
import { shopFetch, getCustomer, useCustomer } from './customer'
import { goToLogin } from './route'

// Every change to the cart is announced, so the header and the cart page show it at once
function announce(cart) {
	window.dispatchEvent(new CustomEvent('cart', { detail: cart }))
	return cart
}

export async function refreshCart() {
	return announce(await shopFetch('/api/cart'))
}

export async function addToCart(productId, quantity = 1) {
	const cart = await shopFetch('/api/cart/items', {
		method: 'POST',
		body: JSON.stringify({ productId, quantity }),
	})
	return announce(cart)
}

// The "Add" buttons use this: a logged-out visitor goes to the login page first,
// and the part is added after the login. Gives back true when the part was added now.
export async function addOrLogin(productId, quantity = 1) {
	if (!getCustomer()) {
		goToLogin('Log in to add parts to your cart', { add: productId, quantity })
		return false
	}
	await addToCart(productId, quantity)
	return true
}

// 0 removes the item
export async function setQuantity(productId, quantity) {
	const cart = await shopFetch(`/api/cart/items/${productId}`, {
		method: 'PUT',
		body: JSON.stringify({ quantity }),
	})
	return announce(cart)
}

// Ask our server for a Stripe payment page, then go there
export async function goToCheckout() {
	const { url } = await shopFetch('/api/checkout/session', { method: 'POST' })
	window.location.assign(url)
}

export function getCheckoutResult(sessionId) {
	return shopFetch(`/api/checkout/session/${sessionId}`)
}

// GET /api/orders/mine → my orders, newest first
export function getMyOrders() {
	return shopFetch('/api/orders/mine')
}

// "#0A1B2C": the last 6 characters of an order's id, the same number the admin sees
export function orderNumber(id) {
	return `#${String(id).slice(-6).toUpperCase()}`
}

// 12.5 → "12.50 ₾"
export function money(amount) {
	return `${Number(amount).toFixed(2)} ₾`
}

// React hook: the logged-in customer's cart, or null (logged out, or still loading)
export function useCart() {
	const customer = useCustomer()
	const customerId = customer?._id
	// We remember whose cart it is, so after a logout or a new login we never show someone else's cart
	const [saved, setSaved] = useState(null)

	useEffect(() => {
		const update = (event) => setSaved({ owner: getCustomer()?._id, cart: event.detail })
		window.addEventListener('cart', update)
		return () => window.removeEventListener('cart', update)
	}, [])

	// Load the cart when someone logs in (the answer comes back through the 'cart' event)
	useEffect(() => {
		if (customerId) refreshCart().catch(() => {})
	}, [customerId])

	if (!customerId || !saved || saved.owner !== customerId) return null
	return saved.cart
}

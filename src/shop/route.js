import { useEffect, useState } from 'react'

// "#/part/123?q=motor" → { page: 'part', id: '123', query: URLSearchParams }
function readHash() {
	const [path, search = ''] = window.location.hash.replace(/^#\/?/, '').split('?')
	const [page, id] = path.split('/')
	return { page: page || 'catalog', id, query: new URLSearchParams(search) }
}

// React hook: which view to show. Updates when the address hash changes (links, back button)
export function useHashRoute() {
	const [route, setRoute] = useState(readHash)
	useEffect(() => {
		const update = () => setRoute(readHash())
		window.addEventListener('hashchange', update)
		window.addEventListener('route', update)
		return () => {
			window.removeEventListener('hashchange', update)
			window.removeEventListener('route', update)
		}
	}, [])
	return route
}

export function go(hash) {
	window.location.hash = hash
}

// Stripe sends the customer back to "/?checkout=success&session_id=..." or "/?checkout=cancelled"
export function getCheckoutQuery() {
	const params = new URLSearchParams(window.location.search)
	return { checkout: params.get('checkout'), sessionId: params.get('session_id') }
}

// Remove "?checkout=..." from the address without reloading the page
export function clearCheckoutQuery() {
	window.history.replaceState(null, '', `${window.location.pathname}#/cart`)
	window.dispatchEvent(new Event('route'))
}

// Where to go after logging in. Kept in memory: a page reload forgets it, and that is fine
let afterLogin = null

// Send the visitor to the login page and remember the page they were on.
// "then" is an optional job for after the login, for example { add: productId, quantity: 2 }
export function goToLogin(message = '', then = null) {
	const back = window.location.hash.startsWith('#/account') ? '#/' : window.location.hash || '#/'
	afterLogin = { back, message, then }
	go('#/account')
}

// Read (and forget) what goToLogin remembered
export function takeAfterLogin() {
	const value = afterLogin || { back: '#/', message: '', then: null }
	afterLogin = null
	return value
}

export function peekAfterLogin() {
	return afterLogin
}

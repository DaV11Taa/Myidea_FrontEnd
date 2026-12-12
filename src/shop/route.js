import { useEffect, useState } from 'react'

// "/part/123?q=motor" → { page: 'part', id: '123', query: URLSearchParams }
// Real addresses (not "#/part/123"): Google reads the part after # as "the same page"
function readAddress() {
	const [page, id] = window.location.pathname.replace(/^\/+/, '').split('/')
	return { page: page || 'catalog', id, query: new URLSearchParams(window.location.search) }
}

// Links shared before this lesson look like "/#/part/123". Turn them into "/part/123"
function upgradeOldLink() {
	const hash = window.location.hash
	if (hash.startsWith('#/')) window.history.replaceState(null, '', hash.slice(1))
}

// A click on <a href="/part/123"> inside our site: change the address WITHOUT reloading the page.
// Ctrl/Cmd+click, middle click and links to other sites keep their normal browser behaviour.
function onLinkClick(event) {
	if (event.defaultPrevented || event.button !== 0) return
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
	const link = event.target.closest?.('a[href]')
	if (!link || link.target || link.hasAttribute('download')) return
	const url = new URL(link.href)
	if (url.origin !== window.location.origin) return
	event.preventDefault()
	go(url.pathname + url.search)
}

// React hook: which view to show. Updates on our links, go(), and the back/forward buttons
export function useRoute() {
	const [route, setRoute] = useState(() => {
		upgradeOldLink()
		return readAddress()
	})
	useEffect(() => {
		const update = () => setRoute(readAddress())
		window.addEventListener('popstate', update) // back and forward buttons
		window.addEventListener('route', update) // our own go()
		document.addEventListener('click', onLinkClick)
		return () => {
			window.removeEventListener('popstate', update)
			window.removeEventListener('route', update)
			document.removeEventListener('click', onLinkClick)
		}
	}, [])
	return route
}

// go('/cart'): a new address in the history (so Back works), and the view updates
export function go(address) {
	if (address === window.location.pathname + window.location.search) return
	window.history.pushState(null, '', address)
	window.dispatchEvent(new Event('route'))
}

// Stripe sends the customer back to "/?checkout=success&session_id=..." or "/?checkout=cancelled"
export function getCheckoutQuery() {
	const params = new URLSearchParams(window.location.search)
	return { checkout: params.get('checkout'), sessionId: params.get('session_id') }
}

// Remove "?checkout=..." from the address without reloading the page
export function clearCheckoutQuery() {
	window.history.replaceState(null, '', '/cart')
	window.dispatchEvent(new Event('route'))
}

// Where to go after logging in. Kept in memory: a page reload forgets it, and that is fine
let afterLogin = null

// Send the visitor to the login page and remember the page they were on.
// "then" is an optional job for after the login, for example { add: productId, quantity: 2 }
export function goToLogin(message = '', then = null) {
	const here = window.location.pathname + window.location.search
	const back = here.startsWith('/account') ? '/' : here
	afterLogin = { back, message, then }
	go('/account')
}

// Read (and forget) what goToLogin remembered
export function takeAfterLogin() {
	const value = afterLogin || { back: '/', message: '', then: null }
	afterLogin = null
	return value
}

export function peekAfterLogin() {
	return afterLogin
}

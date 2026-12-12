import { render, screen, act, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useRoute, go, goToLogin, takeAfterLogin, clearCheckoutQuery } from './route'
import { shortDescription } from './seo'
import ItemPage from './ItemPage'

function Where() {
	const route = useRoute()
	return (
		<div>
			<p data-testid="where">{`${route.page}|${route.id || ''}|${route.query.toString()}`}</p>
			<a href="/cart">Cart</a>
			<a href="/part/77?q=motor">Part 77</a>
			<a href="https://stripe.com/receipt">Receipt</a>
			<a href="/files/list.csv" download>
				Download
			</a>
		</div>
	)
}
const where = () => screen.getByTestId('where').textContent
const meta = (sel) => document.head.querySelector(sel)?.getAttribute('content')
const jsonLd = () => [...document.head.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent))

beforeEach(() => window.history.replaceState(null, '', '/'))
afterEach(() => {
	cleanup()
	vi.unstubAllGlobals()
})

// ---------------- Addresses ----------------
test('route: reads the page, id and query from the real address', () => {
	window.history.replaceState(null, '', '/part/123?q=motor')
	render(<Where />)
	expect(where()).toBe('part|123|q=motor')
})

test('route: the home page is the catalog', () => {
	render(<Where />)
	expect(where()).toBe('catalog||')
})

test('route: an old "#/part/9" link becomes "/part/9"', () => {
	window.history.replaceState(null, '', '/#/part/9')
	render(<Where />)
	expect(window.location.pathname).toBe('/part/9')
	expect(window.location.hash).toBe('')
	expect(where()).toBe('part|9|')
})

test('route: our links change the address without a page load, and Back works', () => {
	render(<Where />)
	const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
	act(() => screen.getByText('Part 77').dispatchEvent(click))
	expect(click.defaultPrevented).toBe(true)
	expect(window.location.pathname + window.location.search).toBe('/part/77?q=motor')
	expect(where()).toBe('part|77|q=motor')

	act(() => screen.getByText('Cart').click())
	expect(where()).toBe('cart||')

	act(() => {
		window.history.back()
	})
	return waitFor(() => expect(where()).toBe('part|77|q=motor'))
})

test('route: Ctrl+click, other sites and downloads are left to the browser', () => {
	render(<Where />)
	const ctrl = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ctrlKey: true })
	screen.getByText('Cart').dispatchEvent(ctrl)
	expect(ctrl.defaultPrevented).toBe(false)
	const other = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
	// jsdom cannot open other sites; stop it after our handler has had its turn
	document.addEventListener('click', (e) => e.preventDefault(), { once: true })
	screen.getByText('Receipt').dispatchEvent(other)
	expect(window.location.pathname).toBe('/')
	const download = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 })
	document.addEventListener('click', (e) => e.preventDefault(), { once: true })
	screen.getByText('Download').dispatchEvent(download)
	expect(window.location.pathname).toBe('/')
	expect(where()).toBe('catalog||')
})

test('route: go() adds one history entry, and none for the same address', () => {
	render(<Where />)
	const push = vi.spyOn(window.history, 'pushState')
	act(() => go('/cart'))
	act(() => go('/cart'))
	expect(push).toHaveBeenCalledTimes(1)
	push.mockRestore()
	expect(where()).toBe('cart||')
})

test('route: login remembers the page, with its query', () => {
	window.history.replaceState(null, '', '/part/5?q=frame')
	render(<Where />)
	act(() => goToLogin('Log in to add parts'))
	expect(where()).toBe('account||')
	expect(takeAfterLogin()).toMatchObject({ back: '/part/5?q=frame', message: 'Log in to add parts' })
	expect(takeAfterLogin().back).toBe('/')
})

test('route: back from Stripe, the checkout query is cleared to /cart', () => {
	window.history.replaceState(null, '', '/?checkout=success&session_id=cs_1')
	render(<Where />)
	act(() => clearCheckoutQuery())
	expect(window.location.pathname + window.location.search).toBe('/cart')
	expect(where()).toBe('cart||')
})

// ---------------- Page facts for Google ----------------
const motor = {
	_id: 'p1',
	title: '2207 motor',
	brand: 'T-Motor',
	description: 'A 2207 1950KV motor for 5-inch freestyle builds.',
	price: 189,
	stock: 3,
	specs: [{ label: 'KV', value: '1950' }],
	images: [{ url: 'https://img.example.com/motor.jpg' }],
	category: { _id: 'c1', name: 'Motors' },
}
function stubShop(product) {
	vi.stubGlobal(
		'fetch',
		vi.fn((url) => {
			const path = new URL(url).pathname
			if (path === '/api/shop/products') return Promise.resolve(new Response(JSON.stringify([]), { status: 200 }))
			if (product) return Promise.resolve(new Response(JSON.stringify(product), { status: 200 }))
			return Promise.resolve(new Response(JSON.stringify({ message: 'Product not found' }), { status: 404 }))
		}),
	)
}

test('item page: title, description, address, picture, and index', async () => {
	window.history.replaceState(null, '', '/part/p1?q=motor')
	stubShop(motor)
	render(<ItemPage id="p1" />)
	await screen.findByRole('heading', { name: '2207 motor' })
	await waitFor(() => expect(document.title).toBe('2207 motor · RotorLab'))
	expect(meta('meta[name="description"]')).toBe('A 2207 1950KV motor for 5-inch freestyle builds.')
	expect(meta('meta[name="robots"]')).toBe('index, follow')
	expect(document.head.querySelector('link[rel="canonical"]').getAttribute('href')).toBe('http://localhost:3000/part/p1')
	expect(meta('meta[property="og:image"]')).toBe('https://img.example.com/motor.jpg')
	expect(meta('meta[property="og:title"]')).toBe('2207 motor · RotorLab')
})

test('item page: structured data with price, currency and stock, removed on leaving', async () => {
	window.history.replaceState(null, '', '/part/p1')
	stubShop(motor)
	const { unmount } = render(<ItemPage id="p1" />)
	await screen.findByRole('heading', { name: '2207 motor' })
	await waitFor(() => expect(jsonLd()).toHaveLength(1))
	expect(jsonLd()[0]).toMatchObject({
		'@type': 'Product',
		name: '2207 motor',
		brand: { name: 'T-Motor' },
		image: ['https://img.example.com/motor.jpg'],
		offers: { price: '189.00', priceCurrency: 'GEL', availability: 'https://schema.org/InStock' },
	})
	unmount()
	expect(jsonLd()).toHaveLength(0)
})

test('item page: out of stock says so; a missing part is noindex', async () => {
	stubShop({ ...motor, stock: 0 })
	const { unmount } = render(<ItemPage id="p1" />)
	await screen.findByRole('heading', { name: '2207 motor' })
	await waitFor(() => expect(jsonLd()[0].offers.availability).toBe('https://schema.org/OutOfStock'))
	unmount()

	stubShop(null)
	render(<ItemPage id="nope" />)
	await screen.findByText('This part is not for sale right now.')
	await waitFor(() => expect(meta('meta[name="robots"]')).toBe('noindex'))
	expect(document.title).toBe('Part not found · RotorLab')
	expect(jsonLd()).toHaveLength(0)
	expect(meta('meta[property="og:image"]')).toBeUndefined()
})

test('item page: the breadcrumb link goes home without a page load', async () => {
	window.history.replaceState(null, '', '/part/p1')
	stubShop(motor)
	render(
		<>
			<Where />
			<ItemPage id="p1" />
		</>,
	)
	await screen.findByRole('heading', { name: '2207 motor' })
	fireEvent.click(screen.getByRole('link', { name: 'Parts' }))
	expect(window.location.pathname).toBe('/')
	expect(where()).toBe('catalog||')
	expect(screen.getByRole('link', { name: 'Motors' })).toHaveAttribute('href', '/?category=c1')
})

test('short description: specs when there is no text, and at most 155 characters', () => {
	expect(shortDescription({ description: '', specs: [{ label: 'KV', value: '1950' }, { label: 'Weight', value: '32 g' }] })).toBe('KV 1950, Weight 32 g')
	const long = shortDescription({ description: 'word '.repeat(60) })
	expect(long.length).toBeLessThanOrEqual(155)
	expect(long.endsWith('...')).toBe(true)
})

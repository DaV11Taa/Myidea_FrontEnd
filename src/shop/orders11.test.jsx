import { render, screen, cleanup, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import MyOrders from './MyOrders'
import CheckoutResult from './CheckoutResult'

const orders = [
	{ _id: '6650aa0000000000000a1b2c', createdAt: '2026-12-04T10:00:00.000Z', status: 'shipped', paymentStatus: 'paid', total: 378, items: [{ product: 'p1', title: '2207 motor', price: 189, quantity: 2 }] },
	{ _id: '6650aa0000000000004f2e91', createdAt: '2026-12-03T10:00:00.000Z', status: 'cancelled', paymentStatus: 'refunded', total: 145, items: [{ product: 'p2', title: '5-inch frame', price: 145, quantity: 1 }] },
	{ _id: '6650aa0000000000007c3d02', createdAt: '2026-12-02T10:00:00.000Z', status: 'pending', paymentStatus: 'unpaid', total: 60, items: [{ product: 'p3', title: '4S battery', price: 60, quantity: 1 }] },
]
let calls
function stub(routes) {
	calls = []
	vi.stubGlobal(
		'fetch',
		vi.fn((url, options = {}) => {
			const path = new URL(url).pathname
			calls.push({ path, auth: options.headers?.Authorization })
			const [status, body] = routes[path] || [404, { message: 'Not found' }]
			return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
		}),
	)
}
beforeEach(() => localStorage.setItem('customerToken', 'tok'))
afterEach(() => {
	cleanup()
	localStorage.clear()
	vi.unstubAllGlobals()
})

test('my orders: number, status in words, items and total, with my token', async () => {
	stub({ '/api/orders/mine': [200, orders] })
	render(<MyOrders />)
	const first = (await screen.findByText('#0A1B2C')).closest('article')
	expect(within(first).getByText('On the way')).toHaveClass('pill', 'pill-ok')
	expect(within(first).getByText('2 × 2207 motor · 189.00 ₾')).toBeInTheDocument()
	expect(within(first).getByText('Total: 378.00 ₾')).toBeInTheDocument()
	expect(screen.getByText('Cancelled, money returned')).toHaveClass('pill-bad')
	expect(screen.getByText('Waiting for payment')).toHaveClass('pill')
	expect(calls[0]).toEqual({ path: '/api/orders/mine', auth: 'Bearer tok' })
})

test('my orders: none yet, and a server error', async () => {
	stub({ '/api/orders/mine': [200, []] })
	render(<MyOrders />)
	expect(await screen.findByText('No orders yet.')).toBeInTheDocument()
	cleanup()
	stub({ '/api/orders/mine': [401, { message: 'Please log in again' }] })
	render(<MyOrders />)
	expect(await screen.findByText('Please log in again')).toBeInTheDocument()
})

test('after paying: the order number is shown', async () => {
	stub({
		'/api/checkout/session/cs_1': [200, { paid: true, total: 378, email: 'nika@example.com', orderId: '6650aa0000000000000a1b2c', orderStatus: 'paid' }],
		'/api/cart': [200, { items: [], total: 0, count: 0, canCheckout: false }],
	})
	render(<CheckoutResult checkout="success" sessionId="cs_1" />)
	expect(await screen.findByText(/Your payment of 378.00 ₾ went through/)).toBeInTheDocument()
	expect(screen.getByText('#0A1B2C')).toBeInTheDocument()
})

test('after paying: no order number line when the server has none', async () => {
	stub({ '/api/checkout/session/cs_2': [200, { paid: true, total: 60, email: 'mari@example.com', orderId: null }], '/api/cart': [200, { items: [] }] })
	render(<CheckoutResult checkout="success" sessionId="cs_2" />)
	expect(await screen.findByText(/went through/)).toBeInTheDocument()
	expect(screen.queryByText(/order number/)).not.toBeInTheDocument()
})

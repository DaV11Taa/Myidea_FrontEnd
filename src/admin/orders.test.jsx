import { render, screen, within, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import OrdersAdmin from './OrdersAdmin'

// ---- a fake server behind fetch ----
let server
function makeOrders() {
	const o = (id, day, status, paymentStatus, total, email, name, extra = {}) => ({
		_id: id, createdAt: `2026-12-0${day}T10:00:00.000Z`, status, paymentStatus, total, email,
		user: { name, email }, items: [{ _id: 'i' + id, product: 'p1', title: '2207 motor', price: total, quantity: 1 }],
		history: [{ status: 'pending', at: `2026-12-0${day}T10:00:00.000Z`, note: '' }], ...extra,
	})
	const list = []
	for (let i = 1; i <= 12; i++) list.push(o(`6650aa0000000000000000${String(i).padStart(2, '0')}`, (i % 9) + 1, i % 3 === 0 ? 'shipped' : 'paid', 'paid', 10 * i, `c${i}@example.com`, `Customer ${i}`))
	list[0].stockProblem = 'Paid, but not enough stock for: 2207 motor'
	list[0].stripePaymentIntentId = 'pi_1'
	list[0].history.push({ status: 'paid', at: '2026-12-02T10:01:00.000Z', note: '' })
	return list
}
function json(status, body, headers = {}) {
	return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } }))
}
function fakeFetch(url, options = {}) {
	const u = new URL(url)
	const method = options.method || 'GET'
	server.calls.push({ path: u.pathname, query: Object.fromEntries(u.searchParams), method, auth: options.headers?.Authorization, body: options.body ? JSON.parse(options.body) : undefined })
	if (options.headers?.Authorization !== 'Bearer adm') return json(401, { message: 'Login required' })
	const parts = u.pathname.split('/') // ['', 'api', 'admin', 'orders', id, action]
	if (u.pathname === '/api/admin/orders') {
		let rows = server.orders.filter((x) => !u.searchParams.get('status') || x.status === u.searchParams.get('status'))
		const page = Number(u.searchParams.get('page')), limit = Number(u.searchParams.get('limit'))
		return json(200, { items: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, pages: Math.max(1, Math.ceil(rows.length / limit)) })
	}
	if (u.pathname === '/api/admin/orders/export') {
		if (server.exportFails) return json(400, { message: 'to must be a date like 2026-12-31' })
		return Promise.resolve(new Response('Order,Date\r\n', { status: 200, headers: { 'Content-Type': 'text/csv', 'Content-Disposition': `attachment; filename="orders-2026-12-04.${u.searchParams.get('format')}"` } }))
	}
	const order = server.orders.find((x) => x._id === parts[4])
	if (!order) return json(404, { message: 'Order not found' })
	if (method === 'GET') {
		return json(200, { ...order, number: order._id.slice(-6).toUpperCase(), payment: order.stripePaymentIntentId ? { card: { brand: 'visa', last4: '4242' }, receiptUrl: 'https://pay.stripe.com/receipts/x', refunded: 0 } : null })
	}
	if (parts[5] === 'status') {
		const next = { paid: 'shipped', shipped: 'delivered' }[order.status]
		if (server.body = options.body, JSON.parse(options.body).status !== next) return json(400, { message: 'no' })
		order.status = next
		order.history.push({ status: next, at: '2026-12-04T12:00:00.000Z', note: 'Changed by an admin' })
		return json(200, order)
	}
	if (parts[5] === 'refund') {
		if (server.refundFails) return json(502, { message: 'Stripe: Charge has already been refunded' })
		order.status = 'cancelled'
		order.paymentStatus = 'refunded'
		order.history.push({ status: 'cancelled', at: '2026-12-04T12:00:00.000Z', note: 'Refunded by an admin' })
		return json(200, order)
	}
	return json(404, { message: 'Route not found' })
}

let clicked
beforeEach(() => {
	server = { orders: makeOrders(), calls: [] }
	localStorage.setItem('adminToken', 'adm')
	vi.stubGlobal('fetch', vi.fn(fakeFetch))
	clicked = []
	URL.createObjectURL = vi.fn(() => 'blob:fake')
	URL.revokeObjectURL = vi.fn()
	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
		clicked.push({ href: this.href, download: this.download })
	})
})
afterEach(() => {
	cleanup()
	localStorage.clear()
	vi.restoreAllMocks()
	vi.unstubAllGlobals()
})
const listCalls = () => server.calls.filter((c) => c.path === '/api/admin/orders')

test('loads page 1 of 10 with the admin token and shows the order rows', async () => {
	render(<OrdersAdmin />)
	expect(await screen.findByText('12 orders')).toBeInTheDocument()
	expect(listCalls()[0]).toMatchObject({ auth: 'Bearer adm', query: { page: '1', limit: '10', sort: 'newest' } })
	expect(screen.getAllByRole('row')).toHaveLength(11) // header + 10
	expect(screen.getByText('Customer 1')).toBeInTheDocument()
	expect(screen.getByText('Page 1 of 2')).toBeInTheDocument()
	expect(screen.getByRole('button', { name: '‹ Previous' })).toBeDisabled()
})

test('next page, then a filter goes back to page 1', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByRole('button', { name: 'Next ›' }))
	expect(await screen.findByText('Page 2 of 2')).toBeInTheDocument()
	expect(listCalls().at(-1).query.page).toBe('2')
	await user.selectOptions(screen.getByLabelText('Status'), 'shipped')
	expect(await screen.findByText('4 orders')).toBeInTheDocument()
	expect(listCalls().at(-1).query).toMatchObject({ page: '1', status: 'shipped' })
})

test('search is sent on Enter, dates and sort are sent, Clear removes them', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	const n = listCalls().length
	await user.type(screen.getByLabelText('Search'), 'c3@')
	expect(listCalls().length).toBe(n) // nothing sent while typing
	await user.keyboard('{Enter}')
	await waitFor(() => expect(listCalls().at(-1).query.search).toBe('c3@'))
	await user.type(screen.getByLabelText('From'), '2026-12-01')
	await waitFor(() => expect(listCalls().at(-1).query.from).toBe('2026-12-01'))
	await user.selectOptions(screen.getByLabelText('Sort'), 'total-desc')
	await waitFor(() => expect(listCalls().at(-1).query).toMatchObject({ sort: 'total-desc', search: 'c3@', from: '2026-12-01' }))
	await user.click(screen.getByRole('button', { name: 'Clear' }))
	await waitFor(() => expect(listCalls().at(-1).query).toEqual({ sort: 'newest', page: '1', limit: '10' }))
	expect(screen.getByLabelText('Search')).toHaveValue('')
})

test('export uses the same filters, the token and the file name from the server', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.selectOptions(screen.getByLabelText('Status'), 'paid')
	await user.click(screen.getByRole('button', { name: 'Export Excel' }))
	await waitFor(() => expect(clicked).toHaveLength(1))
	const call = server.calls.find((c) => c.path === '/api/admin/orders/export')
	expect(call).toMatchObject({ auth: 'Bearer adm', query: { status: 'paid', sort: 'newest', format: 'xlsx' } })
	expect(call.query.page).toBeUndefined() // the file holds every page
	expect(clicked[0]).toEqual({ href: 'blob:fake', download: 'orders-2026-12-04.xlsx' })
	await user.click(screen.getByRole('button', { name: 'Export CSV' }))
	await waitFor(() => expect(clicked).toHaveLength(2))
	expect(clicked[1].download).toBe('orders-2026-12-04.csv')
})

test('a refused export shows the server message and downloads nothing', async () => {
	const user = userEvent.setup()
	server.exportFails = true
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByRole('button', { name: 'Export CSV' }))
	expect(await screen.findByText('to must be a date like 2026-12-31')).toBeInTheDocument()
	expect(clicked).toHaveLength(0)
	expect(screen.getByRole('button', { name: 'Export CSV' })).toBeEnabled()
})

test('clicking an order shows its details: customer, card, receipt, stock problem, items, history', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByText('Customer 1'))
	const details = (await screen.findByRole('heading', { name: /Order #000001 · paid/ })).closest('aside')
	expect(within(details).getByText(/c1@example.com/)).toBeInTheDocument()
	expect(within(details).getByText(/Paid with visa •••• 4242/)).toBeInTheDocument()
	expect(within(details).getByRole('link', { name: 'Stripe receipt' })).toHaveAttribute('href', 'https://pay.stripe.com/receipts/x')
	expect(within(details).getByText(/not enough stock for: 2207 motor/)).toBeInTheDocument()
	expect(within(details).getAllByRole('listitem')).toHaveLength(2)
	await user.click(within(details).getByRole('button', { name: 'Close' }))
	expect(screen.queryByRole('heading', { name: /Order #000001/ })).toBeNull()
})

test('Mark shipped sends PATCH, then the details and the list load again', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByText('Customer 1'))
	const details = (await screen.findByRole('heading', { name: /Order #000001 · paid/ })).closest('aside')
	const before = listCalls().length
	await user.click(within(details).getByRole('button', { name: 'Mark shipped' }))
	expect(await screen.findByRole('heading', { name: /Order #000001 · shipped/ })).toBeInTheDocument()
	const patch = server.calls.find((c) => c.method === 'PATCH')
	expect(patch).toMatchObject({ path: `/api/admin/orders/${server.orders[0]._id}/status`, body: { status: 'shipped' } })
	expect(listCalls().length).toBe(before + 1)
	expect(within(details).queryByRole('button', { name: 'Refund...' })).toBeNull() // shipped: no refund
	expect(within(details).getByRole('button', { name: 'Mark delivered' })).toBeInTheDocument()
})

test('refund needs two clicks, sends POST, and the order shows cancelled', async () => {
	const user = userEvent.setup()
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByText('Customer 2'))
	const details = (await screen.findByRole('heading', { name: /Order #000002 · paid/ })).closest('aside')
	await user.click(within(details).getByRole('button', { name: 'Refund...' }))
	expect(server.calls.some((c) => c.method === 'POST')).toBe(false)
	expect(within(details).getByText(/Give 20.00 ₾ back to the customer/)).toBeInTheDocument()
	await user.click(within(details).getByRole('button', { name: 'No' }))
	expect(within(details).queryByText(/Give 20.00 ₾ back/)).toBeNull()
	await user.click(within(details).getByRole('button', { name: 'Refund...' }))
	await user.click(within(details).getByRole('button', { name: 'Yes, refund' }))
	expect(await screen.findByRole('heading', { name: /Order #000002 · cancelled/ })).toBeInTheDocument()
	expect(server.calls.filter((c) => c.method === 'POST')).toHaveLength(1)
	expect(within(details).getByText(/Refunded by an admin/)).toBeInTheDocument()
	expect(within(details).queryByRole('button', { name: /Refund/ })).toBeNull()
})

test('a refused refund shows Stripe’s message and keeps the order paid', async () => {
	const user = userEvent.setup()
	server.refundFails = true
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByText('Customer 2'))
	const details = (await screen.findByRole('heading', { name: /Order #000002 · paid/ })).closest('aside')
	await user.click(within(details).getByRole('button', { name: 'Refund...' }))
	await user.click(within(details).getByRole('button', { name: 'Yes, refund' }))
	expect(await within(details).findByText('Stripe: Charge has already been refunded')).toBeInTheDocument()
	expect(within(details).getByRole('heading', { name: /· paid/ })).toBeInTheDocument()
	expect(within(details).getByRole('button', { name: 'Refund...' })).toBeEnabled()
})

test('an old order without history still shows a short timeline', async () => {
	const user = userEvent.setup()
	server.orders[1].history = undefined
	server.orders[1].paidAt = '2026-12-03T10:05:00.000Z'
	render(<OrdersAdmin />)
	await screen.findByText('12 orders')
	await user.click(screen.getByText('Customer 2'))
	const details = (await screen.findByRole('heading', { name: /Order #000002/ })).closest('aside')
	const steps = within(details).getAllByRole('listitem')
	expect(steps).toHaveLength(2)
	expect(steps[1]).toHaveTextContent('paid')
})

test('a logged-out admin (401) sees the message instead of a blank table', async () => {
	localStorage.removeItem('adminToken')
	render(<OrdersAdmin />)
	expect(await screen.findByText('Login required')).toBeInTheDocument()
})

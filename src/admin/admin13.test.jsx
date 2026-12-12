import { render, screen, within, waitFor, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import SalesDashboard from './SalesDashboard'
import CustomersAdmin from './CustomersAdmin'

let server
function json(status, body) {
	return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}
function analytics(query) {
	if (query.from > query.to) return json(400, { message: 'from must be on or before to' })
	const days = []
	for (let d = new Date(`${query.from}T12:00:00`); d.toLocaleDateString('sv-SE') <= query.to; d.setDate(d.getDate() + 1)) days.push(d.toLocaleDateString('sv-SE'))
	return json(200, {
		period: { from: query.from, to: query.to, days: days.length },
		previous: { from: '2026-10-01', to: '2026-10-30' },
		summary: { revenue: 857, orders: 3, pieces: 5, buyers: 2, averageOrder: 285.67, newCustomers: 2 },
		changes: { revenue: 78.9, orders: -25, averageOrder: 0, newCustomers: null },
		salesByDay: days.map((day, i) => ({ day, revenue: i === days.length - 1 ? 378 : i === 0 ? 189 : 0, orders: i === days.length - 1 ? 1 : 0 })),
		topProducts: [
			{ productId: 'p1', title: '2207 motor', pieces: 3, revenue: 567 },
			{ productId: 'p2', title: '5-inch frame', pieces: 2, revenue: 290 },
		],
		statuses: { pending: 1, paid: 4, shipped: 2, delivered: 7, cancelled: 1 },
	})
}
const customers = () => [
	{ _id: 'c1', name: 'Nika', email: 'nika@example.com', ordersCount: 2, totalSpent: 712, lastOrderAt: '2026-12-03T21:30:00.000Z', isBlocked: false, adminNote: '', createdAt: '2026-11-28T10:00:00.000Z' },
	{ _id: 'c2', name: 'Mari', email: 'mari@example.com', ordersCount: 1, totalSpent: 145, lastOrderAt: '2026-12-02T12:00:00.000Z', isBlocked: false, adminNote: '', createdAt: '2026-12-02T10:00:00.000Z' },
	{ _id: 'c3', name: 'Ana', email: 'ana@example.com', ordersCount: 0, totalSpent: 0, lastOrderAt: null, isBlocked: true, adminNote: 'Spam account', createdAt: '2026-12-03T10:00:00.000Z' },
]
function fakeFetch(url, options = {}) {
	const u = new URL(url)
	const method = options.method || 'GET'
	const query = Object.fromEntries(u.searchParams)
	const body = options.body ? JSON.parse(options.body) : undefined
	server.calls.push({ path: u.pathname, query, method, body, auth: options.headers?.Authorization })
	if (options.headers?.Authorization !== 'Bearer adm') return json(401, { message: 'Login required' })
	if (u.pathname === '/api/admin/analytics') return analytics(query)
	if (u.pathname === '/api/admin/customers') {
		const rows = server.customers.filter((c) => !query.search || c.name.toLowerCase().includes(query.search.toLowerCase()))
		return json(200, { items: rows, total: rows.length, page: Number(query.page), pages: 1 })
	}
	const c = server.customers.find((x) => x._id === u.pathname.split('/')[4])
	if (!c) return json(404, { message: 'Customer not found' })
	if (method === 'GET') {
		return json(200, {
			customer: c,
			stats: { ordersCount: c.ordersCount, totalSpent: c.totalSpent, averageOrder: c.ordersCount ? c.totalSpent / c.ordersCount : 0, firstOrderAt: c.lastOrderAt, lastOrderAt: c.lastOrderAt, refunded: c._id === 'c2' ? 1 : 0 },
			orders: c.ordersCount ? [{ _id: '6650aa0000000000000a1b2c', createdAt: '2026-12-03T21:30:00.000Z', total: 378, status: 'shipped' }] : [],
		})
	}
	if (server.patchFails) return json(400, { message: 'adminNote must be text' })
	Object.assign(c, body)
	return json(200, c)
}
beforeEach(() => {
	server = { calls: [], customers: customers() }
	localStorage.setItem('adminToken', 'adm')
	vi.stubGlobal('fetch', vi.fn(fakeFetch))
})
afterEach(() => {
	cleanup()
	localStorage.clear()
	vi.unstubAllGlobals()
})
const today = () => new Date().toLocaleDateString('sv-SE')

// ---------------- Sales ----------------
test('sales: starts with the last 30 days, ending today', async () => {
	render(<SalesDashboard />)
	expect(await screen.findByText('857.00 ₾')).toBeInTheDocument()
	const q = server.calls[0].query
	expect(q.to).toBe(today())
	expect((new Date(`${q.to}T12:00:00`) - new Date(`${q.from}T12:00:00`)) / 86400000).toBe(29)
	expect(server.calls[0].auth).toBe('Bearer adm')
	expect(screen.getByText(/\(30 days\)/)).toBeInTheDocument()
})

test('sales: cards show the change with an arrow AND a word, null as new or –', async () => {
	render(<SalesDashboard />)
	await screen.findByText('857.00 ₾')
	expect(screen.getByText('▲ 78.9% up')).toBeInTheDocument()
	expect(screen.getByText('▼ 25% down')).toBeInTheDocument()
	expect(screen.getByText('no change')).toBeInTheDocument()
	expect(screen.getByText('new')).toBeInTheDocument() // 2 new customers, nothing before
})

test('sales: one bar per day, the best day is full height, labels for a few days only', async () => {
	render(<SalesDashboard />)
	await screen.findByText('857.00 ₾')
	const bars = screen.getAllByLabelText(/₾$/)
	expect(bars).toHaveLength(30)
	expect(bars[29].style.height).toBe('100%')
	expect(bars[0].style.height).toBe('50%')
	expect(bars[5].style.height).toBe('0%')
	expect(bars[29]).toHaveAttribute('title', `${today()}: 378.00 ₾, 1 orders`)
})

test('sales: presets and dates change the period', async () => {
	const user = userEvent.setup()
	render(<SalesDashboard />)
	await screen.findByText('857.00 ₾')
	await user.click(screen.getByRole('button', { name: 'Last 7 days' }))
	await waitFor(() => expect(server.calls.at(-1).query).toEqual({ from: new Date(Date.now() - 6 * 86400000).toLocaleDateString('sv-SE'), to: today() }))
	expect(await screen.findAllByLabelText(/₾$/)).toHaveLength(7)
	await user.click(screen.getByRole('button', { name: 'This month' }))
	await waitFor(() => expect(server.calls.at(-1).query.from).toBe(`${today().slice(0, 8)}01`))
})

test('sales: a refused period shows the server message', async () => {
	const user = userEvent.setup()
	render(<SalesDashboard />)
	await screen.findByText('857.00 ₾')
	const from = screen.getByLabelText('From')
	await user.clear(from)
	await user.type(from, '2099-01-01')
	expect(await screen.findByText('from must be on or before to')).toBeInTheDocument()
})

test('sales: best sellers with their share, and what still needs sending', async () => {
	render(<SalesDashboard />)
	await screen.findByText('857.00 ₾')
	const row = screen.getByText('2207 motor').closest('tr')
	expect(within(row).getByText('567.00 ₾')).toBeInTheDocument()
	expect(within(row).getByText('66%')).toBeInTheDocument()
	expect(screen.getByText('To send: 4')).toBeInTheDocument()
})

// ---------------- Customers ----------------
test('customers: the list with totals, last order and type', async () => {
	render(<CustomersAdmin />)
	expect(await screen.findByText('3 customers')).toBeInTheDocument()
	expect(server.calls[0].query).toEqual({ sort: 'spent', page: '1', limit: '10' })
	const nika = screen.getByRole('button', { name: 'Nika' }).closest('tr')
	expect(within(nika).getByText('712.00 ₾')).toBeInTheDocument()
	expect(within(nika).getByText('Returning')).toBeInTheDocument()
	expect(within(screen.getByRole('button', { name: 'Mari' }).closest('tr')).getByText('New')).toBeInTheDocument()
	const ana = screen.getByRole('button', { name: 'Ana' }).closest('tr')
	expect(within(ana).getByText('No orders yet')).toBeInTheDocument()
	expect(within(ana).getByText('Blocked')).toBeInTheDocument()
})

test('customers: search on Enter and sort go to the server', async () => {
	const user = userEvent.setup()
	render(<CustomersAdmin />)
	await screen.findByText('3 customers')
	await user.type(screen.getByLabelText('Search'), 'mar{Enter}')
	await waitFor(() => expect(server.calls.at(-1).query.search).toBe('mar'))
	expect(await screen.findByText('1 customers')).toBeInTheDocument()
	await user.selectOptions(screen.getByLabelText('Sort'), 'recent')
	await waitFor(() => expect(server.calls.at(-1).query).toMatchObject({ sort: 'recent', search: 'mar', page: '1' }))
})

test('customer details: stats, orders, and the note is saved', async () => {
	const user = userEvent.setup()
	render(<CustomersAdmin />)
	await screen.findByText('3 customers')
	await user.click(screen.getByRole('button', { name: 'Mari' }))
	const box = (await screen.findByRole('heading', { name: /^Mari/ })).closest('aside')
	expect(within(box).getByText(/Refunded: 1/)).toBeInTheDocument()
	expect(within(box).getByText('#0A1B2C')).toBeInTheDocument()
	await user.type(within(box).getByLabelText(/Note/), 'Prefers pickup')
	await user.click(within(box).getByRole('button', { name: 'Save note' }))
	expect(await within(box).findByText('Note saved')).toBeInTheDocument()
	expect(server.calls.find((c) => c.method === 'PATCH')).toMatchObject({ path: '/api/admin/customers/c2', body: { adminNote: 'Prefers pickup' } })
})

test('customer details: block needs a second click, then the list reloads; unblock is one click', async () => {
	const user = userEvent.setup()
	render(<CustomersAdmin />)
	await screen.findByText('3 customers')
	await user.click(screen.getByRole('button', { name: 'Nika' }))
	const box = (await screen.findByRole('heading', { name: /^Nika/ })).closest('aside')
	await user.click(within(box).getByRole('button', { name: 'Block...' }))
	expect(server.calls.some((c) => c.method === 'PATCH')).toBe(false)
	const listCalls = server.calls.filter((c) => c.path === '/api/admin/customers').length
	await user.click(within(box).getByRole('button', { name: 'Yes, block' }))
	expect(await within(box).findByText('· Blocked')).toBeInTheDocument()
	expect(server.calls.find((c) => c.method === 'PATCH').body).toEqual({ isBlocked: true })
	await waitFor(() => expect(server.calls.filter((c) => c.path === '/api/admin/customers').length).toBe(listCalls + 1))
	await user.click(within(box).getByRole('button', { name: 'Unblock' }))
	expect(await within(box).findByText('Unblocked')).toBeInTheDocument()
	expect(server.calls.filter((c) => c.method === 'PATCH').at(-1).body).toEqual({ isBlocked: false })
})

test('customer details: a refused change shows the server message', async () => {
	const user = userEvent.setup()
	server.patchFails = true
	render(<CustomersAdmin />)
	await screen.findByText('3 customers')
	await user.click(screen.getByRole('button', { name: 'Ana' }))
	const box = (await screen.findByRole('heading', { name: /^Ana/ })).closest('aside')
	expect(within(box).getByLabelText(/Note/)).toHaveValue('Spam account')
	await user.click(within(box).getByRole('button', { name: 'Save note' }))
	expect(await within(box).findByText('adminNote must be text')).toBeInTheDocument()
})

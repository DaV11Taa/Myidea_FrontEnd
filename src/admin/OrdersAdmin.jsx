import { useEffect, useState } from 'react'
import { authFetch } from './auth'
import { downloadFile } from './download'
import OrderDetails from './OrderDetails'

const API_URL = import.meta.env.VITE_API_URL
const PAGE_SIZE = 10

const EMPTY_FILTERS = { search: '', status: '', from: '', to: '', sort: 'newest' }

// { status: 'paid', search: '' } → "status=paid" (empty filters are left out)
function filterParams(filters) {
	const params = new URLSearchParams()
	for (const [key, value] of Object.entries(filters)) {
		if (value) params.set(key, value)
	}
	return params
}

function money(amount) {
	return `${Number(amount).toFixed(2)} ₾`
}

function orderNumber(order) {
	return `#${String(order._id).slice(-6).toUpperCase()}`
}

export default function OrdersAdmin() {
	const [filters, setFilters] = useState(EMPTY_FILTERS)
	const [searchText, setSearchText] = useState('') // what is typed, applied on Enter
	const [page, setPage] = useState(1)
	const [data, setData] = useState(null) // { items, total, page, pages }
	const [error, setError] = useState('')
	const [selectedId, setSelectedId] = useState(null)
	const [reloadKey, setReloadKey] = useState(0)
	const [exporting, setExporting] = useState('')

	// Load the list whenever a filter, the page or reloadKey changes
	useEffect(() => {
		const params = filterParams(filters)
		params.set('page', page)
		params.set('limit', PAGE_SIZE)
		authFetch(`${API_URL}/api/admin/orders?${params}`)
			.then(async (res) => {
				const body = await res.json()
				if (!res.ok) throw new Error(body.message || 'Could not load the orders')
				setData(body)
				setError('')
			})
			.catch((err) => setError(err.message))
	}, [filters, page, reloadKey])

	// A new filter starts again at page 1
	function changeFilter(key, value) {
		setFilters((old) => ({ ...old, [key]: value }))
		setPage(1)
	}

	function clearFilters() {
		setFilters(EMPTY_FILTERS)
		setSearchText('')
		setPage(1)
	}

	// The export uses the same filters as the table, so the file holds what you see (all pages)
	async function exportAs(format) {
		setExporting(format)
		try {
			const params = filterParams(filters)
			params.set('format', format)
			await downloadFile(`${API_URL}/api/admin/orders/export?${params}`)
		} catch (err) {
			setError(err.message)
		} finally {
			setExporting('')
		}
	}

	return (
		<section>
			<h2>Orders</h2>

			<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
				<form
					onSubmit={(e) => {
						e.preventDefault()
						changeFilter('search', searchText.trim())
					}}
				>
					<label>
						Search
						<br />
						<input
							value={searchText}
							onChange={(e) => setSearchText(e.target.value)}
							placeholder="Email or #0A1B2C"
						/>
					</label>
				</form>
				<label>
					Status
					<br />
					<select value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}>
						<option value="">All</option>
						<option value="pending">Pending (not paid)</option>
						<option value="paid">Paid (to send)</option>
						<option value="shipped">Shipped</option>
						<option value="delivered">Delivered</option>
						<option value="cancelled">Cancelled</option>
					</select>
				</label>
				<label>
					From
					<br />
					<input type="date" value={filters.from} onChange={(e) => changeFilter('from', e.target.value)} />
				</label>
				<label>
					To
					<br />
					<input type="date" value={filters.to} onChange={(e) => changeFilter('to', e.target.value)} />
				</label>
				<label>
					Sort
					<br />
					<select value={filters.sort} onChange={(e) => changeFilter('sort', e.target.value)}>
						<option value="newest">Newest first</option>
						<option value="oldest">Oldest first</option>
						<option value="total-desc">Biggest total</option>
						<option value="total-asc">Smallest total</option>
					</select>
				</label>
				<button type="button" onClick={clearFilters}>
					Clear
				</button>
				<button type="button" onClick={() => exportAs('csv')} disabled={!!exporting}>
					{exporting === 'csv' ? 'Exporting...' : 'Export CSV'}
				</button>
				<button type="button" onClick={() => exportAs('xlsx')} disabled={!!exporting}>
					{exporting === 'xlsx' ? 'Exporting...' : 'Export Excel'}
				</button>
			</div>

			{error && <p style={{ color: 'crimson' }}>{error}</p>}
			{!data && !error && <p>Loading orders...</p>}

			{data && (
				<>
					<p>{data.total} orders</p>
					<table>
						<thead>
							<tr>
								<th>Order</th>
								<th>Date</th>
								<th>Customer</th>
								<th>Pieces</th>
								<th>Total</th>
								<th>Status</th>
								<th>Payment</th>
							</tr>
						</thead>
						<tbody>
							{data.items.map((order) => (
								<tr
									key={order._id}
									onClick={() => setSelectedId(order._id)}
									style={{ cursor: 'pointer', background: order._id === selectedId ? '#eef' : undefined }}
								>
									<td>
										<button type="button" onClick={() => setSelectedId(order._id)}>
											{orderNumber(order)}
										</button>
									</td>
									<td>{new Date(order.createdAt).toLocaleString()}</td>
									<td>{order.user?.name || order.email}</td>
									<td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
									<td>{money(order.total)}</td>
									<td>
										{order.status}
										{order.stockProblem && ' ⚠'}
									</td>
									<td>{order.paymentStatus}</td>
								</tr>
							))}
						</tbody>
					</table>
					{data.items.length === 0 && <p>No orders match these filters.</p>}

					<p>
						<button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>
							‹ Previous
						</button>{' '}
						Page {data.page} of {data.pages}{' '}
						<button type="button" onClick={() => setPage(page + 1)} disabled={page >= data.pages}>
							Next ›
						</button>
					</p>
				</>
			)}

			{selectedId && (
				<OrderDetails
					key={selectedId} // another order = a fresh details box
					id={selectedId}
					onChanged={() => setReloadKey((k) => k + 1)}
					onClose={() => setSelectedId(null)}
				/>
			)}
		</section>
	)
}

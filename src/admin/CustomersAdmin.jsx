import { useEffect, useState } from 'react'
import { authFetch } from './auth'

const API_URL = import.meta.env.VITE_API_URL

function money(amount) {
	return `${Number(amount).toFixed(2)} ₾`
}

function when(date) {
	return date ? new Date(date).toLocaleDateString() : '–'
}

// 0 orders → never bought, 1 → new, 2 or more → comes back
function segment(ordersCount) {
	if (ordersCount === 0) return 'No orders yet'
	if (ordersCount === 1) return 'New'
	return 'Returning'
}

// Sends a request to our server and gives back the JSON, or throws with the server's message
async function send(path, options) {
	const res = await authFetch(`${API_URL}${path}`, options)
	const body = await res.json()
	if (!res.ok) throw new Error(body.message || 'Something went wrong')
	return body
}

export default function CustomersAdmin() {
	const [search, setSearch] = useState('')
	const [searchText, setSearchText] = useState('')
	const [sort, setSort] = useState('spent')
	const [page, setPage] = useState(1)
	const [data, setData] = useState(null)
	const [error, setError] = useState('')
	const [selectedId, setSelectedId] = useState(null)
	const [reloadKey, setReloadKey] = useState(0)

	useEffect(() => {
		const params = new URLSearchParams({ sort, page, limit: 10 })
		if (search) params.set('search', search)
		send(`/api/admin/customers?${params}`)
			.then((body) => {
				setData(body)
				setError('')
			})
			.catch((err) => setError(err.message))
	}, [search, sort, page, reloadKey])

	return (
		<section>
			<h2>Customers</h2>
			<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
				<form
					onSubmit={(e) => {
						e.preventDefault()
						setSearch(searchText.trim())
						setPage(1)
					}}
				>
					<label>
						Search
						<br />
						<input value={searchText} onChange={(e) => setSearchText(e.target.value)} placeholder="Name or email" />
					</label>
				</form>
				<label>
					Sort
					<br />
					<select
						value={sort}
						onChange={(e) => {
							setSort(e.target.value)
							setPage(1)
						}}
					>
						<option value="spent">Spent the most</option>
						<option value="orders">Most orders</option>
						<option value="recent">Bought most recently</option>
						<option value="newest">Newest accounts</option>
					</select>
				</label>
			</div>

			{error && <p style={{ color: 'crimson' }}>{error}</p>}
			{!data && !error && <p>Loading customers...</p>}

			{data && (
				<>
					<p>{data.total} customers</p>
					<table>
						<thead>
							<tr>
								<th>Name</th>
								<th>Email</th>
								<th>Orders</th>
								<th>Spent</th>
								<th>Last order</th>
								<th>Type</th>
							</tr>
						</thead>
						<tbody>
							{data.items.map((c) => (
								<tr key={c._id} onClick={() => setSelectedId(c._id)} style={{ cursor: 'pointer' }}>
									<td>
										<button type="button" onClick={() => setSelectedId(c._id)}>
											{c.name}
										</button>
										{c.isBlocked && <b style={{ color: 'crimson' }}> Blocked</b>}
									</td>
									<td>{c.email}</td>
									<td>{c.ordersCount}</td>
									<td>{money(c.totalSpent)}</td>
									<td>{when(c.lastOrderAt)}</td>
									<td>{segment(c.ordersCount)}</td>
								</tr>
							))}
						</tbody>
					</table>
					{data.items.length === 0 && <p>No customers match.</p>}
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
				<CustomerDetails
					key={selectedId}
					id={selectedId}
					onChanged={() => setReloadKey((k) => k + 1)}
					onClose={() => setSelectedId(null)}
				/>
			)}
		</section>
	)
}

function CustomerDetails({ id, onChanged, onClose }) {
	const [data, setData] = useState(null)
	const [note, setNote] = useState('')
	const [error, setError] = useState('')
	const [saved, setSaved] = useState('')
	const [askBlock, setAskBlock] = useState(false)

	useEffect(() => {
		send(`/api/admin/customers/${id}`)
			.then((body) => {
				setData(body)
				setNote(body.customer.adminNote || '')
			})
			.catch((err) => setError(err.message))
	}, [id])

	// PATCH, then show the saved customer and tell the list to load again
	async function save(changes, message) {
		setError('')
		setSaved('')
		try {
			const customer = await send(`/api/admin/customers/${id}`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(changes),
			})
			setData((old) => ({ ...old, customer }))
			setSaved(message)
			onChanged()
		} catch (err) {
			setError(err.message)
		} finally {
			setAskBlock(false)
		}
	}

	if (!data) return <aside>{error ? <p style={{ color: 'crimson' }}>{error}</p> : <p>Loading the customer...</p>}</aside>

	const { customer, stats, orders } = data

	return (
		<aside style={{ border: '1px solid #ccc', borderRadius: 8, padding: 16, marginTop: 16 }}>
			<h3>
				{customer.name} {customer.isBlocked && <span style={{ color: 'crimson' }}>· Blocked</span>}
			</h3>
			<button type="button" onClick={onClose}>
				Close
			</button>
			<p>
				{customer.email} · customer since {when(customer.createdAt)}
			</p>

			<p>
				Orders: <b>{stats.ordersCount}</b> · Spent: <b>{money(stats.totalSpent)}</b> · Average order:{' '}
				{money(stats.averageOrder)} · First order: {when(stats.firstOrderAt)} · Last order: {when(stats.lastOrderAt)}
				{stats.refunded > 0 && <> · Refunded: {stats.refunded}</>}
			</p>

			<label>
				Note (only admins see it)
				<br />
				<textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} cols={50} maxLength={1000} />
			</label>
			<br />
			<button type="button" onClick={() => save({ adminNote: note }, 'Note saved')}>
				Save note
			</button>{' '}
			{customer.isBlocked ? (
				<button type="button" onClick={() => save({ isBlocked: false }, 'Unblocked')}>
					Unblock
				</button>
			) : (
				!askBlock && (
					<button type="button" onClick={() => setAskBlock(true)}>
						Block...
					</button>
				)
			)}
			{askBlock && (
				<span>
					{' '}
					Block {customer.name}? They will not be able to log in or pay.{' '}
					<button type="button" onClick={() => save({ isBlocked: true }, 'Blocked')}>
						Yes, block
					</button>{' '}
					<button type="button" onClick={() => setAskBlock(false)}>
						No
					</button>
				</span>
			)}
			{saved && <p style={{ color: 'green' }}>{saved}</p>}
			{error && <p style={{ color: 'crimson' }}>{error}</p>}

			<h4>Orders</h4>
			{orders.length === 0 ? (
				<p>No orders yet.</p>
			) : (
				<table>
					<thead>
						<tr>
							<th>Order</th>
							<th>Date</th>
							<th>Total</th>
							<th>Status</th>
						</tr>
					</thead>
					<tbody>
						{orders.map((o) => (
							<tr key={o._id}>
								<td>#{String(o._id).slice(-6).toUpperCase()}</td>
								<td>{when(o.createdAt)}</td>
								<td>{money(o.total)}</td>
								<td>{o.status}</td>
							</tr>
						))}
					</tbody>
				</table>
			)}
		</aside>
	)
}

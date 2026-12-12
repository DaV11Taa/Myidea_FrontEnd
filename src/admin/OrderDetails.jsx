import { useEffect, useState } from 'react'
import { authFetch } from './auth'

const API_URL = import.meta.env.VITE_API_URL

// The one next step for each status (the server checks it too)
const NEXT = { paid: 'shipped', shipped: 'delivered' }

function money(amount) {
	return `${Number(amount).toFixed(2)} ₾`
}

function when(date) {
	return date ? new Date(date).toLocaleString() : ''
}

// Sends a request to our server and gives back the JSON, or throws with the server's message
async function send(path, options) {
	const res = await authFetch(`${API_URL}${path}`, options)
	const body = await res.json()
	if (!res.ok) throw new Error(body.message || 'Something went wrong')
	return body
}

export default function OrderDetails({ id, onChanged, onClose }) {
	const [order, setOrder] = useState(null)
	const [error, setError] = useState('')
	const [busy, setBusy] = useState(false)
	const [askRefund, setAskRefund] = useState(false)
	const [reloadKey, setReloadKey] = useState(0)

	useEffect(() => {
		send(`/api/admin/orders/${id}`)
			.then((body) => {
				setOrder(body)
				setError('')
			})
			.catch((err) => setError(err.message))
	}, [id, reloadKey])

	// After a change: load this order again, and tell the list to load again too
	async function act(path, options) {
		setBusy(true)
		setError('')
		try {
			await send(path, options)
			setReloadKey((k) => k + 1)
			onChanged()
		} catch (err) {
			setError(err.message)
		} finally {
			setBusy(false)
			setAskRefund(false)
		}
	}

	if (!order) return <aside>{error ? <p style={{ color: 'crimson' }}>{error}</p> : <p>Loading the order...</p>}</aside>

	// Orders from before Lesson 12 have no history: build a short one from the dates we have
	const history = order.history?.length
		? order.history
		: [{ status: 'pending', at: order.createdAt, note: '' }, ...(order.paidAt ? [{ status: 'paid', at: order.paidAt, note: '' }] : [])]
	const canRefund = order.status === 'paid' && order.paymentStatus === 'paid'

	return (
		<aside style={{ border: '1px solid #ccc', borderRadius: 8, padding: 16, marginTop: 16 }}>
			<h3>
				Order #{order.number} · {order.status}
			</h3>
			<button type="button" onClick={onClose}>
				Close
			</button>

			<p>
				<b>{order.user?.name || 'Customer'}</b> · {order.email}
				<br />
				Ordered {when(order.createdAt)}
				{order.paidAt && <> · paid {when(order.paidAt)}</>}
			</p>

			{order.payment && (
				<p>
					{order.payment.card && (
						<>
							Paid with {order.payment.card.brand} •••• {order.payment.card.last4}
						</>
					)}
					{order.payment.receiptUrl && (
						<>
							{' · '}
							<a href={order.payment.receiptUrl} target="_blank" rel="noreferrer">
								Stripe receipt
							</a>
						</>
					)}
				</p>
			)}

			{order.stockProblem && <p style={{ color: 'crimson' }}>⚠ {order.stockProblem}</p>}

			<table>
				<thead>
					<tr>
						<th>Product</th>
						<th>Price</th>
						<th>Pieces</th>
						<th>Line total</th>
					</tr>
				</thead>
				<tbody>
					{order.items.map((item) => (
						<tr key={item._id || item.product}>
							<td>{item.title}</td>
							<td>{money(item.price)}</td>
							<td>{item.quantity}</td>
							<td>{money(item.price * item.quantity)}</td>
						</tr>
					))}
				</tbody>
			</table>
			<p>
				Total: <b>{money(order.total)}</b>
			</p>

			<h4>What happened</h4>
			<ol>
				{history.map((step, i) => (
					<li key={i}>
						{when(step.at)} · <b>{step.status}</b>
						{step.note && ` · ${step.note}`}
					</li>
				))}
			</ol>

			{error && <p style={{ color: 'crimson' }}>{error}</p>}

			<p>
				{NEXT[order.status] && (
					<button
						type="button"
						disabled={busy}
						onClick={() =>
							act(`/api/admin/orders/${order._id}/status`, {
								method: 'PATCH',
								headers: { 'Content-Type': 'application/json' },
								body: JSON.stringify({ status: NEXT[order.status] }),
							})
						}
					>
						Mark {NEXT[order.status]}
					</button>
				)}{' '}
				{canRefund && !askRefund && (
					<button type="button" disabled={busy} onClick={() => setAskRefund(true)}>
						Refund...
					</button>
				)}
			</p>

			{/* Two steps, so a refund never happens by one careless click */}
			{askRefund && (
				<p>
					Give {money(order.total)} back to the customer and cancel the order?{' '}
					<button
						type="button"
						disabled={busy}
						onClick={() => act(`/api/admin/orders/${order._id}/refund`, { method: 'POST' })}
					>
						Yes, refund
					</button>{' '}
					<button type="button" onClick={() => setAskRefund(false)}>
						No
					</button>
				</p>
			)}
		</aside>
	)
}

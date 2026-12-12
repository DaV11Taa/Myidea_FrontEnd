import { useEffect, useState } from 'react'
import { getMyOrders, money, orderNumber } from './cart'

// What each status means for the customer, in words (the pill colour only repeats it)
function statusText(order) {
	if (order.status === 'cancelled' && order.paymentStatus === 'refunded') return 'Cancelled, money returned'
	return (
		{
			pending: 'Waiting for payment',
			paid: 'Paid, we are packing it',
			shipped: 'On the way',
			delivered: 'Delivered',
			cancelled: 'Cancelled',
		}[order.status] || order.status
	)
}

function pillClass(order) {
	if (['paid', 'shipped', 'delivered'].includes(order.status)) return 'pill pill-ok'
	if (order.status === 'cancelled') return 'pill pill-bad'
	return 'pill'
}

// The logged-in customer's orders, newest first (shown on the account page)
export default function MyOrders() {
	const [orders, setOrders] = useState(null)
	const [error, setError] = useState('')

	useEffect(() => {
		getMyOrders()
			.then(setOrders)
			.catch((err) => setError(err.message))
	}, [])

	return (
		<section className="my-orders">
			<h2>My orders</h2>
			{error && <p className="error">{error}</p>}
			{!orders && !error && <p className="muted">Loading your orders...</p>}
			{orders && orders.length === 0 && <p className="muted">No orders yet.</p>}
			{orders?.map((order) => (
				<article key={order._id} className="order-card">
					<div className="order-card-head">
						<span className="order-number">{orderNumber(order._id)}</span>
						<span className="muted">{new Date(order.createdAt).toLocaleDateString()}</span>
						<span className={pillClass(order)}>{statusText(order)}</span>
					</div>
					<ul className="order-items">
						{order.items.map((item) => (
							<li key={item.product}>
								{item.quantity} × {item.title} · {money(item.price)}
							</li>
						))}
					</ul>
					<p className="order-total">Total: {money(order.total)}</p>
				</article>
			))}
		</section>
	)
}

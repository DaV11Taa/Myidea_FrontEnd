import { useEffect, useState } from 'react'
import { getCheckoutResult, refreshCart, money, orderNumber } from './cart'
import { clearCheckoutQuery } from './route'

// OK / Back: take "?checkout=..." out of the address and load the cart again
function close() {
	clearCheckoutQuery()
	refreshCart().catch(() => {})
}

function Cancelled() {
	return (
		<div className="result-card">
			<h2>Payment cancelled. Your cart is still here.</h2>
			<p>Nothing was charged. You can change the cart and pay again.</p>
			<button className="button" onClick={close}>
				Back to the cart
			</button>
		</div>
	)
}

// Ask our server if Stripe says the session is paid
function Success({ sessionId }) {
	const [result, setResult] = useState(null)
	const [error, setError] = useState('')

	useEffect(() => {
		if (!sessionId) return
		getCheckoutResult(sessionId)
			.then((data) => {
				setResult(data)
				// The server empties the cart when it is paid: show that in the header at once
				if (data.paid) refreshCart().catch(() => {})
			})
			.catch((err) => setError(err.message))
	}, [sessionId])

	const problem = sessionId ? error : 'The payment page did not send a session id.'
	if (problem) {
		return (
			<div className="result-card">
				<h2>We could not check your payment.</h2>
				<p className="error">{problem}</p>
				<button className="button" onClick={close}>
					Back to the cart
				</button>
			</div>
		)
	}
	if (!result) return <p className="result-waiting">Checking your payment...</p>

	if (!result.paid) {
		return (
			<div className="result-card">
				<h2>The payment is not finished yet.</h2>
				<button className="button" onClick={close}>
					Back to the cart
				</button>
			</div>
		)
	}

	return (
		<div className="result-card result-paid">
			<h2>Thank you! Your payment of {money(result.total)} went through.</h2>
			{result.orderId && (
				<p>
					Your order number is <b>{orderNumber(result.orderId)}</b>. You can follow it under Account.
				</p>
			)}
			<p>A receipt is on its way to {result.email}. Your cart is empty again.</p>
			<button className="button button-primary" onClick={close}>
				OK
			</button>
		</div>
	)
}

// Shown on top of the cart when Stripe sends the customer back to "/?checkout=..."
export default function CheckoutResult({ checkout, sessionId }) {
	if (checkout === 'cancelled') return <Cancelled />
	return <Success sessionId={sessionId} />
}

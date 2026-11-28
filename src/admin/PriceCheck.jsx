import { useEffect, useState } from 'react'
import { authFetch } from './auth'

const API_URL = import.meta.env.VITE_API_URL

// For every product: does our price match its Stripe Price? Only "OK" products are shown in the shop.
export default function PriceCheck() {
	const [rows, setRows] = useState(null)
	const [error, setError] = useState('')
	const [checkKey, setCheckKey] = useState(0) // +1 = ask the server again

	useEffect(() => {
		authFetch(`${API_URL}/api/shop/price-check`)
			.then(async (res) => {
				const data = await res.json()
				if (!res.ok) throw new Error(data.message || 'Could not check the prices')
				setRows(data)
				setError('')
			})
			.catch((err) => setError(err.message))
	}, [checkKey])

	const problems = rows ? rows.filter((r) => r.problem).length : 0

	return (
		<section>
			<h2>Price check</h2>
			<p>
				Only products marked OK are shown in the shop. Fix a problem in the Stripe dashboard or in the product, or
				run <code>npm run stripe:prices</code> in the backend.
			</p>
			<button onClick={() => setCheckKey((k) => k + 1)}>Check again</button>
			{error && <p style={{ color: 'var(--bad)' }}>{error}</p>}
			{!rows && !error && <p>Asking Stripe...</p>}

			{rows && (
				<>
					<p>
						{rows.length} products · {problems === 0 ? 'all OK' : `${problems} with a problem`}
					</p>
					<table style={{ marginTop: 8 }}>
						<thead>
							<tr>
								<th>title</th>
								<th>price</th>
								<th>Stripe price id</th>
								<th>check</th>
							</tr>
						</thead>
						<tbody>
							{rows.map((r) => (
								<tr key={r.id}>
									<td>{r.title}</td>
									<td>{r.price}</td>
									<td>
										<code>{r.stripePriceId || '-'}</code>
									</td>
									<td style={{ color: r.problem ? 'var(--bad)' : 'var(--ok)', fontWeight: 600 }}>
										{r.problem || 'OK'}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</>
			)}
		</section>
	)
}

import { useEffect, useState } from 'react'
import { authFetch } from './auth'

const API_URL = import.meta.env.VITE_API_URL

function money(amount) {
	return `${Number(amount).toFixed(2)} ₾`
}

// Today on this computer as "2026-12-04" (the admin sits in Georgia, like the shop)
function today() {
	return new Date().toLocaleDateString('sv-SE')
}

// "2026-12-04", -6 → "2026-11-28"
function addDays(day, n) {
	const d = new Date(`${day}T12:00:00`)
	d.setDate(d.getDate() + n)
	return d.toLocaleDateString('sv-SE')
}

// The quick choices above the dashboard
function presetPeriod(preset) {
	const to = today()
	if (preset === '7') return { from: addDays(to, -6), to }
	if (preset === 'month') return { from: `${to.slice(0, 8)}01`, to }
	return { from: addDays(to, -29), to }
}

// 12.5 → "▲ 12.5%", -3 → "▼ 3%", null → "new" or "–". The arrow AND the word say it, not only the colour.
function Change({ value, now }) {
	if (value === null) return <span style={{ color: '#555' }}>{now ? 'new' : '–'}</span>
	if (value === 0) return <span style={{ color: '#555' }}>no change</span>
	const up = value > 0
	return (
		<span style={{ color: up ? '#1b7f3b' : '#b3261e' }}>
			{up ? '▲' : '▼'} {Math.abs(value)}% {up ? 'up' : 'down'}
		</span>
	)
}

export default function SalesDashboard() {
	const [period, setPeriod] = useState(() => presetPeriod('30'))
	const [data, setData] = useState(null)
	const [error, setError] = useState('')

	useEffect(() => {
		const params = new URLSearchParams(period)
		authFetch(`${API_URL}/api/admin/analytics?${params}`)
			.then(async (res) => {
				const body = await res.json()
				if (!res.ok) throw new Error(body.message || 'Could not load the numbers')
				setData(body)
				setError('')
			})
			.catch((err) => setError(err.message))
	}, [period])

	const cards = data && [
		{ label: 'Revenue', value: money(data.summary.revenue), change: data.changes.revenue, now: data.summary.revenue },
		{ label: 'Orders', value: data.summary.orders, change: data.changes.orders, now: data.summary.orders },
		{ label: 'Average order', value: money(data.summary.averageOrder), change: data.changes.averageOrder, now: data.summary.averageOrder },
		{ label: 'New customers', value: data.summary.newCustomers, change: data.changes.newCustomers, now: data.summary.newCustomers },
	]
	const maxDay = data ? Math.max(1, ...data.salesByDay.map((d) => d.revenue)) : 1
	// With many days, write a date under every few bars only, so the labels do not overlap
	const labelEvery = data ? Math.ceil(data.salesByDay.length / 10) : 1

	return (
		<section>
			<h2>Sales</h2>

			<div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'end' }}>
				<button type="button" onClick={() => setPeriod(presetPeriod('7'))}>
					Last 7 days
				</button>
				<button type="button" onClick={() => setPeriod(presetPeriod('30'))}>
					Last 30 days
				</button>
				<button type="button" onClick={() => setPeriod(presetPeriod('month'))}>
					This month
				</button>
				<label>
					From
					<br />
					<input type="date" value={period.from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} />
				</label>
				<label>
					To
					<br />
					<input type="date" value={period.to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} />
				</label>
			</div>

			{error && <p style={{ color: 'crimson' }}>{error}</p>}
			{!data && !error && <p>Loading the numbers...</p>}

			{data && (
				<>
					<p>
						{data.period.from} to {data.period.to} ({data.period.days} days), compared with {data.previous.from} to{' '}
						{data.previous.to}
					</p>

					<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
						{cards.map((card) => (
							<div key={card.label} style={{ border: '1px solid #ccc', borderRadius: 8, padding: 12 }}>
								<div>{card.label}</div>
								<div style={{ fontSize: 28, fontWeight: 700 }}>{card.value}</div>
								<Change value={card.change} now={card.now} />
							</div>
						))}
					</div>

					<h3>Revenue per day</h3>
					{/* A bar chart from plain divs: each bar's height is its share of the best day */}
					<div style={{ display: 'flex', alignItems: 'flex-end', gap: 2, height: 160, borderBottom: '1px solid #999' }}>
						{data.salesByDay.map((d) => (
							<div
								key={d.day}
								title={`${d.day}: ${money(d.revenue)}, ${d.orders} orders`}
								aria-label={`${d.day}: ${money(d.revenue)}`}
								style={{ flex: 1, height: `${(d.revenue / maxDay) * 100}%`, minHeight: d.revenue ? 2 : 0, background: '#2f6fde' }}
							/>
						))}
					</div>
					<div style={{ display: 'flex', gap: 2, fontSize: 12 }}>
						{data.salesByDay.map((d, i) => (
							<div key={d.day} style={{ flex: 1, textAlign: 'center', overflow: 'hidden' }}>
								{i % labelEvery === 0 ? `${d.day.slice(8)}.${d.day.slice(5, 7)}` : ''}
							</div>
						))}
					</div>

					<h3>Best sellers</h3>
					{data.topProducts.length === 0 ? (
						<p>No sales in this period.</p>
					) : (
						<table>
							<thead>
								<tr>
									<th>#</th>
									<th>Product</th>
									<th>Pieces</th>
									<th>Revenue</th>
									<th>Share</th>
								</tr>
							</thead>
							<tbody>
								{data.topProducts.map((p, i) => (
									<tr key={p.productId}>
										<td>{i + 1}</td>
										<td>{p.title}</td>
										<td>{p.pieces}</td>
										<td>{money(p.revenue)}</td>
										<td>{data.summary.revenue ? Math.round((p.revenue / data.summary.revenue) * 100) : 0}%</td>
									</tr>
								))}
							</tbody>
						</table>
					)}

					<h3>Orders by status</h3>
					<p>
						Waiting for payment: {data.statuses.pending} · <b>To send: {data.statuses.paid}</b> · On the way:{' '}
						{data.statuses.shipped} · Delivered: {data.statuses.delivered} · Cancelled: {data.statuses.cancelled}
					</p>
				</>
			)}
		</section>
	)
}

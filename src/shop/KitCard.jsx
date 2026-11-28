import { money } from './cart'

// The 6 parts of a 5-inch drone: what to call the row, and which category to pick from
const KIT = [
	{ label: 'Frame', category: 'Frames' },
	{ label: 'Motors', category: 'Motors' },
	{ label: 'ESC', category: 'ESCs' },
	{ label: 'Flight controller', category: 'Flight controllers' },
	{ label: 'Camera', category: 'Cameras' },
	{ label: 'Props', category: 'Props' },
]

// The cheapest product in this category that is in stock, or undefined
function cheapestInStock(products, categoryName) {
	const choices = products.filter((p) => p.category?.name === categoryName && p.stock > 0)
	choices.sort((a, b) => a.price - b.price)
	return choices[0]
}

// "Build a 5-inch freestyle drone": one part from each category, built from the loaded products
export default function KitCard({ products }) {
	const rows = KIT.map((kind) => ({ ...kind, product: cheapestInStock(products, kind.category) }))
	const total = rows.reduce((sum, row) => sum + (row.product ? row.product.price : 0), 0)

	return (
		<aside className="kit-card" id="kit">
			<h2>Build a 5-inch freestyle drone</h2>
			<p className="kit-sub">The 6 parts you need, checked to fit together</p>
			<ul className="kit-list">
				{rows.map((row) => (
					<li key={row.label}>
						<span className="kit-check">✓</span>
						<strong>{row.label}</strong>
						{row.product ? (
							<a href={`#/part/${row.product._id}`}>
								{row.product.title}, {money(row.product.price)}
							</a>
						) : (
							<span className="kit-missing">Not in stock</span>
						)}
					</li>
				))}
			</ul>
			<div className="kit-total">
				<strong>Full kit</strong>
				<span>{money(total)}</span>
			</div>
		</aside>
	)
}

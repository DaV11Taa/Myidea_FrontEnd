import { useState } from 'react'

// A list where you can pick one row (or none). Clicking the picked row again clears it
function PickOne({ rows, selected, onPick }) {
	return (
		<ul className="pick-list">
			{rows.map((row) => (
				<li key={row.value}>
					<label>
						<input
							type="checkbox"
							checked={row.value === selected}
							onChange={() => onPick(row.value === selected ? '' : row.value)}
						/>
						<span>{row.label}</span>
						<span className="pick-count">{row.count}</span>
					</label>
				</li>
			))}
		</ul>
	)
}

// A Min or Max box. The list only changes on Enter or when you leave the box,
// so it does not reload after every key you press
function PriceInput({ placeholder, value, onApply }) {
	const [text, setText] = useState(value)
	return (
		<input
			type="number"
			min="0"
			placeholder={placeholder}
			aria-label={`${placeholder} price`}
			value={text}
			onChange={(e) => setText(e.target.value)}
			onBlur={() => onApply(text)}
			onKeyDown={(e) => e.key === 'Enter' && onApply(text)}
		/>
	)
}

// The sidebar: category, stock, price and brand. Each change calls onChange(name, value)
export default function Filters({ facets, filters, onChange }) {
	const categoryRows = facets.categories.map((c) => ({ value: c._id, label: c.name, count: c.count }))
	const brandRows = facets.brands.map((b) => ({ value: b.name, label: b.name, count: b.count }))

	return (
		<div className="filters">
			<section>
				<h3 className="filter-label">Category</h3>
				<PickOne rows={categoryRows} selected={filters.category} onPick={(v) => onChange('category', v)} />
			</section>

			<section>
				<h3 className="filter-label">Stock</h3>
				<label className="switch">
					<input
						type="checkbox"
						checked={filters.inStock === 'true'}
						onChange={(e) => onChange('inStock', e.target.checked ? 'true' : '')}
					/>
					<span className="switch-track" />
					In stock only
				</label>
			</section>

			<section>
				<h3 className="filter-label">Price, ₾</h3>
				<div className="price-inputs">
					{/* key: when the filters are cleared, the boxes start empty again */}
					<PriceInput key={`min${filters.minPrice}`} placeholder="Min" value={filters.minPrice} onApply={(v) => onChange('minPrice', v)} />
					<PriceInput key={`max${filters.maxPrice}`} placeholder="Max" value={filters.maxPrice} onApply={(v) => onChange('maxPrice', v)} />
				</div>
			</section>

			<section>
				<h3 className="filter-label">Brand</h3>
				<PickOne rows={brandRows} selected={filters.brand} onPick={(v) => onChange('brand', v)} />
			</section>
		</div>
	)
}

// Short codes for the grey picture spot. Other categories use their first 3 letters
const CODES = {
	motors: 'MOT',
	frames: 'FRM',
	escs: 'ESC',
	'flight-controllers': 'FC',
	batteries: 'BAT',
	props: 'PRP',
	cameras: 'CAM',
	vtx: 'VTX',
}

function codeFor(category) {
	return CODES[category.slug] || category.name.slice(0, 3).toUpperCase()
}

// One tile per category. Clicking a tile picks it; clicking the picked tile again clears it
export default function CategoryTiles({ categories, selected, onSelect }) {
	return (
		<ul className="tiles">
			{categories.map((c) => (
				<li key={c._id}>
					<button
						className={c._id === selected ? 'tile tile-selected' : 'tile'}
						onClick={() => onSelect(c._id === selected ? '' : c._id)}
					>
						<span className="tile-code">{codeFor(c)}</span>
						<strong>{c.name}</strong>
						<span className="tile-count">{c.count} parts</span>
					</button>
				</li>
			))}
		</ul>
	)
}

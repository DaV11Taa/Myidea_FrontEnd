// "7 in stock" in green, or "Out of stock" in red
export default function StockPill({ stock }) {
	if (stock > 0) return <span className="pill pill-ok">{stock} in stock</span>
	return <span className="pill pill-bad">Out of stock</span>
}

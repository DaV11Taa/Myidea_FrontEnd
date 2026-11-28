import { useState } from 'react'
import StockPill from './StockPill'
import { addOrLogin, money } from './cart'

// The picture, or a grey square with the first spec value ("1950") when there is no picture
export function PartThumb({ product, className }) {
	const image = product.images?.[0]?.url
	if (image) return <img className={`${className} thumb-image`} src={image} alt="" />
	return <div className={`${className} thumb-empty`}>{product.specs?.[0]?.value}</div>
}

// The "Add" button. Says "Added ✓" for 2 seconds; shows the server's message when it fails
function AddButton({ product, onError }) {
	const [state, setState] = useState('ready') // ready, busy, added

	async function handleClick() {
		onError('')
		setState('busy')
		try {
			const added = await addOrLogin(product._id)
			setState(added ? 'added' : 'ready')
			if (added) setTimeout(() => setState('ready'), 2000)
		} catch (err) {
			onError(err.message)
			setState('ready')
		}
	}

	return (
		<button className="button-add" onClick={handleClick} disabled={product.stock === 0 || state === 'busy'}>
			{state === 'added' ? 'Added ✓' : 'Add'}
		</button>
	)
}

// One part in a list. Wide screens: a row with specs and an Add button.
// Phones: a short row, and the whole row is a link to the item page.
export default function PartRow({ product }) {
	const [error, setError] = useState('')
	const link = `#/part/${product._id}`
	const specs = (product.specs || []).slice(0, 3)

	return (
		<li className="part-row">
			<div className="part-wide">
				<PartThumb product={product} className="part-thumb" />
				<div className="part-name">
					<a href={link}>{product.title}</a>
					<span>{product.brand}</span>
				</div>
				<div className="part-specs">
					{specs.map((spec) => (
						<div key={spec.label} className="part-spec">
							<span>{spec.label}</span>
							<strong>{spec.value}</strong>
						</div>
					))}
				</div>
				<div className="part-stock">
					<StockPill stock={product.stock} />
				</div>
				<div className="part-price">{money(product.price)}</div>
				<AddButton product={product} onError={setError} />
			</div>
			{error && <p className="error part-error">{error}</p>}

			<a className="part-phone" href={link}>
				<PartThumb product={product} className="part-thumb-small" />
				<div className="part-phone-text">
					<strong>{product.title}</strong>
					<span>{specs.map((spec) => spec.value).join(' · ')}</span>
					<div className="part-phone-bottom">
						<span className="part-price">{money(product.price)}</span>
						<StockPill stock={product.stock} />
					</div>
				</div>
			</a>
		</li>
	)
}

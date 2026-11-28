import { useState } from 'react'
import { useCustomer, logoutCustomer } from './customer'
import { useCart } from './cart'
import { go, goToLogin } from './route'

// The search box. Enter opens the catalog with "?q=..." in the address
function SearchBox({ startText }) {
	const [text, setText] = useState(startText)

	function handleSubmit(e) {
		e.preventDefault()
		const q = text.trim()
		go(q ? `#/?q=${encodeURIComponent(q)}` : '#/')
	}

	return (
		<form className="search" role="search" onSubmit={handleSubmit}>
			<input
				type="search"
				value={text}
				onChange={(e) => setText(e.target.value)}
				placeholder="Search parts: 2207, F7, 6S..."
				aria-label="Search parts"
			/>
		</form>
	)
}

export default function Header({ search }) {
	const customer = useCustomer()
	const cart = useCart()

	return (
		<header className="header">
			<div className="header-row">
				<a className="logo" href="#/">
					<span className="logo-mark">RL</span>
					<span className="logo-name">RotorLab</span>
				</a>

				<div className="wide-only header-search">
					{/* key: a new search from the address (back button) refills the box */}
					<SearchBox key={search} startText={search} />
				</div>

				<div className="header-right">
					{customer ? (
						<span className="wide-only hello">
							Hello, {customer.name} ·{' '}
							<button className="text-button" onClick={logoutCustomer}>
								Log out
							</button>
						</span>
					) : (
						<button className="text-button wide-only" onClick={() => goToLogin()}>
							Log in
						</button>
					)}
					<a className="cart-button" href="#/cart">
						Cart · {cart ? cart.count : 0}
					</a>
				</div>
			</div>

			<div className="phone-only header-search-phone">
				<SearchBox key={search} startText={search} />
			</div>
		</header>
	)
}

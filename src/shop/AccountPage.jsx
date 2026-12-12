import { useState } from 'react'
import { useCustomer, loginCustomer, registerCustomer, logoutCustomer } from './customer'
import { addToCart } from './cart'
import { go, peekAfterLogin, takeAfterLogin } from './route'
import { usePageMeta } from './seo'
import MyOrders from './MyOrders'

function LoggedIn({ customer }) {
	return (
		<div className="account-card">
			<h1>Hello, {customer.name}</h1>
			<p className="muted">{customer.email}</p>
			<button className="button" onClick={logoutCustomer}>
				Log out
			</button>
		</div>
	)
}

export default function AccountPage() {
	usePageMeta({ title: 'Account', noindex: true })
	const customer = useCustomer()
	const [mode, setMode] = useState('login') // 'login' or 'register'
	const [name, setName] = useState('')
	const [email, setEmail] = useState('')
	const [password, setPassword] = useState('')
	const [error, setError] = useState('')
	const [busy, setBusy] = useState(false)
	// Why we are here, for example "Log in to add parts to your cart"
	const [message] = useState(() => peekAfterLogin()?.message || '')

	async function handleSubmit(e) {
		e.preventDefault()
		setError('')
		setBusy(true)
		try {
			if (mode === 'login') await loginCustomer(email, password)
			else await registerCustomer(name, email, password)
		} catch (err) {
			setError(err.message)
			setBusy(false)
			return
		}

		// Logged in. Do the job we were sent here for (add a part), then go back
		const { back, then } = takeAfterLogin()
		if (then?.add) {
			try {
				await addToCart(then.add, then.quantity)
			} catch (err) {
				setError(`You are logged in, but the part was not added: ${err.message}`)
				setBusy(false)
				return
			}
		}
		go(back)
	}

	if (customer && !busy) {
		return (
			<section className="content account">
				<LoggedIn customer={customer} />
				{error && <p className="error account-after-error">{error}</p>}
				<MyOrders />
			</section>
		)
	}

	const creating = mode === 'register'
	return (
		<section className="content account">
			<form className="account-card" onSubmit={handleSubmit}>
				<h1>{creating ? 'Create an account' : 'Log in'}</h1>
				{message && <p className="account-message">{message}</p>}

				{creating && (
					<label>
						Name
						<input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
					</label>
				)}
				<label>
					Email
					<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
				</label>
				<label>
					Password
					<input
						type="password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						required
						minLength={creating ? 8 : undefined}
						autoComplete={creating ? 'new-password' : 'current-password'}
					/>
				</label>

				{error && <p className="error">{error}</p>}
				<button className="button button-primary" type="submit" disabled={busy}>
					{busy ? 'Please wait...' : creating ? 'Create account' : 'Log in'}
				</button>

				<button
					type="button"
					className="text-button account-switch"
					onClick={() => {
						setMode(creating ? 'login' : 'register')
						setError('')
					}}
				>
					{creating ? 'I already have an account. Log in' : 'New here? Create an account'}
				</button>
			</form>
		</section>
	)
}

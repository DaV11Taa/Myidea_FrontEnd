import { useEffect, useState } from 'react'

const API_URL = import.meta.env.VITE_API_URL
const TOKEN_KEY = 'customerToken'
const USER_KEY = 'customerUser'

// The logged-in customer, or null. Kept in the browser, so a reload keeps you logged in.
export function getCustomer() {
	try {
		return JSON.parse(localStorage.getItem(USER_KEY))
	} catch {
		return null
	}
}

function saveCustomer(data) {
	localStorage.setItem(TOKEN_KEY, data.accessToken)
	localStorage.setItem(USER_KEY, JSON.stringify(data.user))
	window.dispatchEvent(new Event('customer'))
}

export function logoutCustomer() {
	localStorage.removeItem(TOKEN_KEY)
	localStorage.removeItem(USER_KEY)
	window.dispatchEvent(new Event('customer'))
}

// POST /api/auth/login or /api/auth/register. Any role may log in here.
async function sendAuth(path, body) {
	const res = await fetch(`${API_URL}/api/auth/${path}`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
	})
	const data = await res.json()
	if (!res.ok) throw new Error(data.message || 'Something went wrong')
	saveCustomer(data)
	return data.user
}

export function loginCustomer(email, password) {
	return sendAuth('login', { email, password })
}

export function registerCustomer(name, email, password) {
	return sendAuth('register', { name, email, password })
}

// Like authFetch in the admin, but with the customer's token. Gives back the JSON or throws.
export async function shopFetch(path, options = {}) {
	const headers = { 'Content-Type': 'application/json', ...options.headers }
	const token = localStorage.getItem(TOKEN_KEY)
	if (token) headers.Authorization = `Bearer ${token}`

	const res = await fetch(`${API_URL}${path}`, { ...options, headers })
	if (res.status === 401) logoutCustomer() // token missing or expired
	const data = await res.json()
	if (!res.ok) throw new Error(data.message || 'Something went wrong')
	return data
}

// React hook: the current customer, updated on login and logout
export function useCustomer() {
	const [customer, setCustomer] = useState(getCustomer)
	useEffect(() => {
		const update = () => setCustomer(getCustomer())
		window.addEventListener('customer', update)
		return () => window.removeEventListener('customer', update)
	}, [])
	return customer
}

import { useEffect } from 'react'

// ---- Each student edits this part: their shop's name and one sentence about it ----
const SHOP_NAME = 'RotorLab'
const SHOP_TAGLINE = 'FPV drone parts'
const DEFAULT_DESCRIPTION = 'FPV drone parts: motors, frames, flight controllers, ESCs and batteries, with full spec sheets.'
const CURRENCY = 'GEL'
// -------------------------------------------------------------------------------------

// Find <meta name="description"> (or property="og:title", ...) in <head>; make it if missing
function setMeta(attribute, key, content) {
	let tag = document.head.querySelector(`meta[${attribute}="${key}"]`)
	if (!content) {
		tag?.remove()
		return
	}
	if (!tag) {
		tag = document.createElement('meta')
		tag.setAttribute(attribute, key)
		document.head.appendChild(tag)
	}
	tag.setAttribute('content', content)
}

// <link rel="canonical">: "this is THE address of this page" (without ?q=... and other extras)
function setCanonical(href) {
	let link = document.head.querySelector('link[rel="canonical"]')
	if (!link) {
		link = document.createElement('link')
		link.setAttribute('rel', 'canonical')
		document.head.appendChild(link)
	}
	link.setAttribute('href', href)
}

// React hook: what Google (and the browser tab) should know about the page on screen.
// usePageMeta({ title: '2207 motor', description: '...', image: 'https://...', noindex: false, data: {...} })
export function usePageMeta({ title = '', description = DEFAULT_DESCRIPTION, image = '', noindex = false, data = null }) {
	// data is an object: compare it as text, so the effect runs only when it really changed
	const json = data ? JSON.stringify(data) : ''

	useEffect(() => {
		const fullTitle = title ? `${title} · ${SHOP_NAME}` : `${SHOP_NAME} · ${SHOP_TAGLINE}`
		const address = window.location.origin + window.location.pathname

		document.title = fullTitle
		setMeta('name', 'description', description)
		// noindex: "do not show this page in search results" (cart, account, admin, missing parts)
		setMeta('name', 'robots', noindex ? 'noindex' : 'index, follow')
		setCanonical(address)
		setMeta('property', 'og:title', fullTitle)
		setMeta('property', 'og:description', description)
		setMeta('property', 'og:url', address)
		setMeta('property', 'og:image', image)

		// Structured data: the same facts again, in a form Google can read without guessing
		let script = null
		if (json) {
			script = document.createElement('script')
			script.type = 'application/ld+json'
			script.textContent = json
			document.head.appendChild(script)
		}
		return () => script?.remove()
	}, [title, description, image, noindex, json])
}

// A product as schema.org/Product: name, picture, brand, price, in stock or not
export function productData(product) {
	return {
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: product.title,
		description: product.description || undefined,
		image: (product.images || []).map((image) => image.url),
		brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
		offers: {
			'@type': 'Offer',
			price: Number(product.price).toFixed(2),
			priceCurrency: CURRENCY,
			availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
			url: window.location.origin + window.location.pathname,
		},
	}
}

// About 155 characters for the snippet under the title in Google: the description, or the specs
export function shortDescription(product) {
	const specs = (product.specs || []).map((s) => `${s.label} ${s.value}`).join(', ')
	const text = (product.description || specs || DEFAULT_DESCRIPTION).replace(/\s+/g, ' ').trim()
	return text.length > 155 ? `${text.slice(0, 152).trimEnd()}...` : text
}

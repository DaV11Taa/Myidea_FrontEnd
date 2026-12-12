import { authFetch } from './auth'

// Files from our server need the admin token, so a plain <a href="..."> cannot get them.
// Fetch the file with the token, then hand it to the browser as a download.
export async function downloadFile(url) {
	const res = await authFetch(url)
	if (!res.ok) {
		const data = await res.json().catch(() => ({}))
		throw new Error(data.message || 'Download failed')
	}
	const blob = await res.blob()

	// The server names the file: attachment; filename="orders-2026-12-04.csv"
	const match = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') || '')

	const link = document.createElement('a')
	link.href = URL.createObjectURL(blob)
	link.download = match ? match[1] : 'download'
	link.click()
	// Give the browser a moment to start saving, then free the memory
	setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

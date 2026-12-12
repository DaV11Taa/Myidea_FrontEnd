import AdminPage from './admin/AdminPage'
import InfoBar from './shop/InfoBar'
import Header from './shop/Header'
import Footer from './shop/Footer'
import Catalog from './shop/Catalog'
import ItemPage from './shop/ItemPage'
import CartPage from './shop/CartPage'
import AccountPage from './shop/AccountPage'
import { useRoute, getCheckoutQuery } from './shop/route'
import { usePageMeta } from './shop/seo'
import './shop/shop.css'

// The admin is not for Google: noindex
function AdminArea() {
	usePageMeta({ title: 'Admin', noindex: true })
	return (
		<div className="admin-area">
			<AdminPage />
		</div>
	)
}

// Picks the view from the address: / , /part/<id> , /cart , /account , /admin
function View({ route }) {
	// Coming back from Stripe ("/?checkout=..."): show the cart with the result on top
	if (getCheckoutQuery().checkout) return <CartPage />

	if (route.page === 'part') return <ItemPage key={route.id} id={route.id} />
	if (route.page === 'cart') return <CartPage />
	if (route.page === 'account') return <AccountPage />
	if (route.page === 'admin') return <AdminArea />
	// "/?q=2207" searches, "/?category=<id>" (from the item page) picks a category.
	// key: a new address starts the catalog fresh (other filters cleared, page 1)
	const search = route.query.get('q') || ''
	const category = route.query.get('category') || ''
	return <Catalog key={`${search}|${category}`} search={search} startCategory={category} />
}

export default function App() {
	const route = useRoute()
	const search = route.page === 'catalog' ? route.query.get('q') || '' : ''

	return (
		<div className="page">
			<InfoBar />
			<Header search={search} />
			<main className="main">
				<View route={route} />
			</main>
			<Footer />
		</div>
	)
}

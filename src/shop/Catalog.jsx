import { useEffect, useState } from 'react'
import { shopFetch } from './customer'
import { go } from './route'
import { usePageMeta } from './seo'
import KitCard from './KitCard'
import CategoryTiles from './CategoryTiles'
import Filters from './Filters'
import PartRow from './PartRow'

const PER_PAGE = 6
const NO_FILTERS = { category: '', brand: '', inStock: '', minPrice: '', maxPrice: '', sort: '' }

// The names match the ?query names of GET /api/shop/products
const SORTS = [
	{ value: '', label: 'Newest' },
	{ value: 'price-asc', label: 'Price: low to high' },
	{ value: 'price-desc', label: 'Price: high to low' },
	{ value: 'title', label: 'Title A to Z' },
]

// { category: 'abc', brand: '' } → "category=abc&page=1&limit=6" (empty values are left out)
function makeQuery(search, filters, page) {
	const params = new URLSearchParams()
	if (search) params.set('search', search)
	for (const [name, value] of Object.entries(filters)) {
		if (value !== '') params.set(name, value)
	}
	params.set('page', page)
	params.set('limit', PER_PAGE)
	return params.toString()
}

function scrollTo(id) {
	document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
}

function SortSelect({ value, onChange }) {
	return (
		<label className="sort">
			Sort
			<select value={value} onChange={(e) => onChange(e.target.value)}>
				{SORTS.map((s) => (
					<option key={s.value} value={s.value}>
						{s.label}
					</option>
				))}
			</select>
		</label>
	)
}

function Hero({ products }) {
	return (
		<section className="hero">
			<div className="hero-text">
				<p className="eyebrow">FPV and racing drone parts</p>
				<h1>Parts for drones that go fast</h1>
				<p className="hero-lead">
					Every part shows its size, weight and how many are left, so your build fits the first time.
				</p>
				<div className="hero-buttons">
					<button className="button button-primary" onClick={() => scrollTo('parts')}>
						Shop parts
					</button>
					<button className="button wide-only" onClick={() => scrollTo('kit')}>
						Build a kit
					</button>
				</div>
			</div>
			<div className="wide-only">
				<KitCard products={products} />
			</div>
		</section>
	)
}

// The list of parts, the "Showing 1–6 of 20" line and the page buttons
function Results({ list, onPage, onClear }) {
	if (list.error) return <p className="error">{list.error}</p>
	const { items, total, page, pages } = list.data

	if (items.length === 0) {
		return (
			<div className="parts-empty">
				<p>No parts match these filters.</p>
				<button className="button" onClick={onClear}>
					Clear filters
				</button>
			</div>
		)
	}

	const first = (page - 1) * PER_PAGE + 1
	const last = first + items.length - 1
	return (
		<>
			<ul className="parts">
				{items.map((p) => (
					<PartRow key={p._id} product={p} />
				))}
			</ul>
			<div className="pager">
				<span>
					Showing {first}–{last} of {total}
				</span>
				<div className="pager-buttons">
					<button className="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>
						‹ Previous
					</button>
					<button className="button" disabled={page >= pages} onClick={() => onPage(page + 1)}>
						Next ›
					</button>
				</div>
			</div>
		</>
	)
}

export default function Catalog({ search, startCategory = '' }) {
	usePageMeta({ title: search ? `Results for "${search}"` : '' })
	const [filters, setFilters] = useState({ ...NO_FILTERS, category: startCategory })
	const [page, setPage] = useState(1)
	const [facets, setFacets] = useState(null) // the numbers for the tiles and the sidebar
	const [allProducts, setAllProducts] = useState([]) // for the kit card
	const [startError, setStartError] = useState('')
	const [list, setList] = useState(null) // { query, data } or { query, error }
	const [panel, setPanel] = useState('') // phones: '', 'filters' or 'sort'

	// Once: the facets and the full list for the kit card
	useEffect(() => {
		shopFetch('/api/shop/facets')
			.then(setFacets)
			.catch((err) => setStartError(err.message))
		shopFetch('/api/shop/products')
			.then(setAllProducts)
			.catch((err) => setStartError(err.message))
	}, [])

	// Every time the search, a filter or the page changes: load that page of the list
	const query = makeQuery(search, filters, page)
	useEffect(() => {
		shopFetch(`/api/shop/products?${query}`)
			.then((data) => setList({ query, data }))
			.catch((err) => setList({ query, error: err.message }))
	}, [query])
	const loading = !list || list.query !== query

	// Any filter change goes back to page 1
	function changeFilter(name, value) {
		if (filters[name] === value) return
		setFilters({ ...filters, [name]: value })
		setPage(1)
	}

	function clearFilters() {
		setFilters(NO_FILTERS)
		setPage(1)
		if (search || startCategory) go('/')
	}

	function changePage(newPage) {
		setPage(newPage)
		scrollTo('parts')
	}

	if (startError) return <p className="content error">Could not load the shop: {startError}</p>
	if (!facets) return <p className="content muted">Loading parts...</p>

	const category = facets.categories.find((c) => c._id === filters.category)
	const activeCount = ['category', 'brand', 'inStock', 'minPrice', 'maxPrice'].filter((n) => filters[n]).length
	const filterBox = <Filters facets={facets} filters={filters} onChange={changeFilter} />

	return (
		<div className="content catalog">
			<Hero products={allProducts} />

			<CategoryTiles
				categories={facets.categories}
				selected={filters.category}
				onSelect={(id) => changeFilter('category', id)}
			/>

			<div className="catalog-columns" id="parts">
				<div className="wide-only sidebar">{filterBox}</div>

				<section className="results">
					<div className="results-head">
						<h2>{category ? category.name : 'All parts'}</h2>
						<span className="results-count">{list?.data ? `${list.data.total} parts` : ''}</span>
						<div className="wide-only results-sort">
							<SortSelect value={filters.sort} onChange={(v) => changeFilter('sort', v)} />
						</div>
					</div>

					{search && (
						<p className="search-note">
							Search: “{search}” ·{' '}
							<button className="text-button" onClick={() => go('/')}>
								clear
							</button>
						</p>
					)}

					{/* Phones: the sidebar and the sort box open in a panel */}
					<div className="phone-only">
						<div className="phone-tools">
							<button className="button" onClick={() => setPanel(panel === 'filters' ? '' : 'filters')}>
								Filters ({activeCount})
							</button>
							<button className="button" onClick={() => setPanel(panel === 'sort' ? '' : 'sort')}>
								Sort
							</button>
						</div>
						{panel === 'filters' && <div className="phone-panel">{filterBox}</div>}
						{panel === 'sort' && (
							<div className="phone-panel">
								<SortSelect value={filters.sort} onChange={(v) => changeFilter('sort', v)} />
							</div>
						)}
					</div>

					{loading && !list ? (
						<p className="muted">Loading parts...</p>
					) : (
						<div className={loading ? 'results-body is-loading' : 'results-body'}>
							<Results list={list} onPage={changePage} onClear={clearFilters} />
						</div>
					)}
				</section>
			</div>
		</div>
	)
}

// The thin dark bar at the very top of every page
export default function InfoBar() {
	return (
		<div className="info-bar">
			<div className="info-row">
				<span className="wide-only">Free delivery in Kutaisi over 150 ₾</span>
				<span className="wide-only">Orders before 15:00 ship the same day</span>
				<span className="phone-only">Ships today if ordered before 15:00</span>
			</div>
		</div>
	)
}

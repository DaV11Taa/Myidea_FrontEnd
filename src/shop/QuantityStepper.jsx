// − 2 +  : a number you change with two buttons, from min to max
export default function QuantityStepper({ value, min = 1, max, onChange, disabled = false }) {
	return (
		<div className="stepper">
			<button
				type="button"
				aria-label="One less"
				disabled={disabled || value <= min}
				onClick={() => onChange(value - 1)}
			>
				−
			</button>
			<span aria-live="polite">{value}</span>
			<button
				type="button"
				aria-label="One more"
				disabled={disabled || value >= max}
				onClick={() => onChange(value + 1)}
			>
				+
			</button>
		</div>
	)
}

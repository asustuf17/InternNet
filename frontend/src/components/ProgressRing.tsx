type Props = { value: number }
export default function ProgressRing({ value }: Props) {
  const circumference = 2 * Math.PI * 42
  return <div className="progress-ring-wrap">
    <svg viewBox="0 0 100 100" className="progress-ring" role="img" aria-label={`${value}% complete`}>
      <circle cx="50" cy="50" r="42" className="ring-track" />
      <circle cx="50" cy="50" r="42" className="ring-value" strokeDasharray={circumference} strokeDashoffset={circumference * (1-value/100)} />
    </svg>
    <div className="ring-label"><strong>{value}%</strong><span>complete</span></div>
  </div>
}

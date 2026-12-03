type Props = { compact?: boolean }
export default function Brand({ compact = false }: Props) {
  return <div className={`brand-lockup ${compact ? 'brand-compact' : ''}`}>
    <img src="/assets/internnet-mark.webp" alt="InternNet symbol" className="brand-mark" />
    {!compact && <img src="/assets/name.png" alt="InternNet" className="brand-name" />}
  </div>
}

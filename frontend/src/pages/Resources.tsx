import { useEffect, useState } from 'react'
import type { InternDashboard, ResourcesResponse } from '../types'
import { apiRequest } from '../services/api'

type Props = { data: InternDashboard }

const tracks = [
  { name: 'AI/ML', icon: 'bi-cpu', key: 'ai' },
  { name: 'Python Development', icon: 'bi-code-slash', key: 'python' },
  { name: 'Web Development', icon: 'bi-globe2', key: 'web' },
  { name: 'UI/UX', icon: 'bi-palette', key: 'design' },
]

export default function Resources({ data }: Props) {
  const [resources, setResources] = useState<ResourcesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    async function loadResources() {
      try {
        const result = await apiRequest<ResourcesResponse>('/resources')
        if (active) setResources(result)
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load resources.')
      } finally {
        if (active) setLoading(false)
      }
    }

    void loadResources()
    return () => { active = false }
  }, [])

  const trackResources = resources?.tracks ?? []

  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <span className="eyebrow">LEARN & EXPLORE</span>
          <h1>Learning resources</h1>
          <p>Everything you need to make progress on your track.</p>
        </div>
      </div>

      <div className="resource-callout">
        <i className="bi bi-lightbulb" />
        <div>
          <strong>One track. Focused learning.</strong>
          <span>Your assigned track is available below. Other tracks are shown for reference.</span>
        </div>
      </div>

      {loading && <div className="muted small">Loading resources...</div>}
      {error && <div className="demo-banner"><i className="bi bi-exclamation-circle" />{error}</div>}

      <div className="resource-grid">
        {tracks.map((track) => {
          const apiTrack = trackResources.find((item) => item.name === track.name)
          const assigned = apiTrack?.available === true && track.name === data.track_name
          const url = assigned ? apiTrack?.url : null

          const card = (
            <>
              <div className="resource-icon"><i className={`bi ${track.icon}`} /></div>
              <div className="resource-card-copy">
                <span className="eyebrow">{assigned ? 'YOUR ASSIGNED TRACK' : 'OTHER TRACK'}</span>
                <h3>{track.name}</h3>
                <p>
                  {assigned
                    ? 'Open the learning material and task PDF for your track.'
                    : 'This track is not part of your current enrollment.'}
                </p>
              </div>
              <span className={`resource-badge ${assigned ? 'badge-active' : ''}`}>
                {assigned ? 'Available' : 'Locked'}
              </span>
              {assigned && (
                <div className="resource-placeholder">
                  <i className="bi bi-file-earmark-pdf" />
                  <span>{url ? 'Open your track resources' : 'Resource PDF is not available yet.'}</span>
                </div>
              )}
            </>
          )

          return assigned && url ? (
            <a
              className="resource-card resource-active"
              key={track.key}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open ${track.name} resources`}
            >
              {card}
            </a>
          ) : (
            <article
              className={`resource-card ${assigned ? 'resource-active' : 'resource-disabled'}`}
              key={track.key}
            >
              {card}
            </article>
          )
        })}
      </div>
    </div>
  )
}

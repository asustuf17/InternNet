import { useState } from 'react'
import ProgressRing from '../components/ProgressRing'
import type { InternDashboard } from '../types'

type Props = {
  data: InternDashboard
  onTaskChange: (task: keyof InternDashboard['task_progress'], value: boolean) => void
}

const taskLabels = ['Task 1', 'Task 2', 'Task 3']

const certLabels = [
  { key: 'offer', title: 'Offer Letter', icon: 'bi-file-earmark-text', detail: 'Your internship offer' },
  { key: 'joining', title: 'Joining Letter', icon: 'bi-file-earmark-check', detail: 'Your joining confirmation' },
  { key: 'completion', title: 'Completion Certificate', icon: 'bi-award', detail: 'Issued after completion' },
] as const

export default function Dashboard({ data, onTaskChange }: Props) {
  const keys = ['task1_completed', 'task2_completed', 'task3_completed'] as const
  const done = keys.filter((key) => data.task_progress[key]).length
  const progress = Math.round((done / 3) * 100)

  return (
    <div className="page-content">
      <div className="welcome-row">
        <div>
          <span className="eyebrow">YOUR INTERNNET SPACE</span>
          <h1>Welcome back, {data.full_name.split(' ')[0]} <span className="wave">✦</span></h1>
          <p>Here's where you stand on your internship journey.</p>
        </div>
        <div className="batch-pill"><span className="status-dot" />{data.batch_name}</div>
      </div>

      <section className="identity-card">
        <div className="identity-main">
          <div className="track-icon"><i className="bi bi-cpu" /></div>
          <div>
            <span className="eyebrow light-eyebrow">YOUR INTERNSHIP TRACK</span>
            <h2>{data.track_name}</h2>
            <p><i className="bi bi-calendar3" /> {data.batch_name}</p>
          </div>
        </div>
        <div className="identity-meta">
          <span>ENROLLED AS</span>
          <strong>{data.full_name}</strong>
          <small>{data.email}</small>
        </div>
        <div className="identity-decoration">IN</div>
      </section>

      <div className="section-heading">
        <div><span className="eyebrow">YOUR CHECKLIST</span><h2>Tasks & progress</h2></div>
        <span className="section-caption">{done} of 3 completed</span>
      </div>

      <section className="progress-layout">
        <div className="tasks-card">
          {taskLabels.map((label, index) => (
            <label className={`task-row ${data.task_progress[keys[index]] ? 'task-done' : ''}`} key={keys[index]}>
              <input
                type="checkbox"
                checked={data.task_progress[keys[index]]}
                onChange={(event) => onTaskChange(keys[index], event.target.checked)}
              />
              <span className="custom-check"><i className="bi bi-check" /></span>
              <span className="task-number">0{index + 1}</span>
              <span className="task-title">{label}</span>
              <span className="task-state">{data.task_progress[keys[index]] ? 'Completed' : 'To do'}</span>
            </label>
          ))}
        </div>
        <div className="progress-card">
          <span className="eyebrow">YOUR PROGRESS</span>
          <ProgressRing value={progress} />
          <strong className="progress-status">{progress === 100 ? 'All tasks completed' : `${3 - done} tasks to go`}</strong>
          <span className="muted small">Keep moving forward, one task at a time.</span>
        </div>
      </section>

      <div className="section-heading certificates-heading">
        <div><span className="eyebrow">YOUR DOCUMENTS</span><h2>Certificates & letters</h2></div>
        <span className="section-caption">Linked to this enrollment</span>
      </div>

      <section className="certificate-grid">
        {certLabels.map((certificate) => {
          const state = data.certificates[certificate.key]
          const url = data.certificate_urls[certificate.key]

          return (
            <article
              className={`certificate-card ${state !== 'available' ? 'certificate-locked' : ''}`}
              key={certificate.key}
            >
              <div className="certificate-icon"><i className={`bi ${certificate.icon}`} /></div>
              <div className="certificate-info">
                <strong>{certificate.title}</strong>
                <span>
                  {state === 'available'
                    ? certificate.detail
                    : state === 'pending'
                      ? 'Not available yet'
                      : 'Awaiting release'}
                </span>
              </div>
              {state === 'available' && url ? (
                <a
                  className="icon-button"
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${certificate.title}`}
                  title={`Open ${certificate.title}`}
                >
                  <i className="bi bi-box-arrow-up-right" />
                </a>
              ) : (
                <span className="lock-icon"><i className="bi bi-lock" /></span>
              )}
            </article>
          )
        })}
      </section>

      {data.submission_url && (
        <section className="submission-card">
          <div className="submission-symbol"><i className="bi bi-send" /></div>
          <div>
            <span className="eyebrow">NEXT STEP</span>
            <h3>Internship submission</h3>
            <p>Submit your project links and required details through the form.</p>
          </div>
          <a href={data.submission_url} target="_blank" rel="noopener noreferrer" className="submission-link">
            Open form <i className="bi bi-arrow-up-right" />
          </a>
        </section>
      )}
    </div>
  )
}

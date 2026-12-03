import type { InternDashboard } from '../types'

// UI-only preview data. Replace with GET /dashboard once the API is connected.
export const demoDashboard: InternDashboard = {
  full_name: 'Aarav Sharma',
  email: 'aarav@example.com',
  batch_name: 'October 2026 Batch',
  batch_status: 'active',
  track_name: 'AI/ML',
  task_progress: { task1_completed: true, task2_completed: false, task3_completed: false },
  certificates: { offer: 'available', joining: 'available', completion: 'pending' },
  submission_url: null
}

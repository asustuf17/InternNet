export type TaskProgress = {
  task1_completed: boolean
  task2_completed: boolean
  task3_completed: boolean
}

export type CertificateState = 'available' | 'pending' | 'unavailable'
export type CertificateKey = 'offer' | 'joining' | 'completion'

export type Enrollment = {
  enrollment_id: number
  enrollment_status: string
  batch_id: number
  batch_name: string
  batch_status: 'upcoming' | 'active' | 'completed' | 'archived'
  start_date: string
  end_date: string
  track_id: number
  track_name: string
}

export type Intern = {
  full_name: string
  email: string
}

export type AuthResponse = {
  intern: Intern
  enrollments: Enrollment[]
  selected_enrollment_id: number | null
  requires_enrollment_selection: boolean
}

export type InternDashboard = {
  full_name: string
  email: string
  enrollment_id: number
  enrollment_status: string
  batch_name: string
  batch_status: 'upcoming' | 'active' | 'completed' | 'archived'
  start_date: string | null
  end_date: string | null
  track_name: string
  task_progress: TaskProgress
  certificates: Record<CertificateKey, CertificateState>
  certificate_urls: Record<CertificateKey, string | null>
  submission_url: string | null
}

export type ResourceTrack = {
  name: string
  available: boolean
  url: string | null
}

export type ResourcesResponse = {
  assigned_track: string
  tracks: ResourceTrack[]
}

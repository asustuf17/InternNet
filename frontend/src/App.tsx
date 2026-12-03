import { useEffect, useState } from 'react'
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from 'react-router-dom'

import Sidebar from './components/Sidebar'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Resources from './pages/Resources'

import { apiRequest } from './services/api'
import type { InternDashboard } from './types'

function Portal({
  data,
  setData,
  onLogout
}: {
  data: InternDashboard
  setData: (data: InternDashboard) => void
  onLogout: () => Promise<void>
}) {
  const location = useLocation()

  async function updateTask(taskId: number, completed: boolean) {
    const previous = data

    const taskKey = `task${taskId}_completed` as
      | 'task1_completed'
      | 'task2_completed'
      | 'task3_completed'

    setData({
      ...data,
      task_progress: {
        ...data.task_progress,
        [taskKey]: completed
      }
    })

    try {
      const result = await apiRequest<{
        task_progress: InternDashboard['task_progress']
      }>(`/tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed })
      })

      setData({
        ...previous,
        task_progress: result.task_progress
      })
    } catch (err) {
      setData(previous)
      alert(err instanceof Error ? err.message : 'Unable to save task.')
    }
  }

  return (
    <div className="app-shell">
      <Sidebar />

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb-text">
            Intern portal
            <i className="bi bi-chevron-right" />
            <strong>
              {location.pathname === '/resources'
                ? 'Resources'
                : 'Dashboard'}
            </strong>
          </div>

          <div className="topbar-right">
            <span className="topbar-badge">
              <i className="bi bi-circle-fill" /> Intern access
            </span>

            <button className="logout-button" onClick={onLogout}>
              <i className="bi bi-box-arrow-right" />
              Logout
            </button>
          </div>
        </header>

        <Routes>
          <Route
            path="/"
            element={
              <Dashboard
                data={data}
                onTaskChange={(key, value) => {
                  const taskId = Number(key.replace(/\D/g, ''))
                  void updateTask(taskId, value)
                }}
              />
            }
          />

          <Route
            path="/resources"
            element={<Resources data={data} />}
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  const [data, setData] = useState<InternDashboard | null>(null)
  const [loading, setLoading] = useState(true)

  async function loadDashboard() {
    const result = await apiRequest<InternDashboard>('/dashboard')
    setData(result)
  }

  async function login() {
    await loadDashboard()
  }

  async function logout() {
    await apiRequest('/auth/logout', {
      method: 'POST'
    })

    setData(null)
  }

  useEffect(() => {
    async function restoreSession() {
      try {
        await loadDashboard()
      } catch {
        setData(null)
      } finally {
        setLoading(false)
      }
    }

    void restoreSession()
  }, [])

  if (loading) {
    return <div className="app-loading">Loading InternNet...</div>
  }

  if (!data) {
    return <Login onAuthenticated={login} />
  }

  return (
    <BrowserRouter>
      <Portal
        data={data}
        setData={setData}
        onLogout={logout}
      />
    </BrowserRouter>
  )
}
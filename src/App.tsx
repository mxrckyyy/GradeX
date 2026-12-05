import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { Subjects } from './pages/Subjects'
import { SubjectDetails } from './pages/SubjectDetails'
import { Progress } from './pages/Progress'
import { Simulator } from './pages/Simulator'
import { Templates } from './pages/Templates'
import { Profile } from './pages/Profile'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/subjects/:id" element={<SubjectDetails />} />
        <Route path="/subjects/:id/simulator" element={<Simulator />} />
        <Route path="/progress" element={<Progress />} />
        <Route path="/simulator" element={<Simulator />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

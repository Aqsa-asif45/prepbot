import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import RequireConsent from './components/RequireConsent.jsx'
import Splash from './pages/Splash.jsx'
import Landing from './pages/Landing.jsx'
import HowItWorks from './pages/HowItWorks.jsx'
import Privacy from './pages/Privacy.jsx'
import About from './pages/About.jsx'
import Tips from './pages/Tips.jsx'
import Setup from './pages/Setup.jsx'
import Session from './pages/Session.jsx'
import Results from './pages/Results.jsx'
import NotFound from './pages/NotFound.jsx'
import SpikeFace from './pages/SpikeFace.jsx'
import SpikeMic from './pages/SpikeMic.jsx'
import CollectGaze from './pages/CollectGaze.jsx'

// Page flow (SRS section 4, intro pages):
// Splash -> Landing -> (How it works, Privacy, About) -> Tips -> Setup -> Session -> Results
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Splash />} />
      <Route element={<Layout />}>
        <Route path="/home" element={<Landing />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/about" element={<About />} />
        <Route path="/tips" element={<Tips />} />
        <Route element={<RequireConsent />}>
          <Route path="/setup" element={<Setup />} />
          <Route path="/session" element={<Session />} />
          {/* Records training data for the gaze model, not linked from the app */}
          <Route path="/collect/gaze" element={<CollectGaze />} />
        </Route>
        <Route path="/results" element={<Results />} />
        {/* Phase 0 test pages, not linked from the app */}
        <Route path="/spike/mic" element={<SpikeMic />} />
        <Route path="/spike/face" element={<SpikeFace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}

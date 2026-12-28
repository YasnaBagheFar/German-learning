import { Component, lazy, Suspense, type ReactNode } from "react"
import { BrowserRouter, Route, Routes, useLocation } from "react-router"
import { Layout } from "@/components/app/layout.tsx"
import { Loading, LoadFailed } from "@/components/app/states.tsx"
import { HomePage } from "@/pages/home.tsx"

// Each page is its own file, loaded when it is opened.
const StudyPage = lazy(() => import("@/pages/study.tsx"))
const GrammarPage = lazy(() => import("@/pages/grammar.tsx"))
const TopicPage = lazy(() => import("@/pages/topic.tsx"))
const ExamPage = lazy(() => import("@/pages/exam.tsx"))
const MaterialPage = lazy(() => import("@/pages/material.tsx"))
const PhotoPage = lazy(() => import("@/pages/photo.tsx"))
const AboutPage = lazy(() => import("@/pages/about.tsx"))
const SettingsPage = lazy(() => import("@/pages/settings.tsx"))
const SignInPage = lazy(() => import("@/pages/signin.tsx"))
const NotFoundPage = lazy(() => import("@/pages/not-found.tsx"))

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError = () => ({ failed: true })
  componentDidCatch(error: unknown) {
    console.error(error)
  }
  render() {
    return this.state.failed ? (
      <LoadFailed retry={() => location.reload()} />
    ) : (
      this.props.children
    )
  }
}

function Pages() {
  const { pathname } = useLocation()
  return (
    <Layout>
      <Boundary key={pathname}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/study" element={<StudyPage />} />
            <Route path="/grammar" element={<GrammarPage />} />
            <Route path="/grammar/:id" element={<TopicPage key={pathname} />} />
            <Route path="/exam" element={<ExamPage />} />
            <Route path="/material" element={<MaterialPage />} />
            <Route path="/material/photo" element={<PhotoPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/signin" element={<SignInPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </Boundary>
    </Layout>
  )
}

export const App = () => (
  <BrowserRouter>
    <Pages />
  </BrowserRouter>
)

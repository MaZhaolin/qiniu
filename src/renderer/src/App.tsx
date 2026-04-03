import { useAppStore } from './stores/app-store'
import Login from './components/Login'
import Layout from './components/Layout'
import LinkDialog from './components/LinkDialog'
import DownloadPanel from './components/DownloadPanel'
import Toast from './components/Toast'

export default function App() {
  const page = useAppStore((s) => s.page)

  return (
    <div className="h-screen w-screen overflow-hidden bg-gray-50">
      {page === 'login' ? <Login /> : <Layout />}
      <LinkDialog />
      <DownloadPanel />
      <Toast />
    </div>
  )
}

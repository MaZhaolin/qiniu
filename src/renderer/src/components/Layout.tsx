import BucketList from './BucketList'
import FileExplorer from './FileExplorer'

export default function Layout() {
  return (
    <div className="h-full flex">
      {/* Sidebar */}
      <div className="w-56 shrink-0 h-full">
        <BucketList />
      </div>

      {/* Main content */}
      <div className="flex-1 h-full min-w-0 bg-white">
        <FileExplorer />
      </div>
    </div>
  )
}

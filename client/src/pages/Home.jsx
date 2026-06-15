import VideoUploader from "../components/VideoUploader"

function Home() {
  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <h1 className="text-3xl font-bold mb-6">
        Billboard Video System
      </h1>

      <VideoUploader />
    </div>
  )
}

export default Home

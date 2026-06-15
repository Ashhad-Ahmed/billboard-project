import { useState } from "react";
import axios from "axios";
import VideoPlayer from "./VideoPlayer";
import exifr from 'exifr';

function VideoUploader() {
  const [video, setVideo] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [videoId, setVideoId] = useState(null);

  const handleChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setVideo(URL.createObjectURL(file));
      setVideoFile(file);
      setVideoId(null); // Reset video ID when new file selected
      setMessage("");
    }
  };

  const handleUpload = async () => {
    if (!videoFile) return;

    setUploading(true);
    setProgress(0);
    setMessage("Analyzing video metadata...");

    // Function to handle the actual upload
    const proceedWithUpload = async (latitude = null, longitude = null, metadataSource = "None", videoTime = null) => {
      const formData = new FormData();
      formData.append("video", videoFile);
      
      if (latitude && longitude) {
        formData.append("latitude", latitude);
        formData.append("longitude", longitude);
      }
      
      // Use video's exact intrinsic time if available, otherwise fallback to current live time
      const finalTime = videoTime || new Date().toISOString();
      formData.append("timestamp", finalTime);

      setMessage(`Uploading video... (Metadata: ${metadataSource})`);

      try {
        const response = await axios.post("http://localhost:5000/api/videos/upload", formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
          onUploadProgress: (progressEvent) => {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percentCompleted);
          },
        });

        if (response.data.success) {
          setMessage(`Video uploaded successfully! (Metadata via ${metadataSource})`);
          // Assuming your backend returns data: { id: ... }
          if (response.data.data && response.data.data.id) {
            setVideoId(response.data.data.id);
          }
        }
      } catch (error) {
        console.error("Upload error:", error);
        setMessage(error.response?.data?.message || "Failed to upload video. Make sure backend is running.");
      } finally {
        setUploading(false);
      }
    };

    // Helper to get live location & time as fallback
    const getLiveFallback = (extractedTime = null) => {
      setMessage("Video has no GPS tag. Fetching live device location as fallback...");
      if ("geolocation" in navigator) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            // If we have video time but no GPS, we use live GPS + video time
            proceedWithUpload(position.coords.latitude, position.coords.longitude, extractedTime ? "Video Time + Live GPS" : "Live Device GPS & Time", extractedTime);
          },
          (error) => {
            console.warn("Geolocation error:", error.message);
            setMessage("Location access denied. Uploading with available metadata...");
            proceedWithUpload(null, null, extractedTime ? "Video Time Only" : "None", extractedTime);
          },
          { timeout: 10000 }
        );
      } else {
        proceedWithUpload(null, null, extractedTime ? "Video Time Only" : "None", extractedTime);
      }
    };

    try {
      // 1. Try to extract GPS & Time from the video file itself
      let latitude = null, longitude = null, videoTime = null;

      // Extract exact time the video was recorded
      try {
        const allData = await exifr.parse(videoFile);
        if (allData) {
          const rawDate = allData.DateTimeOriginal || allData.CreateDate || allData.ModifyDate || allData.CreationDate;
          if (rawDate) {
            videoTime = new Date(rawDate).toISOString();
            console.log("Found video exact creation time:", videoTime);
          }
        }
      } catch (e) {
        console.warn("Could not read video time:", e);
      }

      // Extract exact GPS location
      try {
        const gpsData = await exifr.gps(videoFile);
        if (gpsData && gpsData.latitude && gpsData.longitude) {
          latitude = gpsData.latitude;
          longitude = gpsData.longitude;
          console.log("Found video intrinsic location:", gpsData);
        }
      } catch (e) {
        console.warn("Could not read video GPS:", e);
      }

      // 2. Decide how to proceed based on what we found
      if (latitude && longitude) {
        proceedWithUpload(latitude, longitude, videoTime ? "Video GPS & Time" : "Video GPS + Live Time", videoTime);
      } else {
        // Fallback to live location if GPS wasn't found in video
        getLiveFallback(videoTime);
      }
    } catch (error) {
      console.warn("Metadata extraction failed entirely:", error);
      getLiveFallback(null);
    }
  };

  return (
    <div className="bg-white p-6 rounded shadow-md border border-gray-200 w-full max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-4 text-gray-800 border-b pb-2">Upload & Analyze Billboard Video</h2>
      
      <div className="mb-6 bg-gray-50 p-4 rounded-lg border border-dashed border-gray-300">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Video File
        </label>
        <div className="flex items-center gap-4">
          <input 
            type="file" 
            accept="video/*" 
            onChange={handleChange} 
            className="block w-full text-sm text-gray-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-md file:border-0
              file:text-sm file:font-semibold
              file:bg-blue-100 file:text-blue-700
              hover:file:bg-blue-200 transition-colors cursor-pointer"
          />
          <button
            onClick={handleUpload}
            disabled={uploading || !videoFile}
            className={`px-6 py-2 rounded font-medium text-white transition-colors whitespace-nowrap
              ${(uploading || !videoFile) ? 'bg-gray-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700 shadow-sm'}
            `}
          >
            {uploading ? `Uploading... ${progress}%` : 'Upload to DB'}
          </button>
        </div>
        
        {uploading && (
          <div className="mt-4 w-full bg-gray-200 rounded-full h-2.5">
            <div className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
          </div>
        )}

        {message && (
          <div className={`mt-3 p-2 rounded text-sm font-medium ${message.includes('success') ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
            {message}
          </div>
        )}
      </div>

      {video && (
        <div className="mt-8 border-t pt-6">
          <h3 className="text-xl font-semibold mb-2 text-gray-800">Billboard Analysis Tool</h3>
          <p className="text-sm text-gray-600 mb-4">Pause the video when you see a billboard, draw a rectangle over it, and crop it.</p>
          <VideoPlayer src={video} videoId={videoId} />
        </div>
      )}
    </div>
  );
}

export default VideoUploader;
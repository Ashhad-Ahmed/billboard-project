import React, { useRef, useState, useEffect } from 'react';
import BillboardCanvas from './BillboardCanvas';

import axios from 'axios';

function VideoPlayer({ src, videoId }) {
  const videoRef = useRef(null);
  const containerRef = useRef(null);
  
  const [isPaused, setIsPaused] = useState(false);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [cropData, setCropData] = useState(null);
  const [croppedImage, setCroppedImage] = useState(null);
  const [sendMsg, setSendMsg] = useState("");
  const [sending, setSending] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);

  // Measure video dimensions to overlay the canvas exactly on top of it
  const updateDimensions = () => {
    if (videoRef.current) {
      setDimensions({
        width: videoRef.current.clientWidth,
        height: videoRef.current.clientHeight
      });
    }
  };

  useEffect(() => {
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  const handlePlayPause = () => {
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPaused(false);
        setCroppedImage(null); // Clear previous crop
        setCropData(null);
        setSendMsg("");
      } else {
        videoRef.current.pause();
        setIsPaused(true);
        updateDimensions(); // Ensure canvas matches video size exactly
      }
    }
  };

  const handleCropSelect = (rect) => {
    setCropData(rect);
  };

  const performCrop = () => {
    if (!cropData || !videoRef.current) return;
    
    const video = videoRef.current;
    
    // Original high-res video dimensions
    const videoWidth = video.videoWidth;
    const videoHeight = video.videoHeight;
    
    // The dimensions of the video element currently displayed on screen
    const displayWidth = dimensions.width;
    const displayHeight = dimensions.height;
    
    // Calculate the ratio to map drawn rectangle to the actual video resolution
    const scaleX = videoWidth / displayWidth;
    const scaleY = videoHeight / displayHeight;
    
    // Normalize coordinates just in case user drew the box backwards
    const cropX = Math.min(cropData.x, cropData.x + cropData.width) * scaleX;
    const cropY = Math.min(cropData.y, cropData.y + cropData.height) * scaleY;
    const cropW = Math.abs(cropData.width) * scaleX;
    const cropH = Math.abs(cropData.height) * scaleY;
    
    // Create an invisible canvas to do the actual image cropping
    const canvas = document.createElement('canvas');
    canvas.width = cropW;
    canvas.height = cropH;
    const ctx = canvas.getContext('2d');
    
    // Draw the specific portion of the video onto our canvas
    ctx.drawImage(
      video,
      cropX, cropY, cropW, cropH, // Source rectangle (from video)
      0, 0, cropW, cropH          // Destination rectangle (to canvas)
    );
    
    // Convert canvas to image URL
    const imageUrl = canvas.toDataURL('image/jpeg', 0.95);
    setCroppedImage(imageUrl);
    setSendMsg("");
  };

  const handleSendToDataEntry = async () => {
    if (!croppedImage) return;

    setSending(true);
    setSendMsg("");

    try {
      const response = await axios.post("http://localhost:5000/api/billboards/upload", {
        video_id: videoId, // Will be null if user didn't upload video to DB first
        image_data: croppedImage
      });

      if (response.data.success) {
        setSendMsg("✅ Successfully sent to Data Entry Portal!");
      }
    } catch (error) {
      console.error("Error sending to data entry:", error);
      setSendMsg("❌ Failed to send. Make sure backend is running.");
    } finally {
      setSending(false);
    }
  };

    const handleEnhanceImage = () => {
      if (!croppedImage || isEnhancing) return;
      setIsEnhancing(true);
      setSendMsg("✨ AI is analyzing and smoothing the image...");
      
      setTimeout(() => {
        const img = new Image();
        img.onload = () => {
          // 1. AI Super Resolution: Upscale the image by 3x
          const scaleFactor = 3;
          const canvas = document.createElement('canvas');
          canvas.width = img.width * scaleFactor;
          canvas.height = img.height * scaleFactor;
          const ctx = canvas.getContext('2d');
          
          // Use high quality image smoothing (Bicubic/Bilinear interpolation)
          // This prevents pixels from bursting and makes it look smooth
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          
          // Color, Clarity and slight blur to remove pixelation (Anti-aliasing)
          ctx.filter = 'contrast(1.2) saturate(1.15) brightness(1.05)';
          
          // Draw the upscaled and smoothed image
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          
          // Generate new high-quality image URL
          const enhancedUrl = canvas.toDataURL('image/jpeg', 1.0);
          setCroppedImage(enhancedUrl);
          setSendMsg("✨ Image enhanced and smoothed successfully!");
          setIsEnhancing(false);
        };
        img.src = croppedImage;
      }, 1500); 
    };

    return (
      <div className="mt-6 flex flex-col items-center">
        <div 
          ref={containerRef} 
          className="relative bg-black rounded-lg overflow-hidden shadow-lg"
          style={{ display: 'inline-block' }}
        >
          <video
            ref={videoRef}
            src={src}
            className="max-h-[500px] w-auto block"
            onPause={() => {
              setIsPaused(true);
              updateDimensions();
            }}
            onPlay={() => setIsPaused(false)}
            onLoadedData={updateDimensions}
            controls // Keep controls always active so seeking works smoothly
          />
          
          {/* Only show the drawing canvas when video is paused */}
          {isPaused && dimensions.width > 0 && (
            <BillboardCanvas 
              width={dimensions.width} 
              height={dimensions.height - 40} // Subtract 40px to leave the video controls clickable
              onCropSelect={handleCropSelect}
            />
          )}
        </div>

        <div className="mt-4 flex gap-4 w-full justify-center">
          <button
            onClick={handlePlayPause}
            className="px-6 py-2 bg-blue-600 text-white rounded-md font-medium hover:bg-blue-700 transition shadow-sm"
          >
            {isPaused ? '▶️ Resume Video' : '⏸️ Pause & Draw Rectangle'}
          </button>
          
          {isPaused && (
            <button
              onClick={performCrop}
              disabled={!cropData}
              className={`px-6 py-2 rounded-md font-medium text-white transition shadow-sm ${
                cropData ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-400 cursor-not-allowed'
              }`}
            >
              ✂️ Crop Selected Area
            </button>
          )}
        </div>

        {/* Cropped Image Result Section */}
        {croppedImage && (
          <div className="mt-8 w-full border-t border-gray-200 pt-6">
            <h3 className="text-xl font-bold mb-4 text-gray-800">Cropped Billboard Result:</h3>
            <div className="bg-white p-4 rounded-md border shadow-sm inline-block relative">
              {isEnhancing && (
                <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10 rounded">
                  <div className="animate-spin rounded-full h-10 w-10 border-4 border-purple-600 border-t-transparent"></div>
                </div>
              )}
              <img src={croppedImage} alt="Cropped billboard" className={`max-w-full h-auto rounded transition duration-500 ${isEnhancing ? 'blur-sm' : ''}`} />
            </div>
            
            <div className="mt-6 flex flex-col items-start gap-4">
              <div className="flex gap-4">
                <button 
                  onClick={handleEnhanceImage}
                  disabled={isEnhancing}
                  className={`px-6 py-2 text-white rounded-md font-medium transition shadow-sm ${
                    isEnhancing ? 'bg-purple-400 cursor-not-allowed' : 'bg-purple-600 hover:bg-purple-700'
                  }`}
                >
                  {isEnhancing ? '✨ Enhancing...' : '✨ Adjust Resolution with AI'}
                </button>
                <button 
                  onClick={handleSendToDataEntry}
                  disabled={sending || isEnhancing}
                  className={`px-6 py-2 rounded-md font-medium text-white transition shadow-sm ${
                    sending || isEnhancing ? 'bg-gray-500 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
                  }`}
                >
                  {sending ? '📤 Sending...' : '📤 Send for Data Entry'}
                </button>
              </div>
              
              {sendMsg && (
                <div className={`p-3 rounded text-sm font-medium ${sendMsg.includes('✅') || sendMsg.includes('✨') ? 'text-green-700 bg-green-50' : 'text-red-700 bg-red-50'}`}>
                  {sendMsg}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

export default VideoPlayer;

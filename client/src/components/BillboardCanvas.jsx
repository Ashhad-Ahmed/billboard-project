import React, { useState } from 'react';
import { Stage, Layer, Rect } from 'react-konva';

function BillboardCanvas({ width, height, onCropSelect }) {
  const [annotations, setAnnotations] = useState([]);
  const [newAnnotation, setNewAnnotation] = useState([]);

  const handleMouseDown = (event) => {
    // Start drawing a new rectangle
    const { x, y } = event.target.getStage().getPointerPosition();
    setNewAnnotation([{ x, y, width: 0, height: 0, key: "0" }]);
  };

  const handleMouseUp = (event) => {
    if (newAnnotation.length === 1) {
      const sx = newAnnotation[0].x;
      const sy = newAnnotation[0].y;
      const { x, y } = event.target.getStage().getPointerPosition();
      
      const annotationToAdd = {
        x: sx,
        y: sy,
        width: x - sx,
        height: y - sy,
      };
      
      // We only want ONE rectangle at a time for cropping
      setAnnotations([annotationToAdd]); 
      setNewAnnotation([]);
      onCropSelect(annotationToAdd);
    }
  };

  const handleMouseMove = (event) => {
    if (newAnnotation.length === 1) {
      const sx = newAnnotation[0].x;
      const sy = newAnnotation[0].y;
      const { x, y } = event.target.getStage().getPointerPosition();
      
      setNewAnnotation([
        {
          x: sx,
          y: sy,
          width: x - sx,
          height: y - sy,
          key: "0"
        }
      ]);
    }
  };

  const rectsToDraw = [...annotations, ...newAnnotation];

  return (
    <Stage
      onMouseDown={handleMouseDown}
      onMouseUp={handleMouseUp}
      onMouseMove={handleMouseMove}
      width={width}
      height={height}
      style={{ position: 'absolute', top: 0, left: 0, cursor: 'crosshair', zIndex: 10 }}
    >
      <Layer>
        {/* Semi-transparent dark overlay over the whole video to highlight the rectangle */}
        <Rect
          x={0}
          y={0}
          width={width}
          height={height}
          fill="rgba(0, 0, 0, 0.3)"
        />

        {rectsToDraw.map((rect, i) => {
          // Normalize coordinates in case user drew backwards
          const normX = Math.min(rect.x, rect.x + rect.width);
          const normY = Math.min(rect.y, rect.y + rect.height);
          const normW = Math.abs(rect.width);
          const normH = Math.abs(rect.height);

          return (
            <React.Fragment key={i}>
              {/* This rectangle clears the dark overlay inside the drawn box */}
              <Rect
                x={normX}
                y={normY}
                width={normW}
                height={normH}
                fill="white"
                globalCompositeOperation="destination-out"
              />
              {/* This is the red border around the drawn box */}
              <Rect
                x={normX}
                y={normY}
                width={normW}
                height={normH}
                stroke="#ef4444"
                strokeWidth={3}
                dash={[5, 5]}
              />
            </React.Fragment>
          );
        })}
      </Layer>
    </Stage>
  );
}

export default BillboardCanvas;

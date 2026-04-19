import { Pose, Results as PoseResults } from '@mediapipe/pose';
import { FaceMesh, Results as FaceMeshResults } from '@mediapipe/face_mesh';

export interface DetectionResults {
  pose?: PoseResults;
  faceMesh?: FaceMeshResults;
}

// Initialize the pose detector
export const initPoseDetector = async (): Promise<Pose> => {
  const pose = new Pose({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
    },
  });

  await pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  return pose;
};

// Initialize the face mesh detector
export const initFaceMeshDetector = async (): Promise<FaceMesh> => {
  const faceMesh = new FaceMesh({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
    },
  });

  await faceMesh.setOptions({
    maxNumFaces: 1,
    refineLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  return faceMesh;
};

// Process an image with Pose detection
export const detectPose = async (
  pose: Pose,
  imageSource: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<PoseResults> => {
  return new Promise((resolve) => {
    pose.onResults((results) => {
      resolve(results);
    });
    
    pose.send({ image: imageSource });
  });
};

// Process an image with Face Mesh detection
export const detectFaceMesh = async (
  faceMesh: FaceMesh,
  imageSource: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<FaceMeshResults> => {
  return new Promise((resolve) => {
    faceMesh.onResults((results) => {
      resolve(results);
    });
    
    faceMesh.send({ image: imageSource });
  });
};

// Analyze an image with both Pose and Face Mesh detection
export const analyzeImage = async (
  imageSource: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement
): Promise<DetectionResults> => {
  try {
    const pose = await initPoseDetector();
    const faceMesh = await initFaceMeshDetector();
    
    const poseResults = await detectPose(pose, imageSource);
    const faceMeshResults = await detectFaceMesh(faceMesh, imageSource);
    
    return {
      pose: poseResults,
      faceMesh: faceMeshResults,
    };
  } catch (error) {
    console.error('Error analyzing image:', error);
    return {};
  }
}; 
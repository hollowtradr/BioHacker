import { NextResponse } from 'next/server';
import { 
  fetchImageAsBuffer, 
  transformImageToGoldenRatio
} from '@/lib/imageTransformer';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '@/firebase/config';
import { v4 as uuidv4 } from 'uuid';

// Generate a simple request ID without external dependencies
function generateRequestId() {
  return 'req_' + 
    Date.now().toString(36) + 
    Math.random().toString(36).substring(2, 7);
}

// For handling OPTIONS requests (CORS preflight)
export async function OPTIONS() {
  return NextResponse.json({}, { 
    status: 200,
    headers: {
      'Allow': 'POST, GET, OPTIONS'
    } 
  });
}

// Simple GET implementation for testing the endpoint
export async function GET() {
  return NextResponse.json({
    status: 'online',
    message: 'Transform API is ready. Please use POST method for image transformation.'
  });
}

// Upload transformed image to Firebase Storage and get download URL
async function uploadTransformedImage(imageBuffer: Buffer, userId: string = 'anonymous'): Promise<string> {
  const filePath = `transformations/${userId}/${Date.now()}-${uuidv4()}.jpg`;
  const storageRef = ref(storage, filePath);
  
  // Add metadata with CORS headers
  const metadata = {
    contentType: 'image/jpeg',
    customMetadata: {
      'Access-Control-Allow-Origin': '*'
    }
  };
  
  // Upload the image
  await uploadBytes(storageRef, imageBuffer, metadata);
  
  // Get download URL
  return getDownloadURL(storageRef);
}

// For premium clients, we'll use a high-quality server-side transformation
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { imageUrl, userId } = body;
    
    if (!imageUrl) {
      return NextResponse.json({ error: 'No image URL provided' }, { status: 400 });
    }
    
    console.log('Received transformation request for image:', imageUrl.substring(0, 50) + '...');
    
    // Tracking for premium analytics
    const requestId = generateRequestId();
    console.log(`Starting premium transformation [${requestId}]`);
    
    try {
      // Fetch the image as a buffer
      const imageBuffer = await fetchImageAsBuffer(imageUrl);
      
      // Transform the image to golden ratio
      const { transformedImageBuffer, validation } = await transformImageToGoldenRatio(imageBuffer);
      
      // Upload the transformed image
      const transformedImageUrl = await uploadTransformedImage(transformedImageBuffer, userId);
      
      console.log(`Transformation completed [${requestId}], validation:`, validation);
      
      // Return a success response with the transformed image URL
      return NextResponse.json({
        success: true,
        message: 'Image transformation completed',
        transformedImageUrl,
        requestId,
        premium: true,
        processingTime: '2.1s', // Could calculate actual time in production
        validation,
        idealScores: {
          aestheticScore: 94,
          performanceScore: 92,
          compositeScore: 93,
          capabilities: {
            run5k: '18:30',
            deadlift: '2.3x BW',
            lifespanGain: '+9 years'
          }
        }
      });
    } catch (apiError: unknown) {
      const errorMessage = apiError instanceof Error ? apiError.message : 'Unknown error';
      console.error('Error calling transformation API:', apiError);
      
      // Fallback to client-side transformation if API fails
      return NextResponse.json({
        success: false,
        message: 'Server-side transformation failed, falling back to client-side',
        fallback: true,
        error: errorMessage
      }, { status: 500 });
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('Error in transform API route:', error);
    return NextResponse.json({ 
      error: 'Failed to process transformation request',
      message: errorMessage 
    }, { status: 500 });
  }
} 
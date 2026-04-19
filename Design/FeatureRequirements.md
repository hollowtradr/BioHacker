🚀 Eidos — MVP 1 Feature Requirements Document (FRD)
🧩 1. Project Overview
Eidos is a mobile-optimized, web-first platform enabling users to upload a full-body photo and visualize their "Apex Form" — the most optimized version of themselves — while receiving aesthetic and performance-based Apex Scores and projected physical feats.

The MVP validates user emotional engagement, product-market fit, and premium conversion potential.

📜 2. MVP Core Objectives

Objective	Description
Visualize Apex Form	Subtly enhance user’s full-body photo (posture, proportions, vitality)
Calculate Apex Score	Output a 0–100 composite based on aesthetics and physical optimization potential
Predict Feats	Endurance, strength, and lifespan projections
Emotional Hook	Create inspiring, aspirational experience
Monetization Ready	Freemium → Paid upgrade for HD download, deeper insights
🧩 3. Detailed Feature Requirements
3.1 Landing Page

Feature	Notes
Hero Title	"Reveal Your True Form."
Subtext	"Visualize your optimized future self — physically, mentally, biologically."
CTA	"See Your Apex Form" button
Mobile-First Design	Tailwind CSS, big buttons, touch-optimized
3.2 Authentication

Feature	Notes
Email/Password Sign Up	Firebase Authentication
Session Handling	Simple persistent login
Google Sign-In	Optional post-MVP 1
3.3 Full-Body Photo Upload

Feature	Notes
Mobile Camera Capture	Default prompt to take live photo
Desktop Upload	Fallback option
Silhouette Guide (Optional)	Help user align body posture (later enhancement)
Auto-Resize & Compression	File size optimization (<1MB upload target)
3.4 Apex Analysis Engine

Feature	Notes
Pose Detection	Mediapipe Pose for full-body landmark mapping
Face Analysis	Mediapipe Face Mesh for symmetry, vitality
Proportion Measurement	Waist-to-shoulder, body length ratios, symmetry scores
Aesthetic Enhancements	Posture correction, slight proportion optimizations, skin tone boost (light client-side rendering or static templates for MVP)
Golden Ratio Comparison	Score alignment with classical proportion ideals
3.5 Apex Self Visualization

Feature	Notes
Before/After Output	Static side-by-side or swipe-slider comparison
Mobile Responsive	Full-page experience optimized for thumb usage
Download Option	Watermarked free version; HD download gated for premium users
3.6 Apex Score Calculation

Category	Subcomponents
Aesthetic Score	Symmetry, posture, proportion ratios
Performance Score	Projected VO2 max, strength potential, flexibility benchmarks
Composite Score	Weighted blend (example: 60% aesthetic, 40% performance for MVP 1)
3.7 Capability Prediction

Predicted Metrics	Notes
5K Run Time Estimate	Based on projected cardiovascular optimization
Strength Potential	Estimate 1.5x bodyweight deadlift/squat capability
Lifespan Extension	Healthy years gained prediction based on vitals + optimization targets
3.8 Monetization Strategy (MVP)

Tier	Features
Free	Watermarked Apex visualization + Apex Score + basic feat projections
Premium Upgrade ($9.99–$19.99)	HD downloads, detailed score breakdown, shareable achievement badge
📈 4. MVP Success Metrics

Metric	Target
Beta Users	500 signups within 60 days
Premium Conversion	10–20% free to paid upgrade
Average Session Time	>5 minutes per user
Apex Form Generation Rate	>85% of users complete visualization
Share Rate	>25% of users download or share Apex Self
🎯 5. Non-Functional Requirements

Category	Goal
Performance	Visualizations processed within 10 seconds
Mobile UX	Full responsiveness and camera-first flow
Privacy	Secure storage of user photos with delete-on-request
Accessibility	Mobile accessible, thumb-friendly buttons, good contrast
🏛️ Eidos — MVP 1 Technical Architecture
🧠 1. System Components Overview

Layer	Stack
Frontend	Next.js 14, Tailwind CSS, Vercel Hosting
Authentication	Firebase Auth
Database	Firebase Firestore (user data, metrics)
File Storage	Firebase Storage (images: uploaded and enhanced)
Analysis	Mediapipe Pose, Mediapipe Face Mesh (browser-side ML)
Payment (Optional MVP 1.5)	Stripe Integration for paid downloads (later sprint)
🧩 2. Frontend Stack (User Interface)

Component	Stack
Mobile-Optimized UI	TailwindCSS, Responsive Design
Camera Access	Native mobile browser camera API (HTML5 input type="file" accept="image/*" capture)
Lightweight Processing	Browser-side Mediapipe Pose and Face Mesh models
Image Handling	Compress image upload client-side before Firebase Storage upload
State Management	React hooks + lightweight context/state (no Redux needed for MVP)
Hosting	Vercel with auto-deploy via GitHub integration
🧩 3. Backend Stack (Lightweight for MVP)

Component	Stack
User Authentication	Firebase Authentication
Database	Firestore (user profiles, metrics, payment statuses)
Image Storage	Firebase Storage (uploads stored securely)
(Optional) Functions	Firebase Functions (later for scaling analysis to server if needed)
API Routes (Next.js)	Use lightweight /api/ routes if small server-side needs arise
🛠️ 4. Processing Pipeline (Mobile Browser MVP 1)
plaintext
Copy
Edit
User uploads full-body image → 
Mediapipe Pose + Face Mesh run in browser → 
Landmark data extracted → 
Optimizations calculated and applied client-side (MVP simplifications) → 
Apex Self visual rendered → 
Data (scores, metrics) stored to Firestore → 
Optional: Save/share/download
✅ No heavy server processing needed
✅ Ultra-low latency UX
✅ Easy to optimize later into server-side when needed for scaling

🏆 5. Future Expansion Capabilities (after MVP success)

Component	Next Stage Enhancements
HealthKit/Google Fit Integrations	Dynamic real biometrics feed into Apex optimization
AI Personalization	Fine-tuned progress prediction models
DNA Import	23andMe/Ancestry raw DNA file ingestion for deeper optimization
Native Mobile Apps	Build PWA wrapper or full React Native/Flutter apps
🎯 Summary: You are perfectly structured for a real MVP launch.
✅ Mobile-first
✅ Premium UX
✅ Web-first for fastest deployment
✅ Light, scalable stack
✅ Monetization baked in
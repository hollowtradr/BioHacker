🚀 Eidos — MVP 1 Wireframes (Web + Mobile Optimized)
1. Landing Page (/)
🎯 Intent
Hook emotionally.
Get user to start immediately with minimal friction.

🧩 Key Sections

Section	Elements
Hero	- Logo (top center or top left)
- Title: "Reveal Your True Form."
- Subtext: "Visualize your optimized future self — physically, mentally, biologically."
Primary CTA	Button: "See Your Apex Form" (big, mobile-optimized)
Supporting Visual	(Optional) Stylized silhouette or subtle background imagery hinting at optimization
Footer (small)	Privacy, Terms links
🧠 User Action
Click "See Your Apex Form" → navigate to /signup or /upload depending if you want to delay signup.

📝 Notes
Minimalistic, premium — black background, white/gold font

Big thumb-friendly CTA button

2. Signup / Login Page (/signup or /login)
🎯 Intent
Get user signed up with minimal friction.

🧩 Key Sections

Section	Elements
Title	"Create Your Eidos Account"
Inputs	Email Address, Password
Actions	- "Sign Up" button
- Link: "Already have an account? Log In"
(Optional Later)	Add Google OAuth button if you want faster login later
🧠 User Action
Fill fields → Create account → Redirect to /upload

📝 Notes
Simple, clean inputs

One big button, no distractions

3. Upload Full-Body Photo (/upload)
🎯 Intent
Get user photo uploaded cleanly via mobile camera or desktop.

🧩 Key Sections

Section	Elements
Title	"Upload Your Photo"
Instructions	- "Stand upright, arms relaxed at your side."
- "Use a clear, well-lit background."
File Upload Input	HTML5 file input (accept="image/*" capture="user") to trigger mobile camera
Upload Button	"Upload Photo" (big button)
Continue Button	Appears once upload is complete ("Continue to Analysis")
🧠 User Action
Tap upload → Take photo or choose file → See preview → Continue

📝 Notes
Instant client-side image preview

Light compression before Firebase upload

Spinner during upload/processing

4. Analyzing Page (/analyzing)
🎯 Intent
Create emotional build-up while processing.

🧩 Key Sections

Section	Elements
Spinner	Rotating loading animation or pulse
Message	"Analyzing Your Apex Form..."
Subtext	(Optional) "Mapping your golden proportions..."
🧠 User Action
Just wait (2–5 seconds fake delay to enhance perceived complexity)

📝 Notes
Black background, gold/white text

Smooth loading feel

5. Apex Self Visualization Output (/apex)
🎯 Intent
WOW moment — show user their optimized self + score.

🧩 Key Sections

Section	Elements
Apex Self Image	Full-page or center-frame enhanced version of their photo
Apex Score	Large numeric score + small explanation:
"Aesthetic Score: 84"
"Performance Score: 77"
"Composite Apex Score: 81"
Feats Card	Highlight achievements:
- "Predicted 5K: 20:45"
- "Predicted Deadlift: 1.8x BW"
- "Predicted Lifespan Gain: +7.2 years"
Action Button	- Save/Download Apex Self (watermarked free or premium unlocked)
- (Optional) Share to Instagram/Twitter
🧠 User Action
View Apex Self

See scores + capabilities

Download or share (trigger monetization if necessary)

📝 Notes
Dark background makes visual pop

Clean card layouts for scores and feats

Apex Self image is the visual centerpiece

6. (Optional) Monetization Modal (only if user tries to download HD)

Section	Elements
Prompt	"Unlock Your Full Apex Self."
Offer	"Download your Apex Form in HD quality + Detailed Optimization Report — only $9.99"
Payment Button	"Upgrade Now" (Stripe or other)
🎯 High-Level UX Flow Summary
plaintext
Copy
Edit
Landing Page → Sign Up/Login → Upload Full-Body Photo → Analyzing Spinner → Apex Self Output + Apex Score → (Optional Monetization)
🏆 MVP Priorities (Build Order)

Priority	Page
1	Landing Page (CTA focused)
2	Signup/Login
3	Upload Flow (camera + file)
4	Apex Self Processing (basic pose detection/analysis)
5	Output Apex Self + Score/Feats
6	Monetization Flow (if desired for MVP 1)
🚀 You now have the full wireframe plan ready to build.
✅ Clean
✅ Powerful
✅ Emotional
✅ Mobile-first
✅ Optimized for early launch
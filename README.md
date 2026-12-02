# Nextric Hire 2.0

One site that merges the original Job Insight + Resume Builder app with the new feature set
(Resume Studio, Job Analyzer, Interview Studio, Voice Assistant, Career Coach, Job Tracker,
Coding Arena, Skill Assessment, Recruiter). No build step, no dependencies.

## Deploy (about 3 minutes)
1. Unzip this folder. Log in at https://app.netlify.com/drop and drag the **whole folder** onto the page.
2. In your new site: **Site configuration > Environment variables > Add a variable**
   - `GEMINI_API_KEY` = your Gemini key (scope must include **Functions**)
   - optional `GEMINI_MODEL` = `gemini-2.0-flash` (the function falls back to newer models automatically)
3. **Deploys > Trigger deploy > Deploy site** (env vars only apply to new deploys).
4. Open the site > Settings > **Check connection**. It should say "Connected".

Git alternative: push this folder to GitHub, import it in Netlify (publish dir `public`, no build command), then do steps 2-4.
Local: `npm i -g netlify-cli`, create `.env` with the two variables above, run `netlify dev`.

## Layout
- `public/` static site (index.html, assets/app.js, assets/hero3d.js, assets/styles.css)
- `netlify/functions/ai.mjs` serverless proxy to Gemini (`/api/ai`), the key never reaches the browser
- `netlify.toml` publish dir, functions dir, security headers

## Notes
- Data (jobs, chats, resume, tracker) is stored in the visitor's browser (localStorage). Use Settings > Export backup.
- Resume PDF = browser Print > Save as PDF (selectable text, ATS friendly).
- Clerk, Convex and PayPal from the original were replaced by local storage and a daily AI request cap (80 per browser).

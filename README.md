# PathFinder AI — Adaptive Personalized Learning Path Recommender

This version implements the full adaptive learning loop around the uploaded PathFinder dataset.

## Included features

- Dataset-driven learner profiles, careers, skills, courses and prerequisites
- Career matching and skill-gap analysis
- Prerequisite-aware recommendations and roadmap
- Feedback-aware recommendations (👍 Relevant / 👎 Not for me)
- Persistent per-learner feedback with localStorage
- Persistent per-learner progress
- Course progress tracking
- Assessment / skill checkpoint page
- Assessment results update skill estimates and recommendations
- Learning preferences: project/practice/video/reading, resource preference, session length
- Skill Analytics
- Personalized Learning Report
- Responsive dashboard
- Dataset-grounded fallback chatbot
- Optional real Gemini AI assistant through a backend proxy
- AI receives learner context, skill gaps, roadmap, feedback, preferences, progress and assessment results

## Run

Terminal 1 (recommended one-command setup):

```bash
npm install
npm run dev:all
```

Open:

http://localhost:5173

This starts both Vite and the Node/Express AI server.

## AI setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

Then set:

```env
GEMINI_API_KEY=your_key
GEMINI_MODEL=gemini-2.5-flash
PORT=8787
```

The key is only used by the backend. It is never placed in React code.

If no API key is configured, the chatbot automatically falls back to a dataset-grounded rule-based assistant.

## Demo flow

1. Choose a learner.
2. Open Learner Profile and change learning preferences.
3. Check Skill Analytics.
4. Open Discover and like/dislike recommendations.
5. Complete or track a course.
6. Open Assessments and take a checkpoint.
7. Return to Dashboard — rankings and skill coverage adapt.
8. Ask PathFinder why the recommendations changed.
9. Open Learning Report for the final summary.

## Production notes

- Do not commit `.env`.
- Do not commit `node_modules`.
- Keep CSV files and `src/data.js` synchronized if the dataset changes.
- For production, replace localStorage with a database and authenticate learners.

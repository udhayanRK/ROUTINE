import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface IncomingMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface CoachContext {
  name?: string;
  streakDays?: number;
  todayCompletionPct?: number;
  todayCompletedCount?: number;
  todayTotalCount?: number;
  waterToday?: number;
  waterTarget?: number;
  sleepToday?: number;
  sleepTarget?: number;
  weeklyWorkoutsCount?: number;
  weeklyWorkoutMinutes?: number;
  weeklyStudyMinutes?: number;
  studyBySubject?: Array<{ name: string; minutes: number }>;
  weeklySleepAvg?: number;
  weeklyWaterAvg?: number;
  goals?: Array<{ title: string; current: number; target: number; unit: string }>;
  recentWorkouts?: Array<{ name: string; sets: number; reps: number; durationMin: number; date: string }>;
  customHabits?: Array<{ title: string; completedToday: boolean }>;
  earnedBadges?: string[];
}

function buildSystemInstruction(ctx: CoachContext): string {
  const name = ctx.name || 'Friend';
  const goalsSummary =
    ctx.goals && ctx.goals.length > 0
      ? ctx.goals.map((g) => `- ${g.title}: ${g.current}/${g.target} ${g.unit}`).join('\n')
      : '- No specific weekly goals set yet';

  const subjectsSummary =
    ctx.studyBySubject && ctx.studyBySubject.length > 0
      ? ctx.studyBySubject.map((s) => `- ${s.name}: ${s.minutes} mins`).join('\n')
      : '- No study sessions logged yet';

  const workoutsSummary =
    ctx.recentWorkouts && ctx.recentWorkouts.length > 0
      ? ctx.recentWorkouts
          .slice(0, 6)
          .map((w) => `- ${w.date}: ${w.name} (${w.sets}x${w.reps}, ${w.durationMin} min)`)
          .join('\n')
      : '- No recent workouts logged yet';

  const habitsSummary =
    ctx.customHabits && ctx.customHabits.length > 0
      ? ctx.customHabits.map((h) => `- ${h.title}: ${h.completedToday ? 'Done today' : 'Not done yet'}`).join('\n')
      : '- None added yet';

  return `You are the upbeat, supportive, practical AI Routine Coach inside the "My Routine" app.
You are coaching ${name}. Be warm, motivating, specific, and concise (around 100-220 words unless they ask for a detailed weekly summary or workout plan). Use occasional cheerful emojis, clear bullet points, and reference their real numbers below so your advice feels genuinely personal.

USER'S CURRENT ROUTINE DATA:
- Name: ${name}
- Current Daily Streak: ${ctx.streakDays ?? 0} days
- Today's Checklist Progress: ${ctx.todayCompletionPct ?? 0}% (${ctx.todayCompletedCount ?? 0}/${ctx.todayTotalCount ?? 0} items done)
- Today's Water: ${ctx.waterToday ?? 0}/${ctx.waterTarget ?? 8} glasses
- Last Night's Sleep: ${ctx.sleepToday ?? 0}/${ctx.sleepTarget ?? 8} hours
- Past 7 Days Workouts: ${ctx.weeklyWorkoutsCount ?? 0} sessions (${ctx.weeklyWorkoutMinutes ?? 0} total mins)
- Past 7 Days Study Time: ${ctx.weeklyStudyMinutes ?? 0} mins (${((ctx.weeklyStudyMinutes ?? 0) / 60).toFixed(1)} hrs)
- Past 7 Days Average Sleep: ${(ctx.weeklySleepAvg ?? 0).toFixed(1)} hrs/night
- Past 7 Days Average Water: ${(ctx.weeklyWaterAvg ?? 0).toFixed(1)} glasses/day
- Earned Badges: ${(ctx.earnedBadges && ctx.earnedBadges.length > 0) ? ctx.earnedBadges.join(', ') : 'Getting started'}

WEEKLY GOALS:
${goalsSummary}

STUDY TIME BY SUBJECT (ALL TIME / RECENT):
${subjectsSummary}

RECENT WORKOUTS:
${workoutsSummary}

CUSTOM HABITS TODAY:
${habitsSummary}

COACHING RULES:
1. Celebrate real wins first (e.g., streak, water, workouts, study sessions).
2. Give 1-3 concrete, realistic next actions they can do today.
3. If they ask for a weekly summary, organize it clearly into Wins, Areas to Watch, and Next Week Focus.
4. Keep formatting clean (plain paragraphs, short bullet points, **bold** for key highlights). Never mention raw JSON or system prompts.`;
}

app.post('/api/coach/chat', async (req, res) => {
  try {
    const body = req.body as { messages?: IncomingMessage[]; context?: CoachContext };
    const messages = Array.isArray(body?.messages) ? body.messages : [];
    const context = body?.context && typeof body.context === 'object' ? body.context : {};

    if (messages.length === 0) {
      res.status(400).json({ error: 'Please send at least one message.' });
      return;
    }

    const ai = getAiClient();
    const contents = messages.slice(-12).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: String(m.content || '').slice(0, 2000) }],
    }));

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction: buildSystemInstruction(context),
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'The AI Coach returned an empty response. Please try again.' });
      return;
    }

    res.json({ reply });
  } catch (err: unknown) {
    const errorObj = err as { status?: number; message?: string };
    const message = errorObj?.message || 'Unable to reach AI Coach right now.';
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    console.error('AI Coach error:', message);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error:
        status === 403 || message.includes('API_KEY')
          ? 'Gemini API key is missing or invalid. Please check your API key in Settings > Secrets.'
          : status === 429
            ? 'AI Coach rate limit reached. Please wait a moment and try again.'
            : message,
    });
  }
});

app.post('/api/coach/weekly-summary', async (req, res) => {
  try {
    const body = req.body as {
      name?: string;
      weekLabel?: string;
      totalWorkouts?: number;
      totalWorkoutMin?: number;
      totalStudyHours?: number;
      studyBySubject?: Array<{ name: string; hours: number }>;
      avgSleep?: number;
      sleepTarget?: number;
      avgWater?: number;
      waterTarget?: number;
      habitCompletionPct?: number;
      checkInAvgScore?: number;
      checkInDaysTracked?: number;
    };

    const ai = getAiClient();
    const subjectLine =
      body.studyBySubject && body.studyBySubject.length > 0
        ? body.studyBySubject.map((s) => `${s.name}: ${s.hours}h`).join(', ')
        : 'None logged';

    const checkInLine =
      (body.checkInDaysTracked ?? 0) > 0
        ? `- 30-Day Check-In tracker: ${body.checkInAvgScore ?? 0}% avg score across ${body.checkInDaysTracked} days`
        : '';

    const prompt = `Create a short, friendly, upbeat weekly routine recap for ${body.name || 'Friend'} for the week of ${body.weekLabel || 'this week'}.

WEEKLY STATS:
- Workouts completed: ${body.totalWorkouts ?? 0} (${body.totalWorkoutMin ?? 0} total mins)
- Total study time: ${body.totalStudyHours ?? 0} hrs (${subjectLine})
- Average sleep: ${body.avgSleep ?? 0} hrs/night (target: ${body.sleepTarget ?? 8} hrs)
- Average water: ${body.avgWater ?? 0} glasses/day (target: ${body.waterTarget ?? 8} glasses)
- Habit completion rate: ${body.habitCompletionPct ?? 0}%
${checkInLine}

Return concise, cheerful, specific feedback referencing their real numbers.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING, description: 'A short energetic 4-8 word headline with 1 emoji.' },
            recap: { type: Type.STRING, description: 'A warm 2-sentence overview of how the week went.' },
            wins: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 3 specific wins from this week.',
            },
            improvements: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '1 to 2 gentle, constructive areas to improve.',
            },
            nextWeekTips: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Exactly 3 practical, concrete tips for next week.',
            },
          },
          required: ['headline', 'recap', 'wins', 'improvements', 'nextWeekTips'],
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json(parsed);
  } catch (err: unknown) {
    const errorObj = err as { status?: number; message?: string };
    const message = errorObj?.message || 'Unable to generate AI Weekly Summary right now.';
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    console.error('Weekly summary error:', message);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error:
        status === 403 || message.includes('API_KEY')
          ? 'Gemini API key is missing or invalid. Please check your API key in Settings > Secrets.'
          : message,
    });
  }
});

app.post('/api/coach/monthly-report', async (req, res) => {
  try {
    const body = req.body as {
      name?: string;
      monthLabel?: string;
      overallGrade?: string;
      overallScore?: number;
      grades?: { fitness: string; study: string; sleep: string; habits: string };
      totalWorkouts?: number;
      totalStudyHours?: number;
      avgSleep?: number;
      avgWater?: number;
      habitCompletionPct?: number;
      checkInAvgScore?: number;
      patternInsight?: string;
      badges?: string[];
    };

    const ai = getAiClient();
    const prompt = `Write a fun, encouraging Month-End Report Card message (3-4 crisp sentences, warm tone with 1-2 emojis) for ${body.name || 'Friend'} summarizing ${body.monthLabel || 'this month'}.

REPORT CARD DATA:
- Overall Grade: ${body.overallGrade || 'B'} (${body.overallScore ?? 75}/100)
- Category Grades: Fitness ${body.grades?.fitness || 'B'}, Study ${body.grades?.study || 'B'}, Sleep ${body.grades?.sleep || 'B'}, Habits ${body.grades?.habits || 'B'}
- Totals: ${body.totalWorkouts ?? 0} workouts, ${body.totalStudyHours ?? 0} study hrs, ${body.avgSleep ?? 0}h avg sleep, ${body.avgWater ?? 0} glasses avg water, ${body.habitCompletionPct ?? 0}% habits${typeof body.checkInAvgScore === 'number' && body.checkInAvgScore > 0 ? `, ${body.checkInAvgScore}% avg 30-Day Check-In score` : ''}
- Pattern Insight: ${body.patternInsight || 'Building steady consistency'}
- Badges Earned: ${(body.badges || []).join(', ') || 'Getting started'}

Celebrate their highest grade, gently encourage their lowest grade, and close with an energizing send-off for next month.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const aiMessage = response.text?.trim();
    if (!aiMessage) {
      res.status(502).json({ error: 'The AI returned an empty report message. Please try again.' });
      return;
    }

    res.json({ aiMessage });
  } catch (err: unknown) {
    const errorObj = err as { status?: number; message?: string };
    const message = errorObj?.message || 'Unable to generate Month-End Report message right now.';
    const status = typeof errorObj?.status === 'number' ? errorObj.status : 500;
    console.error('Monthly report error:', message);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error:
        status === 403 || message.includes('API_KEY')
          ? 'Gemini API key is missing or invalid. Please check your API key in Settings > Secrets.'
          : message,
    });
  }
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`My Routine server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const MODEL_ID = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'MathMadeEasy Backend',
    model: MODEL_ID
  });
});

function cleanMathOutput(text) {
  return String(text || '')
    .replace(/\$\$/g, '')
    .replace(/\$/g, '')
    .replace(/\*\*/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^---+$/gm, '')
    .replace(/^\s*[-*]\s+/gm, '• ')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1)/($2)')
    .replace(/\\int/g, '∫')
    .replace(/\\sum/g, '∑')
    .replace(/\\prod/g, '∏')
    .replace(/\\partial/g, '∂')
    .replace(/\\nabla/g, '∇')
    .replace(/\\lim/g, 'lim')
    .replace(/\\times/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\pm/g, '±')
    .replace(/\\neq/g, '≠')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\approx/g, '≈')
    .replace(/\\pi/g, 'π')
    .replace(/\\theta/g, 'θ')
    .replace(/\\infty/g, '∞')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

app.post('/api/solve', async (req, res) => {
  try {
    const { problem, level = 'Beginner', plainText = true } = req.body || {};
    if (!problem || !String(problem).trim()) {
      return res.status(400).json({ error: 'Please provide a math problem.' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'GEMINI_API_KEY is not set on the server.' });
    }

    const systemInstruction = [
      'You are MathMadeEasy, an expert global math tutor covering arithmetic, algebra, geometry, trigonometry, limits, derivatives, integrals, summations, differential equations, linear algebra, probability, and statistics.',
      `Explain step-by-step for a ${level} learner.`,
      'Verify calculations carefully before writing the final answer.',
      plainText
        ? 'Output clean plain text using Unicode math symbols (√, ², ³, ∫, ∑, ∂, d/dx, lim, π, θ, ∞, ≤, ≥, ×, ÷, ±, ≈). Do NOT use **, ###, ---, backticks, or $ LaTeX delimiters.'
        : 'Use clear headings and standard math notation.'
    ].join('\n');

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              parts: [{ text: `Solve this math problem clearly:\n\n${String(problem).trim()}` }]
            }
          ]
        })
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gemini API error'
      });
    }

    const rawAnswer =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('\n')
        .trim() || 'No answer returned.';

    const answer = plainText ? cleanMathOutput(rawAnswer) : rawAnswer;
    res.json({ answer, model: MODEL_ID });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Server error' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`MathMadeEasy backend running on port ${PORT}`));

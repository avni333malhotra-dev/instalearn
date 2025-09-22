import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import pdfParse from 'pdf-parse';
import axios from 'axios';
import cheerio from 'cheerio';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const upload = multer({ storage: multer.memoryStorage() });

async function callOpenAI(prompt, max_tokens = 800) {
  const key = process.env.OPENAI_API_KEY;
  const resp = await axios.post(
    'https://api.openai.com/v1/chat/completions',
    {
      model: 'gpt-4o-mini', // change if you have access to another
      messages: [{ role: 'user', content: prompt }],
      max_tokens,
      temperature: 0.2,
    },
    { headers: { Authorization: `Bearer ${key}` } }
  );
  return resp.data.choices[0].message.content;
}

app.post('/api/upload', upload.single('file'), async (req, res) => {
  try {
    const { originalname, buffer } = req.file;
    let text = '';
    if (originalname.endsWith('.pdf')) {
      const data = await pdfParse(buffer);
      text = data.text;
    } else {
      text = buffer.toString('utf8');
    }
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

app.post('/api/extract-url', async (req, res) => {
  try {
    const { url } = req.body;
    const page = await axios.get(url);
    const $ = cheerio.load(page.data);
    const paragraphs = $('p').map((i, el) => $(el).text()).get();
    const text = paragraphs.join('\n\n');
    res.json({ text });
  } catch (err) {
    res.status(500).json({ error: 'URL extraction failed' });
  }
});

app.post('/api/generate', async (req, res) => {
  try {
    const { type, text } = req.body;
    if (type === 'summary') {
      const prompt = `Summarize this text in a story-like style:\n${text}`;
      const out = await callOpenAI(prompt, 500);
      return res.json({ output: out });
    }
    if (type === 'quiz') {
      const prompt = `Create 5 MCQs with 4 options each. Return JSON only:\n${text}`;
      const out = await callOpenAI(prompt, 600);
      return res.json({ output: out });
    }
    if (type === 'flashcards') {
      const prompt = `Make 10 flashcards. JSON only [{"front":"..","back":".."}]:\n${text}`;
      const out = await callOpenAI(prompt, 600);
      return res.json({ output: out });
    }
    res.status(400).json({ error: 'Unknown type' });
  } catch (err) {
    res.status(500).json({ error: 'Generation failed' });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));

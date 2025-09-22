import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import { AzureOpenAI } from "openai";

dotenv.config();

const app = express();
app.use(cors());
app.use(bodyParser.json());
import multer from "multer";
import fs from "fs";
import pdfParse from "pdf-parse";

const upload = multer({ dest: "uploads/" });

const PORT = 5000;

// Azure OpenAI client (new SDK usage)
const endpoint = process.env.AZURE_OPENAI_ENDPOINT; // e.g., "https://fhlavni.openai.azure.com/"
const apiKey = process.env.AZURE_OPENAI_KEY;
const deployment = process.env.AZURE_OPENAI_DEPLOYMENT; // e.g., "gpt-4o-mini"
const apiVersion = process.env.AZURE_OPENAI_API_VERSION || "2024-04-01-preview";
const modelName = process.env.AZURE_OPENAI_MODEL || deployment; // fallback to deployment name

console.log("[Azure OpenAI] Using endpoint:", endpoint);
console.log("[Azure OpenAI] Using deployment:", deployment);
console.log("[Azure OpenAI] Using apiVersion:", apiVersion);
console.log("[Azure OpenAI] Using model:", modelName);

const client = new AzureOpenAI({ endpoint, apiKey, deployment, apiVersion });

// Test route
app.get("/", (req, res) => {
  console.log("[GET] / called");
  res.send("✅ Backend is running");
});

// Upload route
app.post("/api/upload", upload.single("file"), async (req, res) => {
  console.log("[POST] /api/upload called");
  try {
    const file = req.file;
    console.log("  Uploaded file:", file ? file.originalname : null);
    if (!file) return res.status(400).json({ error: "No file uploaded" });

    let text = "";
    if (file.mimetype === "application/pdf") {
      console.log("  Processing PDF file");
      const dataBuffer = fs.readFileSync(file.path);
      const pdfData = await pdfParse(dataBuffer);
      text = pdfData.text;
    } else if (file.mimetype === "text/plain") {
      console.log("  Processing TXT file");
      text = fs.readFileSync(file.path, "utf8");
    } else {
      console.log("  Unsupported file type:", file.mimetype);
      fs.unlinkSync(file.path);
      return res.status(400).json({ error: "Unsupported file type" });
    }
    fs.unlinkSync(file.path); // Clean up uploaded file
    res.json({ text });
    console.log("  Upload processed and response sent");
  } catch (err) {
    console.error("❌ Upload error:", err);
    res.status(500).json({ error: "File processing error" });
  }
});

// Generate route
app.post("/api/generate", async (req, res) => {
  console.log("[POST] /api/generate called");
  try {
    const { text, type } = req.body;
    console.log("  Request type:", type);
    console.log("  Text length:", text ? text.length : 0);

    let prompt = "";
    if (type === "summary") {
      prompt = `Summarize this text:\n\n${text}`;
    } else if (type === "quiz") {
      prompt = `Create 5 quiz questions and answers from this text:\n\n${text}`;
    } else if (type === "flashcards") {
      prompt = `Generate 5 flashcards with Q&A format from this text:\n\n${text}`;
    }
    console.log("  Prompt sent to OpenAI:", prompt.slice(0, 100) + (prompt.length > 100 ? "..." : ""));

    const response = await client.chat.completions.create({
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        { role: "user", content: prompt }
      ],
      max_tokens: 4096,
      temperature: 1,
      top_p: 1,
      model: modelName
    });
    console.log("  OpenAI response received");

    if (response?.error !== undefined && response.status !== "200") {
      throw response.error;
    }
    res.json({ result: response.choices[0].message.content });
    console.log("  Response sent to client");
  } catch (err) {
    console.error("❌ Backend error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

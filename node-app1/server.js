import express from "express";
import cors from "cors";
import morgan from "morgan";
import multer from "multer";
import fs from "fs";
import path from "path";
import axios from "axios";
import dotenv from "dotenv";
import { fileURLToPath } from "url";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

const PORT = process.env.PORT || 4001;
const NODE_ID = process.env.NODE_ID || `node-${PORT}`;
const HOST_IP = process.env.HOST_IP || "localhost";
const CMS_URL = process.env.CMS_URL || "http://localhost:3000";

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

// --- Multer storage setup (save with original name) ---
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => cb(null, Date.now() + "-" + file.originalname),
});
const upload = multer({ storage });

// --- Register with CMS on startup ---
async function register() {
  try {
    const res = await axios.post(`${CMS_URL}/nodes/register`, {
      nodeId: NODE_ID,
      ip: HOST_IP,
      port: PORT,
    });
    console.log("✅ Registered with CMS:", res.data);
  } catch (e) {
    console.error("❌ Failed to register with CMS:", e.message);
  }
}

// --- Graceful disconnect ---
async function disconnect() {
  try {
    await axios.post(
      `${CMS_URL}/nodes/${encodeURIComponent(NODE_ID)}/disconnect`
    );
    console.log("🔌 Disconnected from CMS");
  } catch (e) {
    console.error("❌ Failed to disconnect from CMS:", e.message);
  }
}

// --- Healthcheck ---
app.get("/health", (_, res) => res.json({ ok: true, nodeId: NODE_ID }));

// --- Accept file uploads from CMS ---
app.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file received" });

  console.log(
    `[${NODE_ID}] ✅ File saved: ${req.file.originalname} -> ${req.file.path}`
  );

  res.json({
    ok: true,
    nodeId: NODE_ID,
    originalName: req.file.originalname,
    savedAs: req.file.filename,
    path: req.file.path,
  });
});

app.listen(PORT, () => {
  console.log(`🚀 Node App ${NODE_ID} listening on http://localhost:${PORT}`);
  register();
});

// --- Graceful shutdown ---
process.on("SIGINT", async () => {
  await disconnect();
  process.exit(0);
});

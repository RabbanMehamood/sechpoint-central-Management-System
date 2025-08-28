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

// Defaults specific to Node-App2
const PORT = process.env.PORT || 4002;
const NODE_ID = process.env.NODE_ID || `node-2`;
// Use an address that the CMS can reach. If both run locally, 'localhost' is fine.
const HOST_IP = process.env.HOST_IP || "localhost";
const CMS_URL = process.env.CMS_URL || "http://localhost:3000";

// Storage for uploaded files
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({ dest: uploadDir });

// Register with CMS on startup
async function register() {
  try {
    const res = await axios.post(`${CMS_URL}/nodes/register`, {
      nodeId: NODE_ID,
      ip: HOST_IP,
      port: PORT,
    });
    console.log("Registered with CMS:", res.data);
  } catch (e) {
    console.error("Failed to register with CMS:", e.message);
  }
}

// Graceful disconnect
async function disconnect() {
  try {
    await axios.post(
      `${CMS_URL}/nodes/${encodeURIComponent(NODE_ID)}/disconnect`
    );
    console.log("Disconnected from CMS");
  } catch (e) {
    console.error("Failed to disconnect from CMS:", e.message);
  }
}

// Healthcheck
app.get("/health", (_, res) => res.json({ ok: true, nodeId: NODE_ID }));

// Accept file uploads from CMS
app.post("/upload", upload.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file" });
  const savedPath = path.join(
    uploadDir,
    req.file.filename + "__" + req.file.originalname
  );
  try {
    fs.renameSync(req.file.path, savedPath);
  } catch (e) {
    console.warn("Rename failed, keeping temp path", e);
  }
  console.log(`[${NODE_ID}] received file: ${req.file.originalname}`);
  res.json({ ok: true, nodeId: NODE_ID, savedAs: path.basename(savedPath) });
});

app.listen(PORT, () => {
  console.log(`Node App ${NODE_ID} listening on http://localhost:${PORT}`);
  register();
});

process.on("SIGINT", async () => {
  await disconnect();
  process.exit(0);
});

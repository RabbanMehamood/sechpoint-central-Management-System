import express from "express";
import multer from "multer";
import axios from "axios";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import FormData from "form-data";

// --- Fix for __dirname in ES Modules ---
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// --- MongoDB Connection ---
mongoose
  .connect(
    "mongodb+srv://MehamoodRabban:cmsdb@cluster0.4uv4ugx.mongodb.net/central_management_system?retryWrites=true&w=majority&appName=Cluster0"
  )
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB error:", err));

// --- Middleware ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, "public")));

// --- Multer setup for file uploads ---
const upload = multer({ dest: path.join(__dirname, "tmp") }); // temp folder in CMS

// --- Example Schema ---
const UploadSchema = new mongoose.Schema({
  filename: String,
  nodes: [String],
  date: { type: Date, default: Date.now },
});
const Upload = mongoose.model("cms_upload_db", UploadSchema);

const NodeSchema = new mongoose.Schema({
  nodeId: String,
  ip: String,
  port: Number,
  connected: Boolean,
  lastSeen: Date,
  lastUploadStatus: String,
});
const NodeStatus = mongoose.model("cms_nodes_db", NodeSchema);

// --- Node servers config ---
const NODES = [
  { id: "Node-1", url: "http://localhost:4001/upload" },
  { id: "Node-2", url: "http://localhost:4002/upload" },
];

// --- File Upload Route ---
app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ status: "error", message: "No file uploaded" });
    }

    const results = [];

    // Forward file to each Node
    for (let node of NODES) {
      const formData = new FormData();
      formData.append(
        "file",
        fs.createReadStream(req.file.path),
        req.file.originalname
      );

      try {
        const response = await axios.post(node.url, formData, {
          headers: formData.getHeaders(),
        });
        results.push({
          node: node.id,
          status: "success",
          savedAs: response.data.filename,
        });

        // Update node status in DB
        await NodeStatus.findOneAndUpdate(
          { nodeId: node.id },
          {
            nodeId: node.id,
            ip: "127.0.0.1",
            port: parseInt(node.url.split(":")[2]),
            connected: true,
            lastSeen: new Date(),
            lastUploadStatus: "success",
          },
          { upsert: true }
        );
      } catch (err) {
        results.push({ node: node.id, status: "failed", error: err.message });

        await NodeStatus.findOneAndUpdate(
          { nodeId: node.id },
          {
            nodeId: node.id,
            ip: "127.0.0.1",
            port: parseInt(node.url.split(":")[2]),
            connected: false,
            lastSeen: new Date(),
            lastUploadStatus: "failed",
          },
          { upsert: true }
        );
      }
    }

    // Save metadata in MongoDB
    const newUpload = new Upload({
      filename: req.file.originalname,
      nodes: results.map((r) => r.node),
    });
    await newUpload.save();

    // Delete temp file from CMS
    fs.unlinkSync(req.file.path);

    res.json({
      status: "success",
      file: req.file.originalname,
      nodes: results,
    });
  } catch (err) {
    console.error("❌ Upload error:", err);
    res.status(500).json({ status: "error", error: err.message });
  }
});

// --- Get last 10 uploads ---
app.get("/uploads", async (req, res) => {
  const uploads = await Upload.find().sort({ date: -1 }).limit(10);
  res.json(uploads);
});

// --- Get registered nodes from DB ---
app.get("/nodes", async (req, res) => {
  const nodes = await NodeStatus.find().sort({ lastSeen: -1 });
  res.json(nodes);
});

// --- Health check every 10s ---
setInterval(async () => {
  for (let node of NODES) {
    try {
      await axios.get(node.url.replace("/upload", "/health"));
      await NodeStatus.findOneAndUpdate(
        { nodeId: node.id },
        {
          connected: true,
          lastSeen: new Date(),
        }
      );
    } catch (err) {
      await NodeStatus.findOneAndUpdate(
        { nodeId: node.id },
        {
          connected: false,
          lastSeen: new Date(),
        }
      );
    }
  }
}, 10000);

// --- Default Route to Serve index.html ---
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// --- Start Server ---
app.listen(PORT, () => {
  console.log(`🚀 CMS running at http://localhost:${PORT}`);
});

# 📂 Distributed File Upload System (CMS + Node Servers)

This project demonstrates a **Central Management System (CMS)** that coordinates file uploads across **two Node.js servers**.  

- The **CMS** handles incoming file uploads from clients.  
- It **forwards each file** to both **Node-1** and **Node-2**.  
- Each Node server stores the file in its local `uploads/` folder.  
- The CMS also saves **metadata in MongoDB** and tracks **node health + last upload status**.  

---

## 🏗️ Architecture Overview

```
 Client → CMS (port 3000) → Node-1 (port 4001, uploads/) 
                             Node-2 (port 4002, uploads/)
```

- **CMS**
  - Provides `/upload` endpoint for clients.
  - Temporarily receives the file, then forwards it to both Node servers.
  - Saves metadata (filename, nodes list, timestamps) in MongoDB.
  - Tracks health/status of nodes (`/nodes` endpoint).
  - Serves a simple web dashboard (`public/index.html`).

- **Node-1 & Node-2**
  - Each exposes:
    - `/upload` → accepts forwarded files from CMS and saves them in `uploads/`.
    - `/health` → responds with simple OK (used for CMS health checks).
  - Files are stored **physically** in the `uploads/` directory of each node.

---

## 📦 Project Structure

```
/cms
   server.js          # Central Management System
   /public            # Frontend dashboard (static HTML/JS)
   /tmp               # Temporary folder for uploaded files
   /uploads           # (optional) Not used, CMS forwards to nodes
   package.json

/node-app1
   server.js          # Node Server 1
   /uploads           # Stores uploaded files here
   package.json

/node-app2
   server.js          # Node Server 2
   /uploads           # Stores uploaded files here
   package.json
```

---

## ⚙️ Setup & Installation

### 1. Clone the Repository
```bash
git clone <repo-url>
cd distributed-upload-system
```

### 2. Install Dependencies
Install separately for each service:

```bash
cd cms && npm install
cd ../node-app1 && npm install
cd ../node-app2 && npm install
```

### 3. MongoDB Setup
- Create a MongoDB Atlas cluster (or local instance).
- Update the **connection string** in `cms/server.js`:
```js
mongoose.connect("mongodb+srv://<username>:<password>@<cluster>/<dbname>?retryWrites=true&w=majority");
```

### 4. Run All Services
Start each service in separate terminals:

```bash
# Terminal 1
cd cms
npm start

# Terminal 2
cd node-app1
npm start

# Terminal 3
cd node-app2
npm start
```

---

## 🚀 Usage

### Upload a File
Send a `POST` request to CMS:

```bash
curl -F "file=@example.txt" http://localhost:3000/upload
```

✅ CMS:
- Stores file temporarily in `/tmp`.  
- Forwards file to Node-1 (`http://localhost:4001/upload`) and Node-2 (`http://localhost:4002/upload`).  
- Deletes the temporary copy.  
- Saves metadata in MongoDB:  
  ```json
  {
    "filename": "example.txt",
    "nodes": ["Node-1", "Node-2"],
    "date": "2025-08-28T08:40:00.123Z"
  }
  ```

✅ Node-1 & Node-2:
- Save the file permanently inside their local `/uploads` folder.

### Check Upload History
```bash
GET http://localhost:3000/uploads
```
→ Returns last 10 uploaded files (from MongoDB).

### Check Node Status
```bash
GET http://localhost:3000/nodes
```
→ Returns health, last seen, and last upload status for Node-1 and Node-2.

---

## 🧩 Key Features
- Centralized upload via CMS.
- Distributed storage in **multiple Node servers**.
- MongoDB metadata tracking.
- Node health monitoring (via `/health` endpoints).
- Simple dashboard to visualize activity.

---

## 🛠️ Example Workflow

1. User uploads `report.pdf` via CMS (`http://localhost:3000/upload`).  
2. CMS saves it in `/tmp/report.pdf` temporarily.  
3. CMS forwards it to:
   - Node-1 → saves in `/node-app1/uploads/report.pdf`.  
   - Node-2 → saves in `/node-app2/uploads/report.pdf`.  
4. CMS deletes `/tmp/report.pdf`.  
5. CMS records:
   ```json
   {
     "filename": "report.pdf",
     "nodes": ["Node-1", "Node-2"],
     "date": "2025-08-28T08:40:00Z"
   }
   ```
6. User checks `/uploads` → sees `report.pdf` listed with metadata.  
7. User checks `/nodes` → sees Node-1 and Node-2 are **connected**.  

---

## 🔮 Next Improvements
- Add **load balancing** (upload to available nodes instead of all).  
- Implement **file retrieval** directly from nodes.  
- Add **retry logic** if a node fails during upload.  
- Encrypt files before forwarding for **security**.  

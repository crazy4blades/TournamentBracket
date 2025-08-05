const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

const DATA_FILE = path.join(__dirname, "data.json");

// Middleware to parse JSON
app.use(express.json());

/* - Save tournament state - */
app.post("/api/save", (req, res) => {
  const data = req.body;

  fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), err => {
    if (err) {
      console.error("Error saving data:", err);
      return res.status(500).send("Failed to save data.");
    }

    res.send("Data saved.");
  });
});

/* - Load tournament state - */
app.get("/api/load", (req, res) => {
  fs.readFile(DATA_FILE, "utf8", (err, data) => {
    if (err) {
      console.error("Error loading data:", err);
      return res.status(500).send("Failed to load data.");
    }
    try {
      const parsed = JSON.parse(data || "{}");
      res.json(parsed);
    } catch (parseErr) {
      console.error("Error parsing data:", parseErr);
      res.status(500).send("Corrupted data.");
    }
  });
});

/* - Reset tournament state - */
app.post("/api/reset", (req, res) => {
  fs.writeFile(DATA_FILE, JSON.stringify({}, null, 2), err => {
    if (err) {
      console.error("Error resetting data:", err);
      return res.status(500).send("Failed to reset data.");
    }
    console.log("Tournament data reset.");
    res.send("Tournament reset.");
  });
});

/* - Serve frontend files - */
app.use(express.static(path.join(__dirname, "public")));

/* - Start server - */
app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
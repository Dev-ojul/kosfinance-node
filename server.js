// server.js
const express = require("express");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = process.env.PORT || 3000;

// ==== SETUP DATABASE SQLITE ====
const db = new sqlite3.Database(path.join(__dirname, "kosfinance.db"));

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      category TEXT NOT NULL,
      type TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT
    )
  `);
});

// ==== MIDDLEWARE ====
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ==== API: GET /api/transactions?from=&to= ====
app.get("/api/transactions", (req, res) => {
  const { from, to } = req.query;
  let sql = "SELECT * FROM transactions WHERE 1=1";
  const params = [];

  if (from) {
    sql += " AND date >= ?";
    params.push(from);
  }
  if (to) {
    sql += " AND date <= ?";
    params.push(to);
  }

  sql += " ORDER BY date DESC, id DESC";

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal mengambil data" });
    }
    res.json(rows);
  });
});

// ==== API: POST /api/transactions ====
app.post("/api/transactions", (req, res) => {
  const { date, category, type, amount, note } = req.body;

  if (!date || !category || !type || !amount || Number(amount) <= 0) {
    return res
      .status(400)
      .json({ error: "Data tidak lengkap / nominal salah" });
  }

  const sql = `
    INSERT INTO transactions (date, category, type, amount, note)
    VALUES (?, ?, ?, ?, ?)
  `;
  const params = [date, category, type, Number(amount), note || ""];

  db.run(sql, params, function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal menambah transaksi" });
    }

    // this.lastID = id baru dari sqlite
    const newTx = {
      id: this.lastID,
      date,
      category,
      type,
      amount: Number(amount),
      note: note || "",
    };
    res.status(201).json(newTx);
  });
});

// ==== API: DELETE /api/transactions/:id ====
app.delete("/api/transactions/:id", (req, res) => {
  const id = Number(req.params.id);
  if (!id) return res.status(400).json({ error: "ID tidak valid" });

  const sql = "DELETE FROM transactions WHERE id = ?";
  db.run(sql, [id], function (err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ error: "Gagal menghapus" });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: "Data tidak ditemukan" });
    }
    res.json({ success: true });
  });
});

// ==== API: GET /api/export?from=&to= (CSV) ====
app.get("/api/export", (req, res) => {
  const { from, to } = req.query;
  let sql = "SELECT * FROM transactions WHERE 1=1";
  const params = [];

  if (from) {
    sql += " AND date >= ?";
    params.push(from);
  }
  if (to) {
    sql += " AND date <= ?";
    params.push(to);
  }

  sql += " ORDER BY date ASC, id ASC";

  db.all(sql, params, (err, rows) => {
    if (err) {
      console.error(err);
      return res.status(500).send("Gagal export CSV");
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=kosfinance_export.csv"
    );

    const header = ["Tanggal", "Kategori", "Tipe", "Nominal", "Catatan"];
    const lines = [header];

    rows.forEach((r) => {
      lines.push([
        r.date,
        r.category,
        r.type,
        r.amount,
        (r.note || "").replace(/\r?\n/g, " "),
      ]);
    });

    const csv = lines
      .map((row) =>
        row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")
      )
      .join("\r\n");

    res.send(csv);
  });
});

// ==== START SERVER ====
app.listen(PORT, () => {
  console.log(`KosFinance running at http://localhost:${PORT}`);
});

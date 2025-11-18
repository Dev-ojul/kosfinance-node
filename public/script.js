// script.js – frontend KosFinance (client ke Node/Express)

let transactions = [];
let filterFrom = null;
let filterTo = null;

// ===== Helper =====
function formatRupiah(num) {
  const n = Number(num) || 0;
  return "Rp " + n.toLocaleString("id-ID");
}

function formatDateNice(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// ===== API CALLS =====
async function fetchTransactions() {
  const params = new URLSearchParams();
  if (filterFrom) params.append("from", filterFrom);
  if (filterTo) params.append("to", filterTo);

  const res = await fetch("/api/transactions?" + params.toString());
  if (!res.ok) {
    alert("Gagal mengambil data dari server");
    return;
  }
  transactions = await res.json();
  renderAll();
}

async function addTransaction(data) {
  const res = await fetch("/api/transactions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert("Gagal menyimpan: " + (err.error || res.statusText));
    return;
  }
  await fetchTransactions();
}

async function deleteTransaction(id) {
  const res = await fetch("/api/transactions/" + id, { method: "DELETE" });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    alert("Gagal hapus: " + (err.error || res.statusText));
    return;
  }
  await fetchTransactions();
}

// ===== Render =====
function applyFilterLocal(list) {
  return list; // filter sudah dilakukan di server, optional kalau mau di sisi client juga
}

function renderHeaderAndSummary(filtered) {
  const totalIncome = filtered
    .filter((tx) => tx.type === "Pemasukan")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const totalExpense = filtered
    .filter((tx) => tx.type === "Pengeluaran")
    .reduce((sum, tx) => sum + tx.amount, 0);
  const balance = totalIncome - totalExpense;

  document.getElementById("header-balance-value").textContent =
    formatRupiah(balance);
  document.getElementById("total-income").textContent =
    formatRupiah(totalIncome);
  document.getElementById("total-expense").textContent =
    formatRupiah(totalExpense);
  document.getElementById("total-balance").textContent = formatRupiah(balance);

  const msgEl = document.getElementById("balance-message");
  if (balance > 0) {
    msgEl.textContent = "Masih aman, tapi jangan kebablasan 😏";
  } else if (balance === 0) {
    msgEl.textContent = "Kosong. Mode ngirit aktif.";
  } else {
    msgEl.textContent = "Minus. Saatnya evaluasi pengeluaran 😅";
  }

  document.getElementById("transaction-count").textContent =
    filtered.length.toString();

  const subtitleEl = document.getElementById("history-subtitle");
  if (filterFrom || filterTo) {
    let txt = "Menampilkan transaksi ";
    if (filterFrom) txt += "dari " + formatDateNice(filterFrom) + " ";
    if (filterTo) txt += "sampai " + formatDateNice(filterTo);
    subtitleEl.textContent = txt.trim();
  } else {
    subtitleEl.textContent = "Semua transaksi yang sudah kamu catat.";
  }
}

function renderMobileList(filtered) {
  const container = document.getElementById("tx-list-mobile");
  container.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    empty.textContent =
      "Belum ada transaksi di rentang tanggal ini. Coba cek filter, atau tambah transaksi baru 👀";
    container.appendChild(empty);
    return;
  }

  filtered.forEach((tx) => {
    const card = document.createElement("div");
    card.className = "tx-card";
    card.innerHTML = `
      <div class="tx-row-top">
        <div class="tx-date">${formatDateNice(tx.date)}</div>
        <div class="tx-amount">${formatRupiah(tx.amount)}</div>
      </div>
      <div class="tx-meta">
        <span class="category-chip">${tx.category}</span>
        ${
          tx.type === "Pemasukan"
            ? '<span class="tag tag-income">Pemasukan</span>'
            : '<span class="tag tag-expense">Pengeluaran</span>'
        }
      </div>
      <div class="tx-note">${
        tx.note ? escapeHtml(tx.note) : "Tidak ada catatan."
      }</div>
      <div class="tx-actions">
        <button class="btn-delete" data-delete-id="${tx.id}">Hapus</button>
      </div>
    `;
    container.appendChild(card);
  });
}

function renderTable(filtered) {
  const tbody = document.getElementById("transactions-table-body");
  tbody.innerHTML = "";

  if (filtered.length === 0) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.colSpan = 6;
    cell.innerHTML =
      '<div class="empty-state">Belum ada transaksi di rentang tanggal ini. Coba cek filter, atau tambah transaksi baru 👀</div>';
    row.appendChild(cell);
    tbody.appendChild(row);
    return;
  }

  filtered.forEach((tx) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${formatDateNice(tx.date)}</td>
      <td><span class="category-chip">${tx.category}</span></td>
      <td>
        ${
          tx.type === "Pemasukan"
            ? '<span class="tag tag-income">Pemasukan</span>'
            : '<span class="tag tag-expense">Pengeluaran</span>'
        }
      </td>
      <td>${formatRupiah(tx.amount)}</td>
      <td class="note-text">${
        tx.note ? escapeHtml(tx.note) : '<span style="opacity:.6;">-</span>'
      }</td>
      <td>
        <button class="btn-delete" data-delete-id="${tx.id}">Hapus</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function renderAll() {
  const filtered = applyFilterLocal(
    transactions.slice().sort((a, b) => (a.date < b.date ? 1 : -1))
  );
  renderHeaderAndSummary(filtered);
  renderMobileList(filtered);
  renderTable(filtered);
}

// ===== Event handler =====
function initDateDefaults() {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  const isoToday = `${yyyy}-${mm}-${dd}`;

  document.getElementById("date").value = isoToday;

  const chip = document.getElementById("header-date-chip");
  chip.textContent =
    today.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) + " · Live snapshot";
}

async function handleAddTransaction(e) {
  e.preventDefault();
  const date = document.getElementById("date").value;
  const category = document.getElementById("category").value;
  const type = document.getElementById("type").value;
  const amountStr = document.getElementById("amount").value;
  const note = document.getElementById("note").value.trim();

  const amount = Number(amountStr);
  if (!date || !category || !type || !amount || amount <= 0) {
    alert("Isi semua field dan pastikan nominal > 0");
    return;
  }

  await addTransaction({ date, category, type, amount, note });

  document.getElementById("amount").value = "";
  document.getElementById("note").value = "";
}

function handleFilter(e) {
  e.preventDefault();
  const fromVal = document.getElementById("filter-from").value;
  const toVal = document.getElementById("filter-to").value;
  filterFrom = fromVal || null;
  filterTo = toVal || null;
  fetchTransactions();
}

function handleResetFilter() {
  filterFrom = null;
  filterTo = null;
  document.getElementById("filter-from").value = "";
  document.getElementById("filter-to").value = "";
  fetchTransactions();
}

function handleDeleteClick(e) {
  const btn = e.target.closest("[data-delete-id]");
  if (!btn) return;
  const id = Number(btn.getAttribute("data-delete-id"));
  if (!id) return;

  const ok = confirm("Yakin mau hapus transaksi ini?");
  if (!ok) return;

  deleteTransaction(id);
}

function handleExportCSV() {
  const params = new URLSearchParams();
  if (filterFrom) params.append("from", filterFrom);
  if (filterTo) params.append("to", filterTo);

  // buka link CSV dari server
  window.location.href = "/api/export?" + params.toString();
}

// ===== Init =====
document.addEventListener("DOMContentLoaded", () => {
  initDateDefaults();
  fetchTransactions();

  document
    .getElementById("transaction-form")
    .addEventListener("submit", handleAddTransaction);

  document
    .getElementById("filter-form")
    .addEventListener("submit", handleFilter);

  document
    .getElementById("reset-filter")
    .addEventListener("click", handleResetFilter);

  document
    .getElementById("export-csv")
    .addEventListener("click", handleExportCSV);

  document
    .getElementById("tx-list-mobile")
    .addEventListener("click", handleDeleteClick);
  document
    .getElementById("transactions-table-body")
    .addEventListener("click", handleDeleteClick);
});

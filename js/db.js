/* =========================================================
   db.js - Our "database" layer.
   Stores each table as a JSON array in localStorage.
   Tables: users, students, classes, attendance, fees, exams, results
   ========================================================= */
const DB = (() => {
  const PREFIX = "sms_";
  const TABLES = ["users", "students", "classes", "attendance", "fees", "exams", "results"];

  function read(table) {
    return JSON.parse(localStorage.getItem(PREFIX + table) || "[]");
  }
  function write(table, rows) {
    localStorage.setItem(PREFIX + table, JSON.stringify(rows));
  }
  function nextId(table) {
    const rows = read(table);
    return rows.length ? Math.max(...rows.map(r => r.id)) + 1 : 1;
  }
  function insert(table, row) {
    const rows = read(table);
    row.id = nextId(table);
    rows.push(row);
    write(table, rows);
    return row;
  }
  function update(table, id, data) {
    const rows = read(table);
    const i = rows.findIndex(r => r.id === id);
    if (i === -1) return false;
    rows[i] = { ...rows[i], ...data, id };
    write(table, rows);
    return true;
  }
  function remove(table, id) {
    write(table, read(table).filter(r => r.id !== id));
  }
  function find(table, id) {
    return read(table).find(r => r.id === id) || null;
  }

  return { TABLES, read, write, insert, update, remove, find, nextId };
})();
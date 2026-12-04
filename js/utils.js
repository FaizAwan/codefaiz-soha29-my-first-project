/* =========================================================
   utils.js - Helper functions: calculations + small UI helpers.
   All the "correct math" lives here so it's easy to check.
   ========================================================= */
const Utils = (() => {

  // Attendance % = present days / total days * 100 (late counts as present)
  function attendancePercent(studentId) {
    const recs = DB.read("attendance").filter(a => a.studentId === studentId);
    if (!recs.length) return 0;
    const present = recs.filter(a => a.status === "Present" || a.status === "Late").length;
    return Math.round((present / recs.length) * 1000) / 10; // one decimal place
  }

  // Fee summary for one fee record: remaining = total - paid, status auto-set
  function feeSummary(fee) {
    const total = Number(fee.amount) + Number(fee.lateFee || 0) - Number(fee.discount || 0);
    const paid = Number(fee.paid || 0);
    const balance = Math.max(total - paid, 0);
    let status = "Unpaid";
    if (balance === 0) status = "Paid";
    else if (paid > 0) status = "Partial";
    return { total, paid, balance, status };
  }

  // Exam result: percentage and grade from obtained/total marks
  function gradeOf(percent) {
    if (percent >= 90) return "A+";
    if (percent >= 80) return "A";
    if (percent >= 70) return "B";
    if (percent >= 60) return "C";
    if (percent >= 50) return "D";
    return "F";
  }
  function resultOf(obtained, total) {
    const percent = total > 0 ? Math.round((obtained / total) * 1000) / 10 : 0;
    return { percent, grade: gradeOf(percent), pass: percent >= 50 };
  }

  // Compute a student's overall average across all their results
  function studentAverage(studentId) {
    const res = DB.read("results").filter(r => r.studentId === studentId);
    if (!res.length) return 0;
    const sumPct = res.reduce((s, r) => s + resultOf(r.obtained, r.total).percent, 0);
    return Math.round((sumPct / res.length) * 10) / 10;
  }

  function money(n) {
    return "Rs. " + Number(n || 0).toLocaleString("en-PK", { minimumFractionDigits: 0 });
  }

  function escapeHtml(s) {
    return String(s ?? "").replace(/[&<>"']/g, c =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(msg) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2500);
  }

  function badge(text, color) {
    return `<span class="badge badge-${color}">${escapeHtml(text)}</span>`;
  }

  // Print only a given HTML string (used by printable reports)
  function printHtml(html) {
    const w = window.open("", "_blank");
    w.document.write(`<html><head><title>Report</title>
      <link rel="stylesheet" href="css/style.css"></head>
      <body style="padding:20px">${html}</body></html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 400);
  }

  return { attendancePercent, feeSummary, resultOf, studentAverage, money, escapeHtml, toast, badge, printHtml };
})();
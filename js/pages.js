/* =========================================================
   pages.js - Every screen (dashboard, CRUD pages, reports).
   Each page is a function that returns HTML and wires events.
   Role checks decide which pages each user can see.
   ========================================================= */
const Pages = (() => {
  const { escapeHtml: e, money, toast, badge } = Utils;

  // ---------- Generic CRUD builder ----------
  // Builds an add/edit/delete/search page for any table.
  // config: { table, title, fields[], columns[], canEdit, search(row) }
  function crudPage(cfg) {
    const rows = DB.read(cfg.table);
    const list = cfg.filter ? cfg.filter(rows) : rows;
    return `
      <div class="page-head">
        <h2>${cfg.title}</h2>
        <div class="page-actions no-print">
          ${cfg.canEdit ? `<button class="btn btn-primary" data-action="new" data-table="${cfg.table}">+ Add New</button>` : ""}
          <button class="btn btn-ghost" onclick="window.print()">🖨 Print</button>
        </div>
      </div>
      <div class="card">
        <div class="toolbar no-print">
          <input type="search" id="search-${cfg.table}" placeholder="Search ${cfg.title.toLowerCase()}...">
        </div>
        <div class="table-wrap">
          <table id="table-${cfg.table}">
            <thead><tr>
              ${cfg.columns.map(c => `<th>${c.label}</th>`).join("")}
              ${cfg.canEdit ? `<th class="no-print">Actions</th>` : ""}
            </tr></thead>
            <tbody>
              ${list.length ? list.map(r => `
                <tr>
                  ${cfg.columns.map(c => `<td>${c.render ? c.render(r) : e(r[c.key])}</td>`).join("")}
                  ${cfg.canEdit ? `<td class="no-print">
                    <button class="btn btn-small btn-warning" data-action="edit" data-table="${cfg.table}" data-id="${r.id}">Edit</button>
                    <button class="btn btn-small btn-danger" data-action="delete" data-table="${cfg.table}" data-id="${r.id}">Delete</button>
                  </td>` : ""}
                </tr>`).join("")
                : `<tr><td colspan="20" class="muted">No records found.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>`;
  }

  // Search filter: hides rows that do not contain the typed text
  function wireSearch(table) {
    const box = document.getElementById("search-" + table);
    if (!box) return;
    box.addEventListener("input", () => {
      const q = box.value.toLowerCase();
      document.querySelectorAll(`#table-${table} tbody tr`).forEach(tr => {
        tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none";
      });
    });
  }

  // Generic modal-free form: a simple form card shown above the table
  function formCard(title, fields, values, onSubmit) {
    const html = `
      <div class="card" id="form-card">
        <h3>${title}</h3>
        <form id="record-form">
          <div class="form-grid">
            ${fields.map(f => {
              const v = values[f.key] ?? f.default ?? "";
              if (f.type === "select") {
                return `<label>${f.label}
                  <select name="${f.key}" ${f.required ? "required" : ""}>
                    ${f.options.map(o => {
                      const val = typeof o === "object" ? o.value : o;
                      const txt = typeof o === "object" ? o.label : o;
                      return `<option value="${e(val)}" ${String(v) === String(val) ? "selected" : ""}>${e(txt)}</option>`;
                    }).join("")}
                  </select></label>`;
              }
              return `<label>${f.label}
                <input type="${f.type || "text"}" name="${f.key}" value="${e(v)}"
                  ${f.required ? "required" : ""} ${f.step ? `step="${f.step}"` : ""} ${f.min !== undefined ? `min="${f.min}"` : ""}></label>`;
            }).join("")}
          </div>
          <div class="form-actions">
            <button type="submit" class="btn btn-success">Save</button>
            <button type="button" class="btn btn-ghost" id="cancel-form">Cancel</button>
          </div>
        </form>
      </div>`;
    return html;
  }

  // Read the values of a submitted form into a plain object
  function readForm(form, fields) {
    const data = {};
    fields.forEach(f => {
      const raw = form.elements[f.key].value;
      data[f.key] = (f.type === "number") ? Number(raw) : raw;
    });
    return data;
  }

  // ---------- Field definitions (the "schema" for forms) ----------
  const FIELDS = {
    students: [
      { key: "admNo", label: "Admission No", required: true },
      { key: "name", label: "Full Name", required: true },
      { key: "gender", label: "Gender", type: "select", options: ["Male", "Female"] },
      { key: "dob", label: "Date of Birth", type: "date" },
      { key: "classId", label: "Class", type: "select", required: true, options: () => classOptions() },
      { key: "parentName", label: "Parent Name", required: true },
      { key: "phone", label: "Parent Phone" },
      { key: "address", label: "Address" },
      { key: "admDate", label: "Admission Date", type: "date", required: true }
    ],
    classes: [
      { key: "name", label: "Class Name", required: true },
      { key: "section", label: "Section", required: true },
      { key: "teacher", label: "Class Teacher" },
      { key: "monthlyFee", label: "Monthly Fee", type: "number", min: 0, required: true }
    ],
    attendance: [
      { key: "studentId", label: "Student", type: "select", required: true, options: () => studentOptions() },
      { key: "date", label: "Date", type: "date", required: true },
      { key: "status", label: "Status", type: "select", options: ["Present", "Absent", "Late", "Leave"] }
    ],
    fees: [
      { key: "studentId", label: "Student", type: "select", required: true, options: () => studentOptions() },
      { key: "month", label: "Month (YYYY-MM)", required: true },
      { key: "amount", label: "Fee Amount", type: "number", min: 0, required: true },
      { key: "lateFee", label: "Late Fee", type: "number", min: 0, default: 0 },
      { key: "discount", label: "Discount", type: "number", min: 0, default: 0 },
      { key: "paid", label: "Amount Paid", type: "number", min: 0, default: 0 },
      { key: "dueDate", label: "Due Date", type: "date" }
    ],
    exams: [
      { key: "name", label: "Exam Name", required: true },
      { key: "classId", label: "Class", type: "select", required: true, options: () => classOptions() },
      { key: "subject", label: "Subject", required: true },
      { key: "totalMarks", label: "Total Marks", type: "number", min: 1, required: true },
      { key: "date", label: "Exam Date", type: "date" }
    ],
    results: [
      { key: "examId", label: "Exam", type: "select", required: true, options: () => examOptions() },
      { key: "studentId", label: "Student", type: "select", required: true, options: () => studentOptions() },
      { key: "obtained", label: "Marks Obtained", type: "number", min: 0, required: true }
    ]
  };

  function resolveOptions(f) {
    return typeof f.options === "function" ? f.options() : f.options;
  }
  function classOptions() {
    return DB.read("classes").map(c => ({ value: c.id, label: `${c.name} - ${c.section}` }));
  }
  function studentOptions() {
    return DB.read("students").map(s => ({ value: s.id, label: `${s.name} (${s.admNo})` }));
  }
  function examOptions() {
    return DB.read("exams").map(x => ({ value: x.id, label: `${x.name} - ${x.subject}` }));
  }

  // Names for displaying foreign keys
  const className = id => { const c = DB.find("classes", id); return c ? `${c.name} - ${c.section}` : "-"; };
  const studentName = id => { const s = DB.find("students", id); return s ? s.name : "-"; };
  const examName = id => { const x = DB.find("exams", id); return x ? `${x.name} (${x.subject})` : "-"; };

  // ---------- Table definitions (columns) ----------
  const COLS = {
    students: [
      { key: "admNo", label: "Adm No" }, { key: "name", label: "Name" },
      { label: "Class", render: r => className(r.classId) },
      { key: "parentName", label: "Parent" }, { key: "phone", label: "Phone" },
      { label: "Attendance", render: r => {
          const p = Utils.attendancePercent(r.id);
          return `<div style="min-width:110px">${p}%<div class="progress"><div style="width:${p}%"></div></div></div>`;
      }}
    ],
    classes: [
      { key: "name", label: "Class" }, { key: "section", label: "Section" },
      { key: "teacher", label: "Teacher" },
      { label: "Students", render: r => DB.read("students").filter(s => s.classId === r.id).length },
      { label: "Monthly Fee", render: r => money(r.monthlyFee) }
    ],
    attendance: [
      { label: "Student", render: r => studentName(r.studentId) },
      { key: "date", label: "Date" },
      { label: "Status", render: r => badge(r.status, r.status === "Present" ? "green" : r.status === "Absent" ? "red" : "yellow") }
    ],
    fees: [
      { label: "Student", render: r => studentName(r.studentId) },
      { key: "month", label: "Month" },
      { label: "Total", render: r => money(Utils.feeSummary(r).total) },
      { label: "Paid", render: r => money(r.paid) },
      { label: "Balance", render: r => money(Utils.feeSummary(r).balance) },
      { label: "Status", render: r => {
          const s = Utils.feeSummary(r).status;
          return badge(s, s === "Paid" ? "green" : s === "Partial" ? "yellow" : "red");
      }}
    ],
    exams: [
      { key: "name", label: "Exam" }, { key: "subject", label: "Subject" },
      { label: "Class", render: r => className(r.classId) },
      { key: "totalMarks", label: "Total Marks" }, { key: "date", label: "Date" }
    ],
    results: [
      { label: "Student", render: r => studentName(r.studentId) },
      { label: "Exam", render: r => examName(r.examId) },
      { label: "Marks", render: r => {
          const x = DB.find("exams", r.examId);
          return `${r.obtained} / ${x ? x.totalMarks : "?"}`;
      }},
      { label: "%", render: r => { const x = DB.find("exams", r.examId); return x ? Utils.resultOf(r.obtained, x.totalMarks).percent + "%" : "-"; } },
      { label: "Grade", render: r => { const x = DB.find("exams", r.examId); return x ? Utils.resultOf(r.obtained, x.totalMarks).grade : "-"; } }
    ]
  };

  const TITLES = {
    students: "Admissions (Students)", classes: "Classes", attendance: "Attendance",
    fees: "Fees & Challans", exams: "Exams", results: "Results"
  };

  // ---------- Generic CRUD controller ----------
  // Renders the page and wires Add / Edit / Delete / Search for one table.
  function renderCrud(table, opts = {}) {
    const canEdit = opts.canEdit !== false;
    const filter = opts.filter;
    const html = crudPage({
      table, title: TITLES[table], columns: COLS[table], canEdit, filter
    });
    return { html, afterRender: () => wireCrud(table, filter) };
  }

  function wireCrud(table, filter) {
    wireSearch(table);
    document.querySelectorAll("[data-action]").forEach(btn => {
      if (btn.dataset.table !== table) return;
      btn.onclick = () => {
        const action = btn.dataset.action;
        if (action === "delete") return handleDelete(table, Number(btn.dataset.id));
        const id = action === "edit" ? Number(btn.dataset.id) : null;
        showForm(table, id);
      };
    });
  }

  function showForm(table, id) {
    const fields = FIELDS[table].map(f => ({ ...f, options: f.options ? resolveOptions(f) : undefined }));
    const existing = id ? DB.find(table, id) : {};
    const box = document.getElementById("form-area");
    box.innerHTML = formCard(id ? "Edit Record" : "Add New Record", fields, existing || {});
    document.getElementById("cancel-form").onclick = () => box.innerHTML = "";
    document.getElementById("record-form").onsubmit = ev => {
      ev.preventDefault();
      const data = readForm(ev.target, fields);
      const err = validate(table, data);
      if (err) return toast(err);
      if (id) DB.update(table, id, data); else DB.insert(table, data);
      toast("Saved successfully");
      App.refresh();
    };
    box.scrollIntoView({ behavior: "smooth" });
  }

  function handleDelete(table, id) {
    if (!confirm("Delete this record? This cannot be undone.")) return;
    DB.remove(table, id);
    // Clean up related rows so totals stay correct
    if (table === "students") {
      ["attendance", "fees", "results"].forEach(t =>
        DB.write(t, DB.read(t).filter(r => r.studentId !== id)));
    }
    if (table === "exams") DB.write("results", DB.read("results").filter(r => r.examId !== id));
    if (table === "classes") {
      toast("Class deleted. Students in it keep their old class id.");
    }
    toast("Deleted");
    App.refresh();
  }

  // Basic validation rules so the data stays correct
  function validate(table, d) {
    if (table === "fees" && d.paid < 0) return "Paid amount cannot be negative";
    if (table === "results") {
      const ex = DB.find("exams", d.examId);
      if (ex && (d.obtained < 0 || d.obtained > ex.totalMarks)) return `Marks must be between 0 and ${ex.totalMarks}`;
      const dup = DB.read("results").find(r => r.examId === d.examId && r.studentId === d.studentId && r.id !== d.id);
      if (dup) return "This student already has a result for this exam";
    }
    if (table === "attendance") {
      const dup = DB.read("attendance").find(a => a.studentId === d.studentId && a.date === d.date);
      if (dup && dup.id !== d.id) return "Attendance already marked for this student on this date";
    }
    if (table === "students" && d.admNo) {
      const dup = DB.read("students").find(s => s.admNo === d.admNo && s.id !== d.id);
      if (dup) return "Admission number already exists";
    }
    return null;
  }

  // ---------- DASHBOARD ----------
  function dashboard(user) {
    const students = DB.read("students");
    const classes = DB.read("classes");
    const fees = DB.read("fees");
    const att = DB.read("attendance");
    const results = DB.read("results");

    const totalBilled = fees.reduce((s, f) => s + Utils.feeSummary(f).total, 0);
    const totalCollected = fees.reduce((s, f) => s + Number(f.paid || 0), 0);
    const totalDue = totalBilled - totalCollected;
    const present = att.filter(a => a.status === "Present" || a.status === "Late").length;
    const attPct = att.length ? Math.round((present / att.length) * 1000) / 10 : 0;
    const passed = results.filter(r => {
      const x = DB.find("exams", r.examId);
      return x && Utils.resultOf(r.obtained, x.totalMarks).pass;
    }).length;
    const passPct = results.length ? Math.round((passed / results.length) * 1000) / 10 : 0;

    return `
      <div class="page-head"><h2>Dashboard</h2>
        <div class="page-actions no-print"><button class="btn btn-ghost" onclick="window.print()">🖨 Print Report</button></div></div>
      <div class="stats">
        <div class="stat"><div class="label">Total Students</div><div class="value">${students.length}</div></div>
        <div class="stat green"><div class="label">Classes</div><div class="value">${classes.length}</div></div>
        <div class="stat"><div class="label">Attendance Rate</div><div class="value">${attPct}%</div></div>
        <div class="stat green"><div class="label">Fees Collected</div><div class="value">${money(totalCollected)}</div></div>
        <div class="stat red"><div class="label">Fees Due</div><div class="value">${money(totalDue)}</div></div>
        <div class="stat orange"><div class="label">Pass Rate</div><div class="value">${passPct}%</div></div>
      </div>
      <div class="card">
        <h3>Recent Students</h3>
        ${simpleTable(["Adm No","Name","Class","Attendance"],
          students.slice(-5).reverse().map(s => [s.admNo, s.name, className(s.classId), Utils.attendancePercent(s.id) + "%"]))}
      </div>`;
  }

  function simpleTable(headers, rows) {
    return `<div class="table-wrap"><table>
      <thead><tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.length ? rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")
        : `<tr><td class="muted">No data yet.</td></tr>`}</tbody></table></div>`;
  }

  // ---------- Printable reports ----------
  function feeChallan(feeId) {
    const f = DB.find("fees", feeId);
    if (!f) return "<p>Not found</p>";
    const s = Utils.feeSummary(f);
    const st = DB.find("students", f.studentId);
    return `
      <div class="card result-card">
        <h3>FEE CHALLAN</h3>
        <p><strong>Student:</strong> ${e(st ? st.name : "-")} &nbsp; <strong>Adm No:</strong> ${e(st ? st.admNo : "-")}</p>
        <p><strong>Class:</strong> ${e(st ? className(st.classId) : "-")} &nbsp; <strong>Month:</strong> ${e(f.month)}</p>
        <p><strong>Due Date:</strong> ${e(f.dueDate || "-")}</p>
        <table>
          <tr><td>Tuition Fee</td><td>${money(f.amount)}</td></tr>
          <tr><td>Late Fee</td><td>${money(f.lateFee)}</td></tr>
          <tr><td>Discount</td><td>- ${money(f.discount)}</td></tr>
          <tr><th>Total Payable</th><th>${money(s.total)}</th></tr>
          <tr><td>Paid</td><td>${money(s.paid)}</td></tr>
          <tr><th>Balance</th><th>${money(s.balance)}</th></tr>
        </table>
        <p>Status: ${badge(s.status, s.status === "Paid" ? "green" : "red")}</p>
      </div>`;
  }

  function resultCard(studentId) {
    const st = DB.find("students", studentId);
    if (!st) return "<p>Student not found</p>";
    const res = DB.read("results").filter(r => r.studentId === studentId);
    const rows = res.map(r => {
      const x = DB.find("exams", r.examId);
      const total = x ? x.totalMarks : 0;
      const q = Utils.resultOf(r.obtained, total);
      return `<tr><td>${e(x ? x.subject : "-")}</td><td>${e(x ? x.name : "-")}</td>
        <td>${r.obtained}</td><td>${total}</td><td>${q.percent}%</td><td>${q.grade}</td><td>${q.pass ? "Pass" : "Fail"}</td></tr>`;
    }).join("");
    const totalObt = res.reduce((s, r) => s + r.obtained, 0);
    const totalMax = res.reduce((s, r) => { const x = DB.find("exams", r.examId); return s + (x ? x.totalMarks : 0); }, 0);
    const overall = Utils.resultOf(totalObt, totalMax);
    return `
      <div class="card result-card">
        <h3>RESULT CARD</h3>
        <p><strong>Name:</strong> ${e(st.name)} &nbsp; <strong>Adm No:</strong> ${e(st.admNo)} &nbsp; <strong>Class:</strong> ${e(className(st.classId))}</p>
        <div class="table-wrap"><table>
          <thead><tr><th>Subject</th><th>Exam</th><th>Obtained</th><th>Total</th><th>%</th><th>Grade</th><th>Result</th></tr></thead>
          <tbody>${rows || `<tr><td colspan="7" class="muted">No results yet</td></tr>`}</tbody>
        </table></div>
        <p><strong>Overall:</strong> ${totalObt} / ${totalMax} = ${overall.percent}% &nbsp; Grade: ${overall.grade}
          &nbsp; Attendance: ${Utils.attendancePercent(studentId)}%</p>
      </div>`;
  }

  function reportsPage(role, linkedId) {
    const students = role === "student" || role === "parent"
      ? DB.read("students").filter(s => s.id === linkedId)
      : DB.read("students");
    return `
      <div class="page-head"><h2>Reports & Result Cards</h2>
        <div class="page-actions no-print"><button class="btn btn-ghost" onclick="window.print()">🖨 Print</button></div></div>
      ${students.map(s => resultCard(s.id)).join("") || `<div class="card muted">No students.</div>`}`;
  }

  function attendanceSummary() {
    const rows = DB.read("students").map(s => {
      const recs = DB.read("attendance").filter(a => a.studentId === s.id);
      const p = recs.filter(a => a.status === "Present" || a.status === "Late").length;
      return [s.name, recs.length, p, recs.length - p, Utils.attendancePercent(s.id) + "%"];
    });
    return `<div class="card"><h3>Attendance Summary</h3>
      ${simpleTable(["Student","Total Days","Present","Absent","Attendance %"], rows)}</div>`;
  }

  function feesReport() {
    const fees = DB.read("fees");
    const rows = fees.map(f => {
      const s = Utils.feeSummary(f);
      return [studentName(f.studentId), f.month, money(s.total), money(s.paid), money(s.balance), s.status];
    });
    const sum = k => fees.reduce((t, f) => t + Utils.feeSummary(f)[k], 0);
    return `<div class="card"><h3>Fees Report</h3>
      ${simpleTable(["Student","Month","Total","Paid","Balance","Status"], rows)}
      <p><strong>Totals:</strong> Billed ${money(sum("total"))} | Collected ${money(sum("paid"))} | Due ${money(sum("balance"))}</p>
    </div>`;
  }

  function printReport(title, bodyHtml) {
    Utils.printHtml(`<h2>${title}</h2>${bodyHtml}`);
  }

  // ---------- Parent / Student self view ----------
  function myInfo(linkedId) {
    const s = DB.find("students", linkedId);
    if (!s) return `<div class="card">No student linked to this account.</div>`;
    const fees = DB.read("fees").filter(f => f.studentId === linkedId);
    const sumFee = fees.reduce((acc, f) => {
      const x = Utils.feeSummary(f);
      acc.total += x.total; acc.paid += x.paid; acc.balance += x.balance; return acc;
    }, { total: 0, paid: 0, balance: 0 });
    return `
      <div class="page-head"><h2>My Child / My Profile</h2></div>
      <div class="stats">
        <div class="stat"><div class="label">Student</div><div class="value" style="font-size:18px">${e(s.name)}</div></div>
        <div class="stat green"><div class="label">Attendance</div><div class="value">${Utils.attendancePercent(linkedId)}%</div></div>
        <div class="stat"><div class="label">Average Marks</div><div class="value">${Utils.studentAverage(linkedId)}%</div></div>
        <div class="stat red"><div class="label">Fee Balance</div><div class="value">${money(sumFee.balance)}</div></div>
      </div>
      <div class="card"><h3>My Fees</h3>
        ${simpleTable(["Month","Total","Paid","Balance","Status"],
          fees.map(f => { const x = Utils.feeSummary(f); return [f.month, money(x.total), money(x.paid), money(x.balance), x.status]; }))}
      </div>
      ${resultCard(linkedId)}`;
  }

  return {
    renderCrud, dashboard, feeChallan, resultCard, reportsPage,
    attendanceSummary, feesReport, printReport, myInfo, simpleTable, FIELDS, COLS
  };
})();
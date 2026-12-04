/* =========================================================
   app.js - The "brain": login flow, navigation per role,
   and page routing. Start here to understand how the app runs.
   ========================================================= */
const App = (() => {
  // Which menu items each role can see
  const MENUS = {
    admin: [
      { id: "dashboard", label: "Dashboard" },
      { id: "students", label: "Admissions" },
      { id: "classes", label: "Classes" },
      { id: "attendance", label: "Attendance" },
      { id: "fees", label: "Fees & Challans" },
      { id: "exams", label: "Exams" },
      { id: "results", label: "Results" },
      { id: "reports", label: "Reports" }
    ],
    teacher: [
      { id: "dashboard", label: "Dashboard" },
      { id: "students", label: "Students" },
      { id: "attendance", label: "Attendance" },
      { id: "exams", label: "Exams" },
      { id: "results", label: "Results" },
      { id: "reports", label: "Reports" }
    ],
    student: [
      { id: "dashboard", label: "My Profile" },
      { id: "reports", label: "My Result Card" }
    ],
    parent: [
      { id: "dashboard", label: "My Child" },
      { id: "fees", label: "Fees & Challans" },
      { id: "reports", label: "Result Card" }
    ]
  };

  let user = null;
  let currentPage = "dashboard";

  // Students/parents only see their own student's data
  function scopedFilter(table) {
    if (user.role === "student" || user.role === "parent") {
      if (table === "students") return rows => rows.filter(r => r.id === user.linkedId);
      if (["attendance", "fees", "results"].includes(table))
        return rows => rows.filter(r => r.studentId === user.linkedId);
    }
    return undefined;
  }

  function canEdit() {
    return user.role === "admin" || user.role === "teacher";
  }

  function buildNav() {
    const nav = document.getElementById("nav");
    nav.innerHTML = MENUS[user.role].map(m =>
      `<a data-page="${m.id}" class="${m.id === currentPage ? "active" : ""}">${m.label}</a>`).join("");
    nav.querySelectorAll("a").forEach(a => a.onclick = () => go(a.dataset.page));
  }

  function go(page) {
    currentPage = page;
    document.getElementById("sidebar").classList.remove("open");
    refresh();
  }

  // Build the page HTML and then attach its event handlers
  function refresh() {
    buildNav();
    const content = document.getElementById("content");
    const P = Pages;
    let out = "";
    let after = null;

    if (currentPage === "dashboard") {
      out = (user.role === "student" || user.role === "parent")
        ? P.myInfo(user.linkedId)
        : P.dashboard(user);
    }
    else if (["students", "classes", "attendance", "fees", "exams", "results"].includes(currentPage)) {
      const table = currentPage;
      const r = P.renderCrud(table, {
        canEdit: canEdit() && !((user.role === "parent") ),
        filter: scopedFilter(table)
      });
      out = `<div id="form-area"></div>` + r.html;
      after = r.afterRender;
    }
    else if (currentPage === "reports") {
      out = `<div class="page-head"><h2>Reports</h2></div>`;
      if (canEdit()) {
        out += `<div class="card no-print">
          <button class="btn btn-primary" onclick="Pages.printReport('Attendance Summary', document.getElementById('att-rep').innerHTML)">Print Attendance Summary</button>
          <button class="btn btn-primary" onclick="Pages.printReport('Fees Report', document.getElementById('fee-rep').innerHTML)">Print Fees Report</button>
        </div>
        <div id="att-rep" class="hidden">${P.attendanceSummary()}</div>
        <div id="fee-rep" class="hidden">${P.feesReport()}</div>`;
        out += P.attendanceSummary() + P.feesReport();
      }
      out += P.reportsPage(user.role, user.linkedId);
    }
    else if (currentPage === "fees" && user.role === "parent") {
      out = P.myInfo(user.linkedId);
    }

    content.innerHTML = out;
    if (after) after();
    wireDashboardActions();
  }

  // Parent-specific: "Fees" menu shows a challan for each fee
  function wireDashboardActions() {
    // Make each fee row printable as a challan when clicked (for fee screens)
    if (currentPage === "fees") {
      document.querySelectorAll("#table-fees tbody tr").forEach((tr, i) => {
        if (!tr.querySelector("td")) return;
        const fees = DB.read("fees").filter(f => user.role === "admin" || user.role === "teacher" ? true : f.studentId === user.linkedId);
        const f = fees[i];
        if (!f) return;
        const btn = document.createElement("button");
        btn.className = "btn btn-small btn-primary no-print";
        btn.textContent = "Challan";
        btn.onclick = () => Utils.printHtml(Pages.feeChallan(f.id));
        tr.appendChild(document.createElement("td")).appendChild(btn);
      });
    }
  }

  function showApp() {
    document.getElementById("login-screen").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");
    document.getElementById("user-info").textContent = `${user.name} (${user.role})`;
    refresh();
  }

  function init() {
    Auth.seed().then(() => {
      const session = Auth.current();
      if (session) { user = session; currentPage = "dashboard"; showApp(); }
    });

    document.getElementById("login-form").onsubmit = async ev => {
      ev.preventDefault();
      const u = document.getElementById("login-user").value.trim();
      const p = document.getElementById("login-pass").value;
      const session = await Auth.login(u, p);
      if (!session) {
        document.getElementById("login-error").textContent = "Wrong username or password";
        return;
      }
      user = session;
      currentPage = "dashboard";
      showApp();
    };

    document.getElementById("logout-btn").onclick = () => {
      Auth.logout();
      location.reload();
    };

    document.getElementById("menu-toggle").onclick = () =>
      document.getElementById("sidebar").classList.toggle("open");
  }

  return { init, refresh, go };
})();

document.addEventListener("DOMContentLoaded", App.init);
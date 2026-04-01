const API = "http://127.0.0.1:5000";

/* =============================================
   TOAST NOTIFICATIONS
   ============================================= */
function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `
        <span>${type === "success" ? "✅" : "❌"}</span>
        <span>${message}</span>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(20px)";
        toast.style.transition = "0.3s ease";
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

/* =============================================
   LOGIN
   ============================================= */
document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const btn = e.target.querySelector("button");
    btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Signing in…`;
    btn.disabled = true;

    try {
        let res = await fetch(API + "/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: document.getElementById("email").value,
                password: document.getElementById("password").value
            })
        });

        let data = await res.json();

        if (data.success) {
            localStorage.setItem("student_id",  data.student_id);
            localStorage.setItem("student_name", data.name || "Student");
            localStorage.setItem("dept_name",    data.dept_name || "");
            showToast("Welcome back! Redirecting…");
            setTimeout(() => window.location = "dashboard.html", 800);
        } else {
            showToast("Invalid email or password", "error");
            btn.innerHTML = `<span>Sign In</span><span>→</span>`;
            btn.disabled = false;
        }
    } catch {
        showToast("Could not connect to server", "error");
        btn.innerHTML = `<span>Sign In</span><span>→</span>`;
        btn.disabled = false;
    }
});

/* =============================================
   REGISTER
   ============================================= */
document.getElementById("registerForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const btn = e.target.querySelector("button");
    btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Creating account…`;
    btn.disabled = true;

    try {
        let res = await fetch(API + "/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                name: document.getElementById("name").value,
                email: document.getElementById("email").value,
                password: document.getElementById("password").value,
                dept_id: document.getElementById("dept_id").value
            })
        });

        let data = await res.json();

        if (data.success) {
            showToast("Account created! Please sign in.");
            setTimeout(() => window.location = "login.html", 1000);
        } else {
            showToast(data.message || "Registration failed", "error");
            btn.innerHTML = `<span>Create Account</span><span>→</span>`;
            btn.disabled = false;
        }
    } catch {
        showToast("Could not connect to server", "error");
        btn.innerHTML = `<span>Create Account</span><span>→</span>`;
        btn.disabled = false;
    }
});

/* =============================================
   LOAD DEPARTMENTS (REGISTER FORM)
   ============================================= */
async function loadDepartments() {
    const sel = document.getElementById("dept_id");
    if (!sel) return;
    try {
        let res   = await fetch(API + "/departments");
        let depts = await res.json();
        if (depts.length > 0) {
            sel.innerHTML = depts.map(d =>
                `<option value="${d.dept_id}">${d.dept_name}</option>`
            ).join("");
        }
    } catch {
        // keep the fallback static options already in HTML
    }
}

/* =============================================
   LOAD COURSES (DASHBOARD)
   ============================================= */
async function loadCourses() {
    const div = document.getElementById("courses");
    if (!div) return;

    // Show student name in navbar
    const badge = document.getElementById("studentBadge");
    if (badge) {
        const name = localStorage.getItem("student_name") || "Student";
        badge.textContent = `👤 ${name}`;
    }

    try {
        let res = await fetch(API + "/courses");
        let courses = await res.json();

        // Update stat cards
        const totalEl   = document.getElementById("statTotal");
        const openEl    = document.getElementById("statOpen");
        const creditsEl = document.getElementById("statCredits");

        if (totalEl)   totalEl.textContent   = courses.length;
        if (openEl)    openEl.textContent     = courses.length;
        if (creditsEl) creditsEl.textContent  = courses.reduce((s, c) => s + (c.credits || 0), 0);

        if (courses.length === 0) {
            div.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">📭</div>
                    <p>No courses available right now.</p>
                </div>`;
            return;
        }

        div.innerHTML = "";
        courses.forEach((c, i) => {
            const registered = c.registered || 0;
            const max        = c.max_seats  || 1;
            const pct        = Math.min(Math.round((registered / max) * 100), 100);

            const card = document.createElement("div");
            card.className = "course-card";
            card.style.animationDelay = `${i * 0.07}s`;
            const facultyLine = c.faculty
                ? `<div class="course-meta-item"><span class="meta-icon">👨‍🏫</span><span>${c.faculty}</span></div>`
                : '';

            card.innerHTML = `
                <div class="course-card-header">
                    <h3>${c.course_name}</h3>
                    <span class="course-badge">${c.credits || "?"} Credits</span>
                </div>
                <div class="course-meta">
                    <div class="course-meta-item">
                        <span class="meta-icon">🪑</span>
                        <span>${c.registered || 0}/${c.max_seats} seats</span>
                    </div>
                    ${facultyLine}
                </div>
                <div class="seats-bar-wrap">
                    <div class="seats-label">
                        <span>Enrollment</span>
                        <span>${registered}/${max}</span>
                    </div>
                    <div class="seats-bar">
                        <div class="seats-bar-fill" style="width: ${pct}%"></div>
                    </div>
                </div>
                <button class="btn-enroll" onclick="goToVerify(${c.course_id})">
                    <span>Register</span>
                    <span>→</span>
                </button>
            `;
            div.appendChild(card);
        });

    } catch {
        div.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⚠️</div>
                <p>Failed to load courses. Is the backend running?</p>
            </div>`;
    }
}

/* =============================================
   REDIRECT TO VERIFY
   ============================================= */
function goToVerify(course_id) {
    localStorage.setItem("course_id", course_id);
    window.location = "verification.html";
}

/* =============================================
   VERIFY + REGISTER
   ============================================= */
document.getElementById("verifyForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const btn = e.target.querySelector("button");
    btn.innerHTML = `<div class="spinner" style="width:18px;height:18px;border-width:2px"></div> Verifying…`;
    btn.disabled = true;

    try {
        let res = await fetch(API + "/verify_and_register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                student_id: localStorage.getItem("student_id"),
                course_id:  localStorage.getItem("course_id"),
                rollno:     document.getElementById("rollno").value,
                year:       document.getElementById("year").value,
                class:      document.getElementById("v_class").value
            })
        });

        let data = await res.json();

        if (data.success) {
            showToast("🎉 Enrolled successfully!");
            setTimeout(() => window.location = "dashboard.html", 1200);
        } else {
            showToast(data.message || "Verification failed", "error");
            btn.innerHTML = `<span>Confirm Enrollment</span><span>✓</span>`;
            btn.disabled = false;
        }
    } catch {
        showToast("Could not connect to server", "error");
        btn.innerHTML = `<span>Confirm Enrollment</span><span>✓</span>`;
        btn.disabled = false;
    }
});

/* =============================================
   LOGOUT
   ============================================= */
function logout() {
    localStorage.clear();
    window.location = "login.html";
}

/* =============================================
   AUTO-INIT
   ============================================= */
if (document.getElementById("courses"))  loadCourses();
if (document.getElementById("dept_id"))  loadDepartments();
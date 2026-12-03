const API_URL = "/api/students";

let students = [];

const $ = id => document.getElementById(id);

// Show notification
function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");

    setTimeout(() => toast.classList.remove("show"), 2500);
}

// API helper
async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...options.headers
        }
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Something went wrong");
    }

    return data;
}

// Load students from MySQL through Flask
async function loadStudents() {
    try {
        students = await apiRequest(API_URL);
        renderStudents();
    } catch (error) {
        console.error("Loading students failed:", error);
        showToast(error.message);
    }
}

// Navigation
function showView(view) {
    document.querySelectorAll(".view").forEach(section => {
        section.classList.add("hidden");
    });

    $(view + "View").classList.remove("hidden");

    const titles = {
        dashboard: "Dashboard Overview",
        students: "All Students",
        add: "Student Registration"
    };

    $("pageTitle").textContent = titles[view];

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle(
            "active",
            link.dataset.view === view
        );
    });

    if (view === "dashboard" || view === "students") {
        renderStudents();
    }
}

document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();
        showView(link.dataset.view);
    });
});

$("headerAdd").addEventListener("click", () => openForm());
$("listAdd").addEventListener("click", () => openForm());
$("viewAll").addEventListener("click", () => showView("students"));

$("cancelForm").addEventListener("click", () => {
    $("studentForm").reset();
    $("studentId").value = "";
    showView("students");
});

// Open registration form
function openForm(student = null) {
    $("studentForm").reset();

    $("studentId").value = student ? student.id : "";

    $("formHeading").textContent =
        student ? "Update Student" : "Register New Student";

    $("saveButton").textContent =
        student ? "Update Student" : "Save Student";

    if (student) {
        $("name").value = student.name;
        $("email").value = student.email;
        $("phone").value = student.phone;
        $("course").value = student.course;
        $("enrollmentDate").value = student.enrollmentDate;
        $("status").value = student.status;
    } else {
        $("enrollmentDate").value =
            new Date().toISOString().split("T")[0];
    }

    showView("add");
}

// Add and update students using Flask API
$("studentForm").addEventListener("submit", async function(event) {
    event.preventDefault();

    const id = $("studentId").value;

    const student = {
        name: $("name").value.trim(),
        email: $("email").value.trim(),
        phone: $("phone").value.trim(),
        course: $("course").value,
        enrollmentDate: $("enrollmentDate").value,
        status: $("status").value
    };

    try {
        if (id) {
            await apiRequest(`${API_URL}/${id}`, {
                method: "PUT",
                body: JSON.stringify(student)
            });

            showToast("Student updated successfully!");
        } else {
            await apiRequest(API_URL, {
                method: "POST",
                body: JSON.stringify(student)
            });

            showToast("Student registered successfully!");
        }

        await loadStudents();
        showView("students");

    } catch (error) {
        console.error("Saving student failed:", error);
        showToast(error.message);
    }
});

// Render tables and dashboard
function renderStudents() {
    const tbody = $("studentsTable");
    const recent = $("recentTable");

    const search = $("searchInput").value.toLowerCase();

    const filtered = students.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.email.toLowerCase().includes(search) ||
        s.course.toLowerCase().includes(search)
    );

    tbody.innerHTML = "";

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="empty-row">
                    No students found.
                </td>
            </tr>`;
    }

    filtered.forEach(s => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(s.id)}</td>
            <td class="student-name">${escapeHTML(s.name)}</td>
            <td>${escapeHTML(s.email)}</td>
            <td>${escapeHTML(s.phone)}</td>
            <td>${escapeHTML(s.course)}</td>
            <td>
                <span class="badge ${escapeHTML(s.status.toLowerCase())}">
                    ${escapeHTML(s.status)}
                </span>
            </td>
            <td>
                <button class="action-btn"
                    data-action="edit"
                    data-id="${escapeHTML(s.id)}">Edit</button>
                <button class="action-btn delete-btn"
                    data-action="delete"
                    data-id="${escapeHTML(s.id)}">Delete</button>
            </td>`;

        tbody.appendChild(row);
    });

    // Recent students
    recent.innerHTML = "";

    [...students]
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 5)
        .forEach(s => {
            const row = document.createElement("tr");

            row.innerHTML = `
                <td class="student-name">${escapeHTML(s.name)}</td>
                <td>${escapeHTML(s.email)}</td>
                <td>${escapeHTML(s.course)}</td>
                <td>
                    <span class="badge ${escapeHTML(s.status.toLowerCase())}">
                        ${escapeHTML(s.status)}
                    </span>
                </td>`;

            recent.appendChild(row);
        });

    if (students.length === 0) {
        recent.innerHTML = `
            <tr>
                <td colspan="4" class="empty-row">
                    No students registered yet.
                </td>
            </tr>`;
    }

    updateStatistics();
}

// Prevent HTML injection
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

// Edit and delete buttons
$("studentsTable").addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const student = students.find(
        s => String(s.id) === button.dataset.id
    );

    if (!student) return;

    if (button.dataset.action === "edit") {
        openForm(student);
    }

    if (button.dataset.action === "delete") {
        if (confirm(`Are you sure you want to delete ${student.name}?`)) {
            try {
                await apiRequest(`${API_URL}/${student.id}`, {
                    method: "DELETE"
                });

                await loadStudents();
                showToast("Student deleted successfully!");

            } catch (error) {
                console.error("Deleting student failed:", error);
                showToast(error.message);
            }
        }
    }
});

// Search
$("searchInput").addEventListener("input", renderStudents);

// Statistics
function updateStatistics() {
    $("totalStudents").textContent = students.length;

    $("activeStudents").textContent =
        students.filter(s => s.status === "Active").length;

    $("totalCourses").textContent =
        new Set(students.map(s => s.course)).size;

    const now = new Date();

    $("newStudents").textContent = students.filter(s => {
        const date = new Date(s.enrollmentDate + "T00:00:00");

        return date.getMonth() === now.getMonth() &&
               date.getFullYear() === now.getFullYear();
    }).length;
}

// Initialize application
renderStudents();
showView("dashboard");
loadStudents();
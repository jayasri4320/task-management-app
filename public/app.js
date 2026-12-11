
const $ = (id) => document.getElementById(id);

let isRegister = false;
let tasks = [];

// API CONNECTION
async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || data.error || "Something went wrong");
    }

    return data;
}

// LOGIN / SIGNUP SWITCH
$("switchMode").addEventListener("click", () => {
    isRegister = !isRegister;

    $("name").classList.toggle("hidden", !isRegister);
    $("name").required = isRegister;

    $("authTitle").textContent =
        isRegister ? "Create Account" : "Login";

    $("authButton").textContent =
        isRegister ? "Sign Up" : "Login";

    $("switchPrompt").textContent =
        isRegister
            ? "Already have an account?"
            : "Don't have an account?";

    $("switchMode").textContent =
        isRegister ? "Login" : "Sign Up";

    $("authMessage").textContent = "";
});

// REGISTER AND LOGIN
$("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();

    const body = {
        email: $("email").value,
        password: $("password").value
    };

    if (isRegister) {
        body.name = $("name").value;
    }

    try {
        const endpoint = isRegister
            ? "/api/register"
            : "/api/login";

        await api(endpoint, {
            method: "POST",
            body: JSON.stringify(body)
        });

        $("authForm").reset();
        await openDashboard();

    } catch (error) {
        $("authMessage").textContent = error.message;
    }
});

// OPEN DASHBOARD
async function openDashboard() {
    try {
        const data = await api("/api/me");

        $("welcomeName").textContent =
            "Welcome, " + data.name;

        $("authView").classList.add("hidden");
        $("appView").classList.remove("hidden");

        await loadTasks();

    } catch (error) {
        $("authView").classList.remove("hidden");
        $("appView").classList.add("hidden");
    }
}

// LOGOUT
$("logoutBtn").addEventListener("click", async () => {
    try {
        await api("/api/logout", {
            method: "POST"
        });

        $("appView").classList.add("hidden");
        $("authView").classList.remove("hidden");

    } catch (error) {
        alert(error.message);
    }
});

// LOAD TASKS
async function loadTasks() {
    try {
        tasks = await api("/api/tasks");
        displayTasks();
    } catch (error) {
        alert(error.message);
    }
}

// DISPLAY TASKS
function displayTasks() {

    const list = $("taskList");
    list.innerHTML = "";

    // DASHBOARD COUNTS
    $("totalCount").textContent = tasks.length;

    $("progressCount").textContent =
        tasks.filter(t => t.status === "In Progress").length;

    $("completedCount").textContent =
        tasks.filter(t => t.status === "Completed").length;

    // GET FILTER VALUES
    const statusFilter = $("filter").value;
const priorityFilter = $("priorityFilter").value;
const dateFilter = $("dateFilter").value;

const searchText = $("searchInput").value
    .trim()
    .toLowerCase();
    // APPLY ALL THREE FILTERS
    const filteredTasks = tasks.filter(task => {

    const matchesStatus =
        statusFilter === "All" ||
        task.status === statusFilter;

    const matchesPriority =
        priorityFilter === "All" ||
        (task.priority || "Medium") === priorityFilter;

    const matchesSearch =
        task.title.toLowerCase().includes(searchText);

    const matchesDate =
        dateFilter === "" ||
        task.due_date === dateFilter;

    return (
        matchesStatus &&
        matchesPriority &&
        matchesSearch &&
        matchesDate
    );
});

    // EMPTY STATES
    const emptyMessage = $("emptyState");

if (tasks.length > 0) {
    emptyMessage.style.display = "none";
} else {
    emptyMessage.style.display = "block";
}

    // DISPLAY FILTERED TASKS
    filteredTasks.forEach(task => {

        const item = document.createElement("div");
        item.className = "task-item";

        const title = document.createElement("h3");
        title.textContent = task.title;

        const description = document.createElement("p");
        description.textContent =
            task.description || "No description";

        const dueDate = document.createElement("p");
        dueDate.textContent =
            task.due_date
                ? "Due Date: " + task.due_date
                : "No due date";

        const status = document.createElement("span");
        status.className = "status";
        status.textContent = "Status: " + task.status;

        // PRIORITY BADGE
        const priorityValue = task.priority || "Medium";

        const priority = document.createElement("span");
        priority.className =
            "priority priority-" + priorityValue.toLowerCase();

        priority.textContent =
            "Priority: " + priorityValue;

        // EDIT BUTTON
        const editBtn = document.createElement("button");
        editBtn.textContent = "Edit";
        editBtn.className = "edit-btn";

        editBtn.addEventListener("click", () => {
            openTaskModal(task);
        });

        // DELETE BUTTON
        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete";
        deleteBtn.className = "delete-btn";

        deleteBtn.addEventListener("click", () => {
            deleteTask(task.id);
        });

        // TASK CARD HEADER
        const cardHeader = document.createElement("div");
        cardHeader.className = "task-card-header";

        cardHeader.append(title, priority);

        // TASK DETAILS
        const details = document.createElement("div");
        details.className = "task-details";

        details.append(status, dueDate);

        // TASK ACTIONS
        const actions = document.createElement("div");
        actions.className = "task-actions";

        actions.append(editBtn, deleteBtn);

        item.classList.add("task-card");

        item.append(
            cardHeader,
            description,
            details,
            actions
        );

        list.appendChild(item);
    });
}

// STATUS FILTER
$("filter").addEventListener("change", displayTasks);

$("searchInput").addEventListener("input", displayTasks);

$("priorityFilter").addEventListener("change", displayTasks);

$("dateFilter").addEventListener("change", displayTasks);

// CLEAR ALL FILTERS
$("clearFilters").addEventListener("click", () => {

    $("filter").value = "All";
    $("searchInput").value = "";
    $("priorityFilter").value = "All";
    $("dateFilter").value = "";

    displayTasks();
});

// OPEN TASK FORM
function openTaskModal(task = null) {

    $("taskForm").reset();

    $("taskId").value = task ? task.id : "";

    $("modalTitle").textContent =
        task ? "Edit Task" : "Add Task";

    $("taskTitle").value =
        task ? task.title : "";

    $("taskDescription").value =
        task ? task.description || "" : "";

    $("taskDueDate").value =
        task ? task.due_date || "" : "";

    $("taskStatus").value =
        task ? task.status : "Pending";

    $("taskPriority").value =
        task ? task.priority || "Medium" : "Medium";

    $("taskMessage").textContent = "";

    $("taskModal").classList.remove("hidden");
}

// CLOSE TASK FORM
function closeTaskModal() {
    $("taskModal").classList.add("hidden");
}

$("newTaskBtn").addEventListener("click", () => {
    openTaskModal();
});

$("closeModal").addEventListener("click", closeTaskModal);

// CREATE AND UPDATE TASK
$("taskForm").addEventListener("submit", async (e) => {

    e.preventDefault();

    const id = $("taskId").value;

    const task = {
        title: $("taskTitle").value,
        description: $("taskDescription").value,
        due_date: $("taskDueDate").value,
        status: $("taskStatus").value,
        priority: $("taskPriority").value
    };

    try {

        const endpoint = id
            ? `/api/tasks/${id}`
            : "/api/tasks";

        const method = id ? "PUT" : "POST";

        await api(endpoint, {
            method: method,
            body: JSON.stringify(task)
        });

        closeTaskModal();

        await loadTasks();

    } catch (error) {
        $("taskMessage").textContent = error.message;
    }
});

// DELETE TASK
async function deleteTask(id) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this task?"
    );

    if (!confirmDelete) return;

    try {

        await api(`/api/tasks/${id}`, {
            method: "DELETE"
        });

        await loadTasks();

    } catch (error) {
        alert(error.message);
    }
}

// CHECK LOGIN WHEN PAGE LOADS
openDashboard();

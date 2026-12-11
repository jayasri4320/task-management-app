
const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const path = require("path");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
    session({
        secret: process.env.SESSION_SECRET || "task-manager-secret-change-me",
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            sameSite: "lax",
            maxAge: 24 * 60 * 60 * 1000
        }
    })
);

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// Authentication middleware
function authenticate(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({
            message: "Please login first"
        });
    }

    next();
}

// Allowed task priorities
const allowedPriorities = ["High", "Medium", "Low"];

// REGISTER
app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const existingUser = db.prepare(
            "SELECT id FROM users WHERE email = ?"
        ).get(email);

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const result = db.prepare(`
            INSERT INTO users (name, email, password)
            VALUES (?, ?, ?)
        `).run(name, email, hashedPassword);

        req.session.userId = result.lastInsertRowid;

        res.json({
            message: "Registration successful",
            name: name
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Registration failed"
        });
    }
});

// LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = db.prepare(
            "SELECT * FROM users WHERE email = ?"
        ).get(email);

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        req.session.userId = user.id;

        res.json({
            message: "Login successful",
            name: user.name
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Login failed"
        });
    }
});

// LOGOUT
app.post("/api/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            return res.status(500).json({
                message: "Logout failed"
            });
        }

        res.clearCookie("connect.sid");

        res.json({
            message: "Logout successful"
        });
    });
});

// CHECK LOGGED-IN USER
app.get("/api/me", authenticate, (req, res) => {
    const user = db.prepare(
        "SELECT id, name, email FROM users WHERE id = ?"
    ).get(req.session.userId);

    if (!user) {
        return res.status(404).json({
            message: "User not found"
        });
    }

    res.json(user);
});

// GET ALL TASKS
app.get("/api/tasks", authenticate, (req, res) => {
    try {
        const tasks = db.prepare(`
            SELECT * FROM tasks
            WHERE user_id = ?
            ORDER BY id DESC
        `).all(req.session.userId);

        res.json(tasks);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to fetch tasks"
        });
    }
});

// ADD TASK
app.post("/api/tasks", authenticate, (req, res) => {
    try {
        const {
            title,
            description,
            due_date,
            status,
            priority
        } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                message: "Task title is required"
            });
        }

        const selectedPriority = priority || "Medium";

        if (!allowedPriorities.includes(selectedPriority)) {
            return res.status(400).json({
                message: "Invalid priority"
            });
        }

        const result = db.prepare(`
            INSERT INTO tasks
            (user_id, title, description, due_date, status, priority)
            VALUES (?, ?, ?, ?, ?, ?)
        `).run(
            req.session.userId,
            title.trim(),
            description || "",
            due_date || "",
            status || "Pending",
            selectedPriority
        );

        res.json({
            message: "Task added successfully",
            id: result.lastInsertRowid
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to add task"
        });
    }
});

// EDIT TASK
app.put("/api/tasks/:id", authenticate, (req, res) => {
    try {
        const {
            title,
            description,
            due_date,
            status,
            priority
        } = req.body;

        const selectedPriority = priority || "Medium";

        if (!allowedPriorities.includes(selectedPriority)) {
            return res.status(400).json({
                message: "Invalid priority"
            });
        }

        const result = db.prepare(`
            UPDATE tasks
            SET title = ?,
                description = ?,
                due_date = ?,
                status = ?,
                priority = ?
            WHERE id = ? AND user_id = ?
        `).run(
            title,
            description || "",
            due_date || "",
            status || "Pending",
            selectedPriority,
            req.params.id,
            req.session.userId
        );

        if (result.changes === 0) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.json({
            message: "Task updated successfully"
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to update task"
        });
    }
});

// DELETE TASK
app.delete("/api/tasks/:id", authenticate, (req, res) => {
    try {
        const result = db.prepare(`
            DELETE FROM tasks
            WHERE id = ? AND user_id = ?
        `).run(
            req.params.id,
            req.session.userId
        );

        if (result.changes === 0) {
            return res.status(404).json({
                message: "Task not found"
            });
        }

        res.json({
            message: "Task deleted successfully"
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Unable to delete task"
        });
    }
});

// START SERVER
app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
});

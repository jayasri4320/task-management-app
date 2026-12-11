
require("dotenv").config();

const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const bcrypt = require("bcryptjs");
const path = require("path");

const { connectDB, User, Task } = require("./database");

const app = express();
const PORT = process.env.PORT || 5000;

app.set("trust proxy", 1);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,

        store: MongoStore.create({
            mongoUrl: process.env.MONGODB_URI,
            collectionName: "sessions",
            ttl: 24 * 60 * 60
        }),

        cookie: {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            maxAge: 24 * 60 * 60 * 1000
        }
    })
);

// Serve frontend
app.use(express.static(path.join(__dirname, "public")));

// Authentication
function authenticate(req, res, next) {
    if (!req.session.userId) {
        return res.status(401).json({
            message: "Please login first"
        });
    }

    next();
}

const allowedPriorities = ["High", "Medium", "Low"];
const allowedStatuses = ["Pending", "In Progress", "Completed"];

// Convert MongoDB user to frontend format
function formatUser(user) {
    return {
        id: user._id.toString(),
        name: user.name,
        email: user.email
    };
}

// Convert MongoDB task to frontend format
function formatTask(task) {
    return {
        id: task._id.toString(),
        user_id: task.user_id.toString(),
        title: task.title,
        description: task.description,
        due_date: task.due_date,
        status: task.status,
        priority: task.priority
    };
}

// REGISTER
app.post("/api/register", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const existingUser = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            password: hashedPassword
        });

        req.session.userId = user._id.toString();

        res.json({
            message: "Registration successful",
            name: user.name
        });

    } catch (error) {
        console.error(error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        res.status(500).json({
            message: "Registration failed"
        });
    }
});

// LOGIN
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({
            email: (email || "").trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const passwordMatch = await bcrypt.compare(
            password || "",
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        req.session.userId = user._id.toString();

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
app.get("/api/me", authenticate, async (req, res) => {
    try {
        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(formatUser(user));

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to fetch user"
        });
    }
});

// GET ALL TASKS
app.get("/api/tasks", authenticate, async (req, res) => {
    try {
        const tasks = await Task.find({
            user_id: req.session.userId
        }).sort({ createdAt: -1 });

        res.json(tasks.map(formatTask));

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to fetch tasks"
        });
    }
});

// ADD TASK
app.post("/api/tasks", authenticate, async (req, res) => {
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
        const selectedStatus = status || "Pending";

        if (!allowedPriorities.includes(selectedPriority)) {
            return res.status(400).json({
                message: "Invalid priority"
            });
        }

        if (!allowedStatuses.includes(selectedStatus)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        const task = await Task.create({
            user_id: req.session.userId,
            title: title.trim(),
            description: description || "",
            due_date: due_date || "",
            status: selectedStatus,
            priority: selectedPriority
        });

        res.json({
            message: "Task added successfully",
            id: task._id.toString()
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Unable to add task"
        });
    }
});

// EDIT TASK
app.put("/api/tasks/:id", authenticate, async (req, res) => {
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
        const selectedStatus = status || "Pending";

        if (!allowedPriorities.includes(selectedPriority)) {
            return res.status(400).json({
                message: "Invalid priority"
            });
        }

        if (!allowedStatuses.includes(selectedStatus)) {
            return res.status(400).json({
                message: "Invalid status"
            });
        }

        const task = await Task.findOneAndUpdate(
            {
                _id: req.params.id,
                user_id: req.session.userId
            },
            {
                title: title.trim(),
                description: description || "",
                due_date: due_date || "",
                status: selectedStatus,
                priority: selectedPriority
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!task) {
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
app.delete("/api/tasks/:id", authenticate, async (req, res) => {
    try {
        const task = await Task.findOneAndDelete({
            _id: req.params.id,
            user_id: req.session.userId
        });

        if (!task) {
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

// START SERVER AFTER DATABASE CONNECTION
async function startServer() {
    try {
        if (!process.env.MONGODB_URI || !process.env.SESSION_SECRET) {
            throw new Error("MONGODB_URI and SESSION_SECRET must be set");
        }

        await connectDB();

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

startServer();


const Database = require("better-sqlite3");

const db = new Database("tasks.db");

// Create users table
db.prepare(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )
`).run();

// Create tasks table
db.prepare(`
    CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        due_date TEXT,
        status TEXT DEFAULT 'Pending',
        priority TEXT NOT NULL DEFAULT 'Medium',
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
`).run();

// Add priority column to existing database
try {
    db.prepare(`
        ALTER TABLE tasks
        ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium'
    `).run();

    console.log("Priority column added successfully!");
} catch (error) {
    if (!error.message.includes("duplicate column name")) {
        throw error;
    }
}

console.log("Database connected successfully!");

module.exports = db;

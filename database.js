
const mongoose = require("mongoose");

// User Schema
const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    password: {
        type: String,
        required: true
    }
});

// Task Schema
const taskSchema = new mongoose.Schema({
    user_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },
    title: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String,
        default: ""
    },
    due_date: {
        type: String,
        default: ""
    },
    status: {
        type: String,
        default: "Pending"
    },
    priority: {
        type: String,
        enum: ["High", "Medium", "Low"],
        default: "Medium"
    }
}, {
    timestamps: true
});

const User = mongoose.model("User", userSchema);
const Task = mongoose.model("Task", taskSchema);

// Connect to MongoDB
async function connectDB() {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB connected successfully!");
}

module.exports = {
    connectDB,
    User,
    Task
};

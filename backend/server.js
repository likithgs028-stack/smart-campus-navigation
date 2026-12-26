const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient } = require("mongodb");

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://jayanthsr1085_db_user:JTjgdYb9vObt8oDh@cluster0.0twcdpu.mongodb.net/smart_campus";
const DATABASE_NAME = "smart_campus";
const JWT_SECRET = process.env.JWT_SECRET || "dr_ait_secret_2026";

const client = new MongoClient(MONGO_URI);
let db;

const PERIOD_SLOTS = [
    { id: 1, start: "09:00", end: "09:55" },
    { id: 2, start: "09:55", end: "10:50" },
    { id: 3, start: "11:10", end: "12:05" },
    { id: 4, start: "12:05", end: "13:00" },
    { id: 5, start: "13:45", end: "14:40" },
    { id: 6, start: "14:40", end: "15:35" },
    { id: 7, start: "15:35", end: "16:30" }
];

// Two-period continuous lab blocks
const LAB_BLOCKS = {
    "1-2": ["09:00", "09:55"],
    "3-4": ["11:10", "12:05"],
    "5-6": ["13:45", "14:40"],
    "6-7": ["14:40", "15:35"]
};

function normalizePhone(phone = "") {
    return String(phone).replace(/[^\d+]/g, "");
}

function isValidDateKey(dateKey) {
    return typeof dateKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateKey);
}

async function seedTimetableIfEmpty() {
    const col = db.collection("timetable_config");
    const existing = await col.findOne({ _id: "active_timetable" });
    if (!existing) {
        const timetablePath = path.join(__dirname, "..", "data", "timetable.json");
        const fallbackPath = path.join(__dirname, "data", "timetable.json");
        const fileToRead = fs.existsSync(timetablePath) ? timetablePath : fallbackPath;
        const initialData = JSON.parse(fs.readFileSync(fileToRead, "utf8"));
        await col.insertOne({ _id: "active_timetable", ...initialData });
    }
}

async function ensureAdminDoc() {
    const col = db.collection("admin_config");
    let admin = await col.findOne({ _id: "timetable_admin" });
    if (!admin) {
        const passwordHash = await bcrypt.hash(process.env.ADMIN_INITIAL_PASSWORD || "DrAIT@2026", 10);
        admin = {
            _id: "timetable_admin",
            passwordHash,
            resetOtp: null,
            otpExpiresAt: null
        };
        await col.insertOne(admin);
    }
    return admin;
}

function requireAdmin(req, res, next) {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) return res.status(401).json({ status: "error", message: "Admin login required." });
    try {
        req.admin = jwt.verify(token, JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ status: "error", message: "Session expired. Please log in again." });
    }
}

client.connect().then(async () => {
    db = client.db(DATABASE_NAME);
    await seedTimetableIfEmpty();
    await ensureAdminDoc();
    console.log("MongoDB connected & timetable seeded!");
}).catch(error => {
    console.error("MongoDB connection failed:", error.message);
});

app.get("/", (req, res) => res.send("Smart Campus Navigation Backend is Running!"));
app.get("/api/health", (req, res) => res.json({ status: "success", message: "Backend is working properly" }));

// Public timetable read (used by index.html & admin.html)
app.get("/api/timetable", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const doc = await db.collection("timetable_config").findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: doc });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load timetable" });
    }
});

app.get("/api/graph", (req, res) => {
    try {
        const rootGraph = path.join(__dirname, "..", "data", "campus-graph.json");
        const localGraph = path.join(__dirname, "data", "campus-graph.json");
        const graphData = JSON.parse(fs.readFileSync(fs.existsSync(rootGraph) ? rootGraph : localGraph, "utf8"));
        res.json({ status: "success", data: graphData });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load campus graph" });
    }
});

app.get("/api/locations", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const locations = await db.collection("locations").find({}).toArray();
        res.json({ status: "success", data: locations });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to fetch locations" });
    }
});

app.get("/api/rooms", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const rooms = await db.collection("rooms").find({}).toArray();
        res.json({ status: "success", data: rooms });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to fetch rooms" });
    }
});

// Save a manually entered room into MongoDB Atlas so it appears in Select Room Number
app.post("/api/rooms", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });

        const roomNumber = String(req.body.roomNumber || "").trim();
        const type = req.body.type === "Laboratory" ? "Laboratory" : "Classroom";
        const name = String(req.body.name || "Custom Room").trim() || "Custom Room";

        if (!roomNumber) {
            return res.status(400).json({ status: "error", message: "Room number is required." });
        }

        const roomsCol = db.collection("rooms");
        const existing = await roomsCol.findOne({
            roomNumber: { $regex: `^${roomNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
            type
        });

        if (existing) {
            return res.json({ status: "success", data: existing, alreadyExists: true });
        }

        const doc = {
            roomNumber,
            type,
            name,
            createdAt: new Date()
        };
        await roomsCol.insertOne(doc);

        res.status(201).json({ status: "success", data: doc, alreadyExists: false });
    } catch (error) {
        console.error("Add room error:", error);
        res.status(500).json({ status: "error", message: "Unable to save room." });
    }
});

// Admin Login
app.post("/api/admin/login", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const admin = await ensureAdminDoc();
        const ok = await bcrypt.compare(req.body.password || "", admin.passwordHash);
        if (!ok) return res.status(401).json({ status: "error", message: "Invalid password." });

        const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "4h" });
        res.json({ status: "success", token });
    } catch (error) {
        console.error("Login error:", error);
        res.status(500).json({ status: "error", message: "Server error during login." });
    }
});

// Single-Number OTP Request (Telegram Bot API - Free)
app.post("/api/admin/request-reset", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });

        const incomingPhone = normalizePhone(req.body.phone);
        const allowedPhone = normalizePhone(process.env.ADMIN_RECOVERY_PHONE);

        if (!allowedPhone || incomingPhone !== allowedPhone) {
            return res.status(403).json({
                status: "error",
                message: "Unauthorized phone number. Only the registered recovery number can request an OTP."
            });
        }

        if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_ADMIN_CHAT_ID) {
            return res.status(500).json({
                status: "error",
                message: "TELEGRAM_BOT_TOKEN or TELEGRAM_ADMIN_CHAT_ID is missing on Render."
            });
        }

        const otp = String(Math.floor(100000 + Math.random() * 900000));
        const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);

        await ensureAdminDoc();
        await db.collection("admin_config").updateOne(
            { _id: "timetable_admin" },
            { $set: { resetOtp: otp, otpExpiresAt } }
        );

        const tgRes = await fetch(
            `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    chat_id: process.env.TELEGRAM_ADMIN_CHAT_ID,
                    text: `Dr. AIT Smart Campus Admin OTP: ${otp} (valid for 5 minutes).`
                })
            }
        );

        const tgData = await tgRes.json();
        if (!tgRes.ok || !tgData.ok) {
            console.error("Telegram OTP error:", tgData);
            return res.status(500).json({
                status: "error",
                message: tgData.description || "Failed to send Telegram OTP. Check Render logs."
            });
        }

        res.json({
            status: "success",
            message: "OTP sent to your Telegram (valid for 5 minutes)."
        });
    } catch (error) {
        console.error("OTP request error:", error);
        res.status(500).json({ status: "error", message: "Server error while sending OTP." });
    }
});

// Verify OTP & Reset Admin Password
app.post("/api/admin/reset-password", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });

        const incomingPhone = normalizePhone(req.body.phone);
        const allowedPhone = normalizePhone(process.env.ADMIN_RECOVERY_PHONE);
        const otp = String(req.body.otp || "").trim();
        const newPassword = String(req.body.newPassword || "");

        if (!allowedPhone || incomingPhone !== allowedPhone) {
            return res.status(403).json({ status: "error", message: "Unauthorized phone number." });
        }
        if (newPassword.length < 6) {
            return res.status(400).json({ status: "error", message: "Password must be at least 6 characters." });
        }

        const admin = await ensureAdminDoc();
        if (!admin.resetOtp || admin.resetOtp !== otp) {
            return res.status(400).json({ status: "error", message: "Invalid OTP." });
        }
        if (!admin.otpExpiresAt || new Date() > new Date(admin.otpExpiresAt)) {
            return res.status(400).json({ status: "error", message: "OTP expired. Request a new one." });
        }

        const passwordHash = await bcrypt.hash(newPassword, 10);
        await db.collection("admin_config").updateOne(
            { _id: "timetable_admin" },
            { $set: { passwordHash, resetOtp: null, otpExpiresAt: null } }
        );

        res.json({ status: "success", message: "Password updated! You can now log in." });
    } catch (error) {
        console.error("Reset password error:", error);
        res.status(500).json({ status: "error", message: "Server error while resetting password." });
    }
});

// Create or Modify Theory Period OR 2-Period Continuous Lab Block
app.put("/api/admin/timetable/slot", requireAdmin, async (req, res) => {
    try {
        const { section, day, slotType, periodStart, labBlock, subject, room, batches } = req.body;
        const col = db.collection("timetable_config");
        const doc = await col.findOne({ _id: "active_timetable" });
        const secSchedule = doc.sections[section].schedule[day] || (doc.sections[section].schedule[day] = {});

        if (slotType === "theory") {
            const slot = PERIOD_SLOTS.find(p => p.start === periodStart);
            if (!slot) return res.status(400).json({ status: "error", message: "Invalid period start time." });
            secSchedule[slot.start] = { type: "theory", subject, room };
        } else {
            const pair = LAB_BLOCKS[labBlock];
            if (!pair) return res.status(400).json({ status: "error", message: "Lab block must be 1-2, 3-4, 5-6, or 6-7." });
            pair.forEach(startTime => {
                secSchedule[startTime] = { type: "lab", batches };
            });
        }

        await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } });
        const updated = await col.findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: updated });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

// Delete Theory Period OR Both Periods of a Lab Block
app.delete("/api/admin/timetable/slot", requireAdmin, async (req, res) => {
    try {
        const { section, day, startTime, labBlock } = req.body;
        const col = db.collection("timetable_config");
        const doc = await col.findOne({ _id: "active_timetable" });
        const secSchedule = doc.sections[section]?.schedule?.[day];

        if (secSchedule) {
            if (labBlock && LAB_BLOCKS[labBlock]) {
                LAB_BLOCKS[labBlock].forEach(t => delete secSchedule[t]);
            } else if (startTime) {
                delete secSchedule[startTime];
            }
            await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } });
        }

        const updated = await col.findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: updated });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

// Create or Modify Date-Specific (YYYY-MM-DD) OR Week-Number (1-5) Timetable Override
app.put("/api/admin/timetable/override", requireAdmin, async (req, res) => {
    try {
        const {
            section,
            overrideType = "date",
            dateKey,
            weekNumber,
            day,
            slotType,
            periodStart,
            labBlock,
            subject,
            room,
            batches,
            freeSlot
        } = req.body;

        const col = db.collection("timetable_config");
        const doc = await col.findOne({ _id: "active_timetable" });
        const secDoc = doc.sections?.[section];
        if (!secDoc) {
            return res.status(404).json({ status: "error", message: "Section not found." });
        }

        let slotPayload = null;
        if (freeSlot) {
            slotPayload = { type: "free" };
        } else if (slotType === "lab") {
            slotPayload = { type: "lab", batches: batches || {} };
        } else {
            slotPayload = { type: "theory", subject: subject || "", room: room || "" };
        }

        const periodKeys = slotType === "lab" && labBlock && LAB_BLOCKS[labBlock]
            ? LAB_BLOCKS[labBlock]
            : [periodStart];

        if (!periodKeys[0] || !PERIOD_SLOTS.some(p => p.start === periodKeys[0])) {
            return res.status(400).json({ status: "error", message: "Valid periodStart or labBlock is required." });
        }

        if (overrideType === "week") {
            const weekKey = String(weekNumber || "").trim();
            if (!["1", "2", "3", "4", "5"].includes(weekKey)) {
                return res.status(400).json({ status: "error", message: "weekNumber must be 1 to 5." });
            }
            if (!day) {
                return res.status(400).json({ status: "error", message: "day is required for week overrides." });
            }
            secDoc.weekOverridesByNumber = secDoc.weekOverridesByNumber || {};
            secDoc.weekOverridesByNumber[weekKey] = secDoc.weekOverridesByNumber[weekKey] || {};
            const dayMap = secDoc.weekOverridesByNumber[weekKey][day] || (secDoc.weekOverridesByNumber[weekKey][day] = {});
            periodKeys.forEach(startTime => {
                dayMap[startTime] = slotPayload;
            });
        } else {
            if (!isValidDateKey(dateKey)) {
                return res.status(400).json({ status: "error", message: "dateKey must be YYYY-MM-DD." });
            }
            secDoc.weekOverrides = secDoc.weekOverrides || {};
            const dateMap = secDoc.weekOverrides[dateKey] || (secDoc.weekOverrides[dateKey] = {});
            periodKeys.forEach(startTime => {
                dateMap[startTime] = slotPayload;
            });
        }

        await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } });
        const updated = await col.findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: updated });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

// Delete a Date-Specific or Week-Number Override
app.delete("/api/admin/timetable/override", requireAdmin, async (req, res) => {
    try {
        const { section, overrideType = "date", dateKey, weekNumber, day, startTime, labBlock } = req.body;
        const col = db.collection("timetable_config");
        const doc = await col.findOne({ _id: "active_timetable" });
        const secDoc = doc.sections?.[section];

        if (secDoc) {
            const periodKeys = labBlock && LAB_BLOCKS[labBlock]
                ? LAB_BLOCKS[labBlock]
                : (startTime ? [startTime] : []);

            if (overrideType === "week") {
                const weekKey = String(weekNumber || "").trim();
                const dayMap = secDoc.weekOverridesByNumber?.[weekKey]?.[day];
                if (dayMap) {
                    if (periodKeys.length) {
                        periodKeys.forEach(t => delete dayMap[t]);
                    } else {
                        delete secDoc.weekOverridesByNumber[weekKey][day];
                    }
                }
            } else if (secDoc.weekOverrides?.[dateKey]) {
                if (periodKeys.length) {
                    periodKeys.forEach(t => delete secDoc.weekOverrides[dateKey][t]);
                } else {
                    delete secDoc.weekOverrides[dateKey];
                }
            }

            await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } });
        }

        const updated = await col.findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: updated });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
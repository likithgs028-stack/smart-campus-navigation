const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { MongoClient, ObjectId } = require("mongodb");

const app = express();
app.use(cors());
app.use(express.json());

const MONGO_URI = process.env.MONGO_URI || "mongodb+srv://jayanthsr1085_db_user:JTjgdYb9vObt8oDh@cluster0.0twcdpu.mongodb.net/smart_campus";
const DATABASE_NAME = "smart_campus";
const JWT_SECRET = process.env.JWT_SECRET || "dr_ait_secret_2026";

const client = new MongoClient(MONGO_URI);
let db;

const BOOKING_WINDOW_DAYS = 14;
const MAX_BOOKINGS_PER_WINDOW = 5;

const PERIOD_SLOTS = [
    { id: 1, start: "09:00", end: "09:55" },
    { id: 2, start: "09:55", end: "10:50" },
    { id: "3", start: "11:10", end: "12:05" },
    { id: 4, start: "12:05", end: "13:00" },
    { id: 5, start: "13:45", end: "14:40" },
    { id: 6, start: "14:40", end: "15:35" },
    { id: 7, start: "15:35", end: "16:30" }
];

const LAB_BLOCKS = {
    "1-2": ["09:00", "09:55"],
    "3-4": ["11:10", "12:05"],
    "5-6": ["13:45", "14:40"],
    "6-7": ["14:40", "15:35"]
};

const TEACHER_STATUS = {
    PENDING: "pending",
    APPROVED: "approved",
    REJECTED: "rejected"
};

const DEFAULT_CAMPUS_GRAPH = {
    _id: "active_graph",
    nodes: [
        { id: "P01", lat: 12.9643249, lng: 77.5051090, isDestination: true, roadEnd: "Main Entrance Road" },
        { id: "P02", lat: 12.9642866, lng: 77.5052441, isDestination: true, roadEnd: "Entrance Junction" },
        { id: "P03", lat: 12.9626242, lng: 77.5052079, isDestination: true, roadEnd: "South Exit Road" },
        { id: "P04", lat: 12.9630176, lng: 77.5056686, isDestination: true, roadEnd: "Auditorium South Road" },
        { id: "P05", lat: 12.9650172, lng: 77.5060169, isDestination: true, roadEnd: "Indoor Stadium Road" },
        { id: "P06", lat: 12.9633035, lng: 77.5055395, isDestination: true, roadEnd: "West Campus Road" },
        { id: "P07", lat: 12.9635067, lng: 77.5054201, isDestination: true, roadEnd: "West Campus Road" },
        { id: "P08", lat: 12.9646245, lng: 77.5064914, isDestination: true, roadEnd: "Girls Hostel Road" },
        { id: "P09", lat: 12.9628748, lng: 77.5063780, isDestination: true, roadEnd: "Balachandra Layout Road" },
        { id: "P10", lat: 12.9645921, lng: 77.5054094, isDestination: true, roadEnd: "North Perimeter Road" },
        { id: "P11", lat: 12.9652894, lng: 77.5055486, isDestination: true, roadEnd: "North Perimeter Road" },
        { id: "P12", lat: 12.9633218, lng: 77.5056133, isDestination: true, roadEnd: "Auditorium Front Road" },
        { id: "P13", lat: 12.9641867, lng: 77.5062781, isDestination: true, roadEnd: "Girls Hostel Road" },
        { id: "P14", lat: 12.9642399, lng: 77.5059355, isDestination: true, roadEnd: "Girls Hostel Road" },
        { id: "P15", lat: 12.9638759, lng: 77.5069949, isDestination: true, roadEnd: "PVP Road South" },
        { id: "P16", lat: 12.9643830, lng: 77.5053689, isDestination: true, roadEnd: "Entrance Junction" },
        { id: "P17", lat: 12.9649836, lng: 77.5074067, isDestination: true, roadEnd: "PVP Road" },
        { id: "P18", lat: 12.9643481, lng: 77.5071579, isDestination: true, roadEnd: "PVP Road South" }
    ],
    edges: [
        { from: "P01", to: "P02", road: "Main Entrance Road", bidirectional: true, waypoints: [] },
        { from: "P02", to: "P16", road: "Entrance Junction", bidirectional: true, waypoints: [] },
        { from: "P16", to: "P10", road: "North Perimeter Road", bidirectional: true, waypoints: [] },
        { from: "P10", to: "P11", road: "North Perimeter Road", bidirectional: true, waypoints: [] },
        { from: "P11", to: "P05", road: "Indoor Stadium Road", bidirectional: true, waypoints: [] },
        { from: "P16", to: "P14", road: "Girls Hostel Road", bidirectional: true, waypoints: [] },
        { from: "P14", to: "P13", road: "Girls Hostel Road", bidirectional: true, waypoints: [] },
        { from: "P13", to: "P08", road: "Girls Hostel Road", bidirectional: true, waypoints: [] },
        { from: "P08", to: "P17", road: "PVP Road North", bidirectional: true, waypoints: [] },
        { from: "P17", to: "P18", road: "PVP Road", bidirectional: true, waypoints: [] },
        { from: "P18", to: "P15", road: "PVP Road South", bidirectional: true, waypoints: [] },
        { from: "P15", to: "P09", road: "Balachandra Layout Road", bidirectional: true, waypoints: [] },
        { from: "P09", to: "P04", road: "Auditorium South Road", bidirectional: true, waypoints: [] },
        { from: "P04", to: "P03", road: "South Exit Road", bidirectional: true, waypoints: [] },
        { from: "P04", to: "P12", road: "Auditorium Front Road", bidirectional: true, waypoints: [] },
        { from: "P12", to: "P06", road: "Auditorium Front Road", bidirectional: true, waypoints: [] },
        { from: "P06", to: "P07", road: "West Campus Road", bidirectional: true, waypoints: [] },
        { from: "P07", to: "P02", road: "West Campus Road", bidirectional: true, waypoints: [] }
    ]
};

function readGraphFileFallback() {
    const rootGraph = path.join(__dirname, "..", "data", "campus-graph.json");
    const localGraph = path.join(__dirname, "data", "campus-graph.json");
    const fileToRead = fs.existsSync(rootGraph) ? rootGraph : (fs.existsSync(localGraph) ? localGraph : null);
    if (!fileToRead) return null;
    try {
        const parsed = JSON.parse(fs.readFileSync(fileToRead, "utf8"));
        if (Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
            return { nodes: parsed.nodes, edges: parsed.edges || [] };
        }
    } catch {}
    return null;
}

function normalizePhone(phone = "") {
    return String(phone).replace(/[^\d+]/g, "");
}

function formatUtcIsoDate(dateObj) {
    const yyyy = dateObj.getUTCFullYear();
    const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getBookingWindowBounds() {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + (BOOKING_WINDOW_DAYS - 1)));
    return { minIso: formatUtcIsoDate(start), maxIso: formatUtcIsoDate(end) };
}

function getDayNameFromIsoDate(isoDate = "") {
    const parts = String(isoDate).split("-").map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return "";
    const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return names[d.getUTCDay()] || "";
}

async function logTeacherActivity(username, actionType, summary, meta = {}) {
    if (!db || !username) return;
    await db.collection("teacher_activity_logs").insertOne({
        teacherUsername: String(username).toLowerCase(),
        actionType,
        summary,
        meta,
        createdAt: new Date()
    });
}

async function seedTimetableIfEmpty() {
    const col = db.collection("timetable_config");
    const existing = await col.findOne({ _id: "active_timetable" });
    if (!existing || !existing.sections || Object.keys(existing.sections).length === 0) {
        const timetablePath = path.join(__dirname, "..", "data", "timetable.json");
        const fallbackPath = path.join(__dirname, "data", "timetable.json");
        const fileToRead = fs.existsSync(timetablePath) ? timetablePath : fallbackPath;
        if (fs.existsSync(fileToRead)) {
            const initialData = JSON.parse(fs.readFileSync(fileToRead, "utf8"));
            await col.updateOne(
                { _id: "active_timetable" },
                { $set: { dateOverrides: existing?.dateOverrides || {}, ...initialData } },
                { upsert: true }
            );
        } else if (!existing) {
            await col.insertOne({ _id: "active_timetable", dateOverrides: {}, sections: {} });
        }
    }
}

async function seedCampusGraphIfEmpty() {
    const col = db.collection("campus_graph");
    const existing = await col.findOne({ _id: "active_graph" });
    if (!existing || !Array.isArray(existing.nodes) || existing.nodes.length === 0) {
        const fileGraph = readGraphFileFallback();
        const payload = fileGraph
            ? { _id: "active_graph", nodes: fileGraph.nodes, edges: fileGraph.edges }
            : DEFAULT_CAMPUS_GRAPH;
        await col.updateOne({ _id: "active_graph" }, { $set: payload }, { upsert: true });
    }
}

async function runOneTimeBookingReset() {
    const markerId = "reset_bookings_2026_12_29";
    const metaCol = db.collection("system_migrations");
    const done = await metaCol.findOne({ _id: markerId });
    if (done) return;

    await db.collection("slot_bookings").deleteMany({});
    await db.collection("timetable_config").updateOne(
        { _id: "active_timetable" },
        { $set: { dateOverrides: {} } }
    );
    await metaCol.insertOne({ _id: markerId, completedAt: new Date() });
    console.log("One-time booking & dateOverrides reset completed!");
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
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.role !== "admin") return res.status(403).json({ status: "error", message: "Admin access required." });
        req.admin = decoded;
        next();
    } catch {
        return res.status(401).json({ status: "error", message: "Session expired. Please log in again." });
    }
}

function requireTeacher(req, res, next) {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) return res.status(401).json({ status: "error", message: "Teacher login required." });
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        if (decoded.role !== "teacher") return res.status(403).json({ status: "error", message: "Teacher access required." });
        req.teacher = decoded;
        next();
    } catch {
        return res.status(401).json({ status: "error", message: "Session expired. Please log in again." });
    }
}

client.connect().then(async () => {
    db = client.db(DATABASE_NAME);
    await seedTimetableIfEmpty();
    await seedCampusGraphIfEmpty();
    await ensureAdminDoc();
    await runOneTimeBookingReset();
    console.log("MongoDB connected, timetable & campus graph seeded!");
}).catch(error => {
    console.error("MongoDB connection failed:", error.message);
});

app.get("/", (req, res) => res.send("Smart Campus Navigation Backend is Running!"));
app.get("/api/health", (req, res) => res.json({ status: "success", message: "Backend is working properly" }));

app.get("/api/timetable", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const doc = await db.collection("timetable_config").findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: doc });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load timetable" });
    }
});

app.get("/api/graph", async (req, res) => {
    try {
        if (db) {
            const doc = await db.collection("campus_graph").findOne({ _id: "active_graph" });
            if (doc && Array.isArray(doc.nodes) && doc.nodes.length > 0) {
                return res.json({
                    status: "success",
                    source: "mongodb",
                    data: { nodes: doc.nodes, edges: doc.edges || [] }
                });
            }
        }
        const fileGraph = readGraphFileFallback();
        if (fileGraph) {
            return res.json({ status: "success", source: "file", data: fileGraph });
        }
        res.json({
            status: "success",
            source: "default",
            data: { nodes: DEFAULT_CAMPUS_GRAPH.nodes, edges: DEFAULT_CAMPUS_GRAPH.edges }
        });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load campus graph" });
    }
});

app.put("/api/admin/graph", requireAdmin, async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const nodes = Array.isArray(req.body.nodes) ? req.body.nodes : [];
        const edges = Array.isArray(req.body.edges) ? req.body.edges : [];
        if (!nodes.length) return res.status(400).json({ status: "error", message: "Graph nodes are required." });

        await db.collection("campus_graph").updateOne(
            { _id: "active_graph" },
            { $set: { nodes, edges, updatedAt: new Date() } },
            { upsert: true }
        );
        res.json({ status: "success", data: { nodes, edges } });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to update campus graph." });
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

app.post("/api/rooms", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const roomNumber = String(req.body.roomNumber || "").trim();
        const type = req.body.type === "Laboratory" ? "Laboratory" : "Classroom";
        const name = String(req.body.name || "Custom Room").trim() || "Custom Room";
        if (!roomNumber) return res.status(400).json({ status: "error", message: "Room number is required." });

        const roomsCol = db.collection("rooms");
        const existing = await roomsCol.findOne({
            roomNumber: { $regex: `^${roomNumber.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, $options: "i" },
            type
        });
        if (existing) return res.json({ status: "success", data: existing, alreadyExists: true });

        const doc = { roomNumber, type, name, createdAt: new Date() };
        await roomsCol.insertOne(doc);
        res.status(201).json({ status: "success", data: doc, alreadyExists: false });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to save room." });
    }
});

// =====================================
// TEACHER AUTH, PRIVATE TIMETABLE & BOOKINGS
// =====================================

app.post("/api/teacher/register", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const username = String(req.body.username || "").trim().toLowerCase();
        const password = String(req.body.password || "");
        const fullName = String(req.body.fullName || "").trim();
        const department = String(req.body.department || "CSE").trim().toUpperCase();

        if (username.length < 3 || password.length < 6) {
            return res.status(400).json({ status: "error", message: "Username (3+ chars) and password (6+ chars) required." });
        }

        const teachers = db.collection("teacher_accounts");
        const existing = await teachers.findOne({ username });
        if (existing) {
            return res.status(409).json({
                status: existing.status,
                message: existing.status === TEACHER_STATUS.PENDING
                    ? "Account request is already pending admin approval."
                    : "Username already exists."
            });
        }

        const passwordHash = await bcrypt.hash(password, 10);
        await teachers.insertOne({
            username, fullName: fullName || username, department, passwordHash,
            status: TEACHER_STATUS.PENDING, createdAt: new Date(), approvedAt: null, lastLoginAt: null
        });

        await logTeacherActivity(username, "register", `Requested lecturer account (${fullName || username} • ${department}).`);
        res.status(201).json({ status: "pending", message: "Registration submitted. Admin must accept your request before you can log in." });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to register teacher account." });
    }
});

app.post("/api/teacher/login", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const username = String(req.body.username || "").trim().toLowerCase();
        const password = String(req.body.password || "");

        const teacher = await db.collection("teacher_accounts").findOne({ username });
        if (!teacher || !(await bcrypt.compare(password, teacher.passwordHash))) {
            return res.status(401).json({ status: "error", message: "Invalid username or password." });
        }
        if (teacher.status === TEACHER_STATUS.PENDING) {
            return res.status(403).json({ status: "pending", message: "Your login request is pending admin approval." });
        }
        if (teacher.status === TEACHER_STATUS.REJECTED) {
            return res.status(403).json({ status: "rejected", message: "Your login request was rejected by admin." });
        }

        await db.collection("teacher_accounts").updateOne({ username }, { $set: { lastLoginAt: new Date(), hasLoggedIn: true } });
        await logTeacherActivity(username, "login", "Logged into Lecturer Portal.");

        const token = jwt.sign(
            { role: "teacher", id: teacher._id.toString(), username: teacher.username, department: teacher.department },
            JWT_SECRET,
            { expiresIn: "15m" }
        );
        res.json({ status: "success", token, teacher: { username: teacher.username, fullName: teacher.fullName, department: teacher.department } });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Teacher login failed." });
    }
});

app.get("/api/teacher/timetable", requireTeacher, async (req, res) => {
    try {
        const doc = await db.collection("teacher_timetables").findOne({ teacherUsername: req.teacher.username });
        res.json({ status: "success", data: doc?.slots || [] });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load lecturer timetable." });
    }
});

app.put("/api/teacher/timetable", requireTeacher, async (req, res) => {
    try {
        const slots = Array.isArray(req.body.slots) ? req.body.slots : [];
        const activityNote = String(req.body.activityNote || "Updated personal timetable.").trim();
        const actionType = String(req.body.actionType || "timetable_update").trim();

        await db.collection("teacher_timetables").updateOne(
            { teacherUsername: req.teacher.username },
            { $set: { teacherUsername: req.teacher.username, slots, updatedAt: new Date() } },
            { upsert: true }
        );
        await logTeacherActivity(req.teacher.username, actionType, activityNote, { slotCount: slots.length });
        res.json({ status: "success", data: slots });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to save lecturer timetable." });
    }
});

app.post("/api/teacher/bookings", requireTeacher, async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const {
            roomType, roomNumber, semester, section, batch, subject,
            slotType, periodStart, labBlock, bookingDate, dayName
        } = req.body;

        const cleanDate = String(bookingDate || "").trim();
        const resolvedDay = String(dayName || getDayNameFromIsoDate(cleanDate)).trim();
        const cleanRoom = String(roomNumber || "").trim().toUpperCase();
        const cleanSemester = String(semester || "").trim();
        const cleanSection = String(section || "").trim().toUpperCase();
        const cleanBatch = String(batch || "").trim().toUpperCase();
        const cleanSubject = String(subject || "").trim();
        const isLab = slotType === "lab";

        const { minIso, maxIso } = getBookingWindowBounds();
        if (!cleanRoom || !cleanSubject || !cleanDate || !resolvedDay || resolvedDay === "Sunday") {
            return res.status(400).json({ status: "error", message: "Room, subject, and a valid Monday–Saturday calendar date are required." });
        }
        if (cleanDate < minIso || cleanDate > maxIso) {
            return res.status(400).json({ status: "error", message: `Booking date must be within the 2-week window (${minIso} to ${maxIso}).` });
        }

        const validPeriodStarts = new Set(PERIOD_SLOTS.map(p => p.start));
        const requestedPeriods = Array.isArray(req.body.periods)
            ? Array.from(new Set(req.body.periods.map(String))).filter(p => validPeriodStarts.has(p))
            : [];
        const periods = isLab && LAB_BLOCKS[labBlock]
            ? LAB_BLOCKS[labBlock]
            : (requestedPeriods.length ? requestedPeriods : [periodStart].filter(p => validPeriodStarts.has(p)));

        if (!periods.length) {
            return res.status(400).json({ status: "error", message: "Select at least 1 valid period (P1–P7)." });
        }

        const bookingsCol = db.collection("slot_bookings");
        const windowCount = await bookingsCol.countDocuments({
            teacherUsername: req.teacher.username,
            status: { $nin: ["rejected", "deleted"] },
            bookingDate: { $gte: minIso, $lte: maxIso }
        });
        if (windowCount >= MAX_BOOKINGS_PER_WINDOW) {
            return res.status(409).json({ status: "error", message: `Booking limit reached (${MAX_BOOKINGS_PER_WINDOW} classes/labs per 2 weeks).` });
        }

        const tt = await db.collection("timetable_config").findOne({ _id: "active_timetable" });
        const sections = tt?.sections || {};
        const dateOverrideForDay = tt?.dateOverrides?.[cleanDate] || {};

        const dept = String(req.teacher.department || "CSE").toUpperCase();
        const sectionCandidates = new Set([
            cleanSection,
            cleanSemester && cleanSection ? `${dept}_${cleanSemester}_${cleanSection}` : ""
        ].filter(Boolean));

        for (const pStart of periods) {
            for (const secKey of Object.keys(sections)) {
                const slot = dateOverrideForDay?.[secKey]?.[pStart] || sections[secKey]?.schedule?.[resolvedDay]?.[pStart];
                if (!slot) continue;
                const isSameSection = sectionCandidates.has(String(secKey).toUpperCase());
                if (slot.type === "theory") {
                    if (String(slot.room || "").toUpperCase() === cleanRoom) {
                        return res.status(409).json({ status: "error", message: `Room ${cleanRoom} is OCCUPIED on ${cleanDate} at ${pStart} by Sec ${secKey} (${slot.subject}).` });
                    }
                    if (isSameSection) {
                        return res.status(409).json({ status: "error", message: `Sec ${secKey} already has ${slot.subject} on ${cleanDate} at ${pStart}.` });
                    }
                }
                if (slot.type === "lab") {
                    const labRooms = Object.values(slot.batches || {}).map(v => String(v).toUpperCase());
                    const batchSummary = Object.entries(slot.batches || {}).map(([b, r]) => `${b}:${r}`).join(", ");
                    if (labRooms.includes(cleanRoom) || isSameSection) {
                        return res.status(409).json({ status: "error", message: `2-Period Lab OCCUPIED on ${cleanDate} at ${pStart} in Sec ${secKey} (${batchSummary || slot.subject || "Lab"}).` });
                    }
                }
            }
            const sameDateConflict = await bookingsCol.findOne({
                status: { $nin: ["rejected", "deleted"] },
                roomNumber: cleanRoom,
                bookingDate: cleanDate,
                $or: [{ periodStart: pStart }, { periods: pStart }]
            });
            if (sameDateConflict) {
                return res.status(409).json({ status: "error", message: `Room ${cleanRoom} already has a ${sameDateConflict.status} booking on ${cleanDate} at ${pStart}.` });
            }
        }

        const doc = {
            teacherUsername: req.teacher.username,
            department: req.teacher.department,
            roomType: roomType === "Laboratory" ? "Laboratory" : "Classroom",
            roomNumber: cleanRoom,
            semester: cleanSemester,
            section: cleanSection,
            batch: cleanBatch,
            subject: cleanSubject,
            slotType: isLab ? "lab" : "theory",
            periodStart: periods[0],
            labBlock: isLab ? (labBlock || "") : "",
            periods,
            bookingDate: cleanDate,
            dayName: resolvedDay,
            days: [resolvedDay],
            weeks: [1],
            status: "pending",
            createdAt: new Date(),
            reviewedAt: null,
            reviewedBy: null,
            deletedAt: null,
            deletedReason: ""
        };

        const insertRes = await bookingsCol.insertOne(doc);
        await logTeacherActivity(
            req.teacher.username,
            "booking_request",
            `Requested ${isLab ? "lab" : "theory"} booking for ${cleanSubject} in ${cleanRoom} (Sem ${cleanSemester || "-"} / ${cleanSection || "-"}) on ${cleanDate} (${periods.join(", ")}).`
        );
        res.status(201).json({ status: "success", data: { _id: insertRes.insertedId, ...doc } });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Could not submit booking request." });
    }
});

app.get("/api/teacher/bookings", requireTeacher, async (req, res) => {
    try {
        const rows = await db.collection("slot_bookings")
            .find({ teacherUsername: req.teacher.username })
            .sort({ createdAt: -1 })
            .toArray();
        res.json({ status: "success", data: rows });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load bookings." });
    }
});

// =====================================
// ADMIN AUTH, OTP & MANAGEMENT
// =====================================

app.post("/api/admin/login", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const admin = await ensureAdminDoc();
        const ok = await bcrypt.compare(req.body.password || "", admin.passwordHash);
        if (!ok) return res.status(401).json({ status: "error", message: "Invalid password." });
        const token = jwt.sign({ role: "admin" }, JWT_SECRET, { expiresIn: "4h" });
        res.json({ status: "success", token });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Server error during login." });
    }
});

app.post("/api/admin/request-reset", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const incomingPhone = normalizePhone(req.body.phone);
        const allowedPhone = normalizePhone(process.env.ADMIN_RECOVERY_PHONE);
        if (!allowedPhone || incomingPhone !== allowedPhone) return res.status(403).json({ status: "error", message: "Unauthorized phone number." });
        if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_ADMIN_CHAT_ID) return res.status(500).json({ status: "error", message: "Telegram config missing on Render." });
        const otp = String(Math.floor(100000 + Math.random() * 900000));
        const otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
        await ensureAdminDoc();
        await db.collection("admin_config").updateOne({ _id: "timetable_admin" }, { $set: { resetOtp: otp, otpExpiresAt } });
        const tgRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ chat_id: process.env.TELEGRAM_ADMIN_CHAT_ID, text: `Dr. AIT Smart Campus Admin OTP: ${otp} (valid for 5 minutes).` })
        });
        const tgData = await tgRes.json();
        if (!tgRes.ok || !tgData.ok) return res.status(500).json({ status: "error", message: tgData.description || "Telegram OTP failed." });
        res.json({ status: "success", message: "OTP sent to your Telegram (valid for 5 minutes)." });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Server error while sending OTP." });
    }
});

app.post("/api/admin/reset-password", async (req, res) => {
    try {
        if (!db) return res.status(503).json({ status: "error", message: "Database connecting..." });
        const incomingPhone = normalizePhone(req.body.phone);
        const allowedPhone = normalizePhone(process.env.ADMIN_RECOVERY_PHONE);
        const otp = String(req.body.otp || "").trim();
        const newPassword = String(req.body.newPassword || "");
        if (!allowedPhone || incomingPhone !== allowedPhone) return res.status(403).json({ status: "error", message: "Unauthorized phone number." });
        if (newPassword.length < 6) return res.status(400).json({ status: "error", message: "Password must be at least 6 characters." });
        const admin = await ensureAdminDoc();
        if (!admin.resetOtp || admin.resetOtp !== otp) return res.status(400).json({ status: "error", message: "Invalid OTP." });
        if (!admin.otpExpiresAt || new Date() > new Date(admin.otpExpiresAt)) return res.status(400).json({ status: "error", message: "OTP expired." });
        const passwordHash = await bcrypt.hash(newPassword, 10);
        await db.collection("admin_config").updateOne({ _id: "timetable_admin" }, { $set: { passwordHash, resetOtp: null, otpExpiresAt: null } });
        res.json({ status: "success", message: "Password updated! You can now log in." });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Server error while resetting password." });
    }
});

app.get("/api/admin/teachers", requireAdmin, async (req, res) => {
    try {
        const rows = await db.collection("teacher_accounts")
            .find({}, { projection: { passwordHash: 0 } })
            .sort({ lastLoginAt: -1, createdAt: -1 })
            .toArray();
        res.json({ status: "success", data: rows });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load teacher accounts." });
    }
});

app.get("/api/admin/teachers/:username/details", requireAdmin, async (req, res) => {
    try {
        const username = String(req.params.username || "").toLowerCase();
        const account = await db.collection("teacher_accounts").findOne({ username }, { projection: { passwordHash: 0 } });
        if (!account) return res.status(404).json({ status: "error", message: "Lecturer not found." });

        const [ttDoc, bookings, activities] = await Promise.all([
            db.collection("teacher_timetables").findOne({ teacherUsername: username }),
            db.collection("slot_bookings").find({ teacherUsername: username }).sort({ createdAt: -1 }).toArray(),
            db.collection("teacher_activity_logs").find({ teacherUsername: username }).sort({ createdAt: -1 }).limit(100).toArray()
        ]);
        res.json({ status: "success", data: { account, timetable: ttDoc?.slots || [], bookings, activities } });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load lecturer details." });
    }
});

app.patch("/api/admin/teachers/:username", requireAdmin, async (req, res) => {
    try {
        const username = String(req.params.username || "").toLowerCase();
        const action = req.body.action;
        const col = db.collection("teacher_accounts");
        if (action === "delete") {
            await col.deleteOne({ username });
            return res.json({ status: "success", message: "Teacher request deleted." });
        }
        const status = action === "approve" ? TEACHER_STATUS.APPROVED : TEACHER_STATUS.REJECTED;
        await col.updateOne({ username }, { $set: { status, approvedAt: action === "approve" ? new Date() : null } });
        await logTeacherActivity(username, "account_review", `Admin marked login account as ${status}.`);
        res.json({ status: "success", message: `Teacher marked as ${status}.` });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to update teacher status." });
    }
});

app.post("/api/admin/teachers/:username/reset-password", requireAdmin, async (req, res) => {
    try {
        const username = String(req.params.username || "").toLowerCase();
        const newPassword = String(req.body.newPassword || "");
        if (newPassword.length < 6) return res.status(400).json({ status: "error", message: "New password must be at least 6 characters." });
        const passwordHash = await bcrypt.hash(newPassword, 10);
        const result = await db.collection("teacher_accounts").updateOne({ username }, { $set: { passwordHash, passwordUpdatedAt: new Date() } });
        if (!result.matchedCount) return res.status(404).json({ status: "error", message: "Lecturer account not found." });
        await logTeacherActivity(username, "password_reset", "Admin reset lecturer password.");
        res.json({ status: "success", message: `Password reset for @${username}.` });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to reset lecturer password." });
    }
});

app.get("/api/admin/bookings", requireAdmin, async (req, res) => {
    try {
        const rows = await db.collection("slot_bookings").find({}).sort({ createdAt: -1 }).toArray();
        res.json({ status: "success", data: rows });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to load bookings." });
    }
});

app.delete("/api/admin/bookings/:id", requireAdmin, async (req, res) => {
    try {
        const result = await db.collection("slot_bookings").deleteOne({ _id: new ObjectId(req.params.id) });
        if (!result.deletedCount) return res.status(404).json({ status: "error", message: "Booking not found." });
        res.json({ status: "success", message: "Booking record removed." });
    } catch (error) {
        res.status(400).json({ status: "error", message: "Unable to remove booking record." });
    }
});

app.patch("/api/admin/bookings/:id", requireAdmin, async (req, res) => {
    try {
        const decision = req.body.decision;
        if (!["approved", "rejected"].includes(decision)) return res.status(400).json({ status: "error", message: "Decision must be approved or rejected." });

        const bookings = db.collection("slot_bookings");
        const booking = await bookings.findOne({ _id: new ObjectId(req.params.id) });
        if (!booking) return res.status(404).json({ status: "error", message: "Booking not found." });

        await bookings.updateOne({ _id: booking._id }, { $set: { status: decision, reviewedAt: new Date(), reviewedBy: "admin" } });
        await logTeacherActivity(
            booking.teacherUsername,
            `booking_${decision}`,
            `Admin ${decision} booking for ${booking.subject} in ${booking.roomNumber} (${booking.bookingDate || (booking.days || []).join(", ")}).`
        );

        if (decision === "approved" && req.body.applyToTimetable !== false && booking.section) {
            const ttCol = db.collection("timetable_config");
            const tt = await ttCol.findOne({ _id: "active_timetable" });
            const periods = booking.slotType === "lab" && LAB_BLOCKS[booking.labBlock]
                ? LAB_BLOCKS[booking.labBlock]
                : (Array.isArray(booking.periods) && booking.periods.length ? booking.periods : [booking.periodStart].filter(Boolean));

            const sections = tt?.sections || {};
            const dept = String(booking.department || "CSE").toUpperCase();
            const sem = String(booking.semester || "");
            const sec = String(booking.section || "").toUpperCase();
            const compositeKey = sem ? `${dept}_${sem}_${sec}` : sec;
            const targetKey = sections[compositeKey] ? compositeKey : (sections[sec] ? sec : compositeKey);

            if (booking.bookingDate) {
                const dateOverrides = tt?.dateOverrides || {};
                dateOverrides[booking.bookingDate] = dateOverrides[booking.bookingDate] || {};
                dateOverrides[booking.bookingDate][targetKey] = dateOverrides[booking.bookingDate][targetKey] || {};
                const baseDay = booking.dayName || getDayNameFromIsoDate(booking.bookingDate);
                const baseSecSchedule = sections[targetKey]?.schedule?.[baseDay] || {};

                for (const pStart of periods) {
                    if (booking.slotType === "lab") {
                        const existingBatches = dateOverrides[booking.bookingDate][targetKey][pStart]?.batches || baseSecSchedule[pStart]?.batches || {};
                        const batches = booking.batch ? { ...existingBatches, [booking.batch]: booking.roomNumber } : existingBatches;
                        const existingBatchSubjects = dateOverrides[booking.bookingDate][targetKey][pStart]?.batchSubjects || baseSecSchedule[pStart]?.batchSubjects || {};
                        const batchSubjects = booking.batch && booking.subject ? { ...existingBatchSubjects, [booking.batch]: booking.subject } : existingBatchSubjects;
                        dateOverrides[booking.bookingDate][targetKey][pStart] = {
                            type: "lab", subject: booking.subject, batches, batchSubjects,
                            bookingDate: booking.bookingDate, bookedBy: booking.teacherUsername
                        };
                    } else {
                        dateOverrides[booking.bookingDate][targetKey][pStart] = {
                            type: "theory", subject: booking.subject, room: booking.roomNumber,
                            bookingDate: booking.bookingDate, bookedBy: booking.teacherUsername
                        };
                    }
                }
                await ttCol.updateOne({ _id: "active_timetable" }, { $set: { dateOverrides } });
            }
        }

        res.json({ status: "success", message: `Booking ${decision}.` });
    } catch (error) {
        res.status(500).json({ status: "error", message: "Unable to review booking." });
    }
});

app.put("/api/admin/timetable/slot", requireAdmin, async (req, res) => {
    try {
        const { section, day, slotType, periodStart, labBlock, subject, room, batches } = req.body;
        const col = db.collection("timetable_config");
        const doc = (await col.findOne({ _id: "active_timetable" })) || { _id: "active_timetable", sections: {} };
        doc.sections = doc.sections || {};
        doc.sections[section] = doc.sections[section] || { schedule: {} };
        doc.sections[section].schedule = doc.sections[section].schedule || {};
        const secSchedule = doc.sections[section].schedule[day] || (doc.sections[section].schedule[day] = {});

        if (slotType === "theory") {
            const slot = PERIOD_SLOTS.find(p => p.start === periodStart);
            if (!slot) return res.status(400).json({ status: "error", message: "Invalid period start time." });
            secSchedule[slot.start] = { type: "theory", subject, room };
        } else {
            const pair = LAB_BLOCKS[labBlock];
            if (!pair) return res.status(400).json({ status: "error", message: "Lab block must be 1-2, 3-4, 5-6, or 6-7." });
            pair.forEach(startTime => { secSchedule[startTime] = { type: "lab", batches }; });
        }

        await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } }, { upsert: true });
        const updated = await col.findOne({ _id: "active_timetable" });
        res.json({ status: "success", data: updated });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

app.delete("/api/admin/timetable/slot", requireAdmin, async (req, res) => {
    try {
        const { section, sectionShort, day, startTime, labBlock, overrideDate } = req.body;
        const col = db.collection("timetable_config");
        const doc = await col.findOne({ _id: "active_timetable" });
        if (!doc) return res.status(404).json({ status: "error", message: "Timetable not found." });

        const timesToDelete = (labBlock && LAB_BLOCKS[labBlock])
            ? LAB_BLOCKS[labBlock]
            : (startTime ? [startTime] : []);

        const candidateKeys = Array.from(new Set([section, sectionShort].filter(Boolean).map(s => String(s).toUpperCase())));
        let removedOverride = null;

        if (overrideDate) {
            const dateOverrides = doc.dateOverrides || {};
            const dayMap = dateOverrides[overrideDate];
            if (dayMap) {
                for (const k of Object.keys(dayMap)) {
                    if (!candidateKeys.includes(String(k).toUpperCase())) continue;
                    const secMap = dayMap[k];
                    if (!secMap) continue;
                    for (const t of timesToDelete) {
                        if (secMap[t]) removedOverride = { key: k, time: t, slot: secMap[t] };
                        delete secMap[t];
                    }
                    if (Object.keys(secMap).length === 0) delete dayMap[k];
                }
                if (Object.keys(dayMap).length === 0) delete dateOverrides[overrideDate];
                await col.updateOne({ _id: "active_timetable" }, { $set: { dateOverrides } });
            }

            const bookingsCol = db.collection("slot_bookings");
            const filter = {
                bookingDate: overrideDate,
                status: { $in: ["approved", "pending"] },
                $or: [{ periodStart: { $in: timesToDelete } }, { periods: { $in: timesToDelete } }]
            };
            const matchedBookings = await bookingsCol.find(filter).toArray();
            for (const b of matchedBookings) {
                const secMatch = !b.section || candidateKeys.includes(String(b.section).toUpperCase());
                if (!secMatch) continue;
                const reason = `Deleted by Admin from ${overrideDate} timetable (${b.subject || "slot"} in ${b.roomNumber || "-"}).`;
                await bookingsCol.updateOne(
                    { _id: b._id },
                    { $set: { status: "deleted", deletedAt: new Date(), deletedReason: reason } }
                );
                await logTeacherActivity(b.teacherUsername, "booking_deleted", reason);
            }
        } else {
            const secSchedule = doc.sections?.[section]?.schedule?.[day];
            if (secSchedule) {
                timesToDelete.forEach(t => delete secSchedule[t]);
                await col.updateOne({ _id: "active_timetable" }, { $set: { sections: doc.sections } });
            }
        }

        const updated = await col.findOne({ _id: "active_timetable" });
        const msg = overrideDate
            ? `Slot deleted for ${overrideDate} only${removedOverride?.slot?.bookedBy ? ` (@${removedOverride.slot.bookedBy} notified)` : ""}.`
            : "Slot deleted from opened timetable.";
        res.json({ status: "success", data: updated, message: msg });
    } catch (error) {
        res.status(400).json({ status: "error", message: error.message });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
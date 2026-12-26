const API_BASE = "https://smart-campus-backend-kul3.onrender.com/api";
const LIVE_LOCATION_VALUE = "__LIVE_LOCATION__";
const CUSTOM_ROOMS_STORAGE_KEY = "dr_ait_custom_rooms_v1";

// =====================================
// 1. HTML ELEMENTS
// =====================================

const startLocation = document.getElementById("startLocation");
const endLocation = document.getElementById("endLocation");
const navigateButton = document.getElementById("navigateButton");
const showLiveToDestRoute = document.getElementById("showLiveToDestRoute");
const result = document.getElementById("result");

const roomType = document.getElementById("roomType");
const roomSelect = document.getElementById("roomSelect");
const customRoom = document.getElementById("customRoom");
const sectionSelect = document.getElementById("sectionSelect");
const sectionLabel = document.getElementById("sectionLabel");
const batchSelect = document.getElementById("batchSelect");
const batchLabel = document.getElementById("batchLabel");

const availabilityDay = document.getElementById("availabilityDay");
const targetMonthsInput = document.getElementById("targetMonthsInput");
const weeksCountInput = document.getElementById("weeksCountInput");
const availabilityTime = document.getElementById("availabilityTime");

const checkAvailabilityButton =
    document.getElementById("checkAvailabilityButton");

const availabilityResult =
    document.getElementById("availabilityResult");


// =====================================
// 2. ORIGINAL 13 CAMPUS LOCATIONS
// =====================================

const campusLocations = [
    {
        name: "Central Library",
        lat: 12.964603,
        lng: 77.505563
    },
    {
        name: "Dr AIT Auditorium",
        lat: 12.963446,
        lng: 77.505928
    },
    {
        name: "Main Gate",
        lat: 12.964310,
        lng: 77.505188
    },
    {
        name: "Student Parking",
        lat: 12.964157,
        lng: 77.505232
    },
    {
        name: "Ambedkar Park",
        lat: 12.963021,
        lng: 77.505350
    },
    {
        name: "Ambedkar Statue",
        lat: 12.963156,
        lng: 77.505421
    },
    {
        name: "ISE Department",
        lat: 12.963763,
        lng: 77.506467
    },
    {
        name: "Mechanical Department",
        lat: 12.964046,
        lng: 77.506642
    },
    {
        name: "college Canteen",
        lat: 12.964419,
        lng: 77.505241
    },
    {
        name: "Boys Hostel",
        lat: 12.966004,
        lng: 77.505694
    },
    {
        name: "Indoor Stadium",
        lat: 12.964938,
        lng: 77.506016
    },
    {
        name: "College Ground",
        lat: 12.965528,
        lng: 77.506354
    },
    {
        name: "CSE Department",
        lat: 12.963209,
        lng: 77.506152
    }
];

// =====================================
// 3. DATABASE DATA
// =====================================

let databaseLocations = [];
let allRooms = [];
let timetableData = null;

const locationMarkers = new Map();
let campusGraph = null;
let currentRouteLine = null;
let liveRouteLine = null;
let lastRouteSummaryHtml = "";
let activeDestinationName = "";
let latestUserCoords = null;

// =====================================
// 4. HTML SECURITY
// =====================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function(char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}


// =====================================
// 5. CREATE CAMPUS MAP
// =====================================

const map = L.map("map").setView(
    [12.9646, 77.505563],
    17
);

const routePane = map.createPane("routePane");
routePane.style.zIndex = 450;

L.tileLayer(
    "https://tile.openstreetmap.de/{z}/{x}/{y}.png",
    {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19
    }
).addTo(map);


// =====================================
// 6. COLLEGE MARKER
// =====================================

const campusMarker = L.marker([
    12.9646,
    77.50659
]).addTo(map);

campusMarker.bindPopup(
    "<b>Dr. Ambedkar Institute of Technology</b>"
);


// =====================================
// 7. ADD ALL 13 MAP MARKERS
// =====================================

campusLocations.forEach(function(location) {

    const marker = L.marker([
        location.lat,
        location.lng
    ]).addTo(map);

    marker.bindPopup(`
        <b>${escapeHTML(location.name)}</b>
        <br>
        Latitude: ${location.lat}
        <br>
        Longitude: ${location.lng}
    `);

    locationMarkers.set(location.name, marker);

});


// =====================================
// 8. LOAD LOCATIONS FROM MONGODB
// =====================================

async function loadLocations() {
    try {
        const response = await fetch(`${API_BASE}/locations`);
        if (!response.ok) throw new Error("Unable to fetch locations");
        const responseData = await response.json();
        if (responseData.status !== "success") throw new Error("Locations API error");

        databaseLocations = responseData.data;

        startLocation.innerHTML = '<option value="">Select starting location</option>';
        endLocation.innerHTML = '<option value="">Select destination</option>';

        const liveOption = document.createElement("option");
        liveOption.value = LIVE_LOCATION_VALUE;
        liveOption.textContent = "📍 My Live Location";
        startLocation.appendChild(liveOption);

        databaseLocations.forEach(function(location) {
            const startOption = document.createElement("option");
            startOption.value = location.name;
            startOption.textContent = location.name;
            startLocation.appendChild(startOption);

            const endOption = document.createElement("option");
            endOption.value = location.name;
            endOption.textContent = location.name;
            endLocation.appendChild(endOption);
        });
    } catch (error) {
        console.error("Location loading error:", error);
        result.textContent = "Unable to load database locations.";
    }
}


// =====================================
// 9. LOCATION NAME TO MAP MARKER
// =====================================

function findMapLocation(databaseName) {
    const name = String(databaseName || "").toLowerCase();
    const aliases = {
        "central library": "Central Library",
        "college canteen": "college Canteen"
    };

    const resolvedName = aliases[name] || name;
    return campusLocations.find(function(location) {
        return location.name.toLowerCase() === resolvedName;
    });
}

// =====================================
// 10. A* PATHFINDING ALGORITHM
// =====================================

function heuristic(nodeA, nodeB) {
    const locA = campusLocations.find(l => l.name === nodeA);
    const locB = campusLocations.find(l => l.name === nodeB);
    if (!locA || !locB) return 0;
    return map.distance([locA.lat, locA.lng], [locB.lat, locB.lng]);
}

function runAStar(start, goal) {
    let openSet = [start];
    let cameFrom = {};
    let gScore = {};
    let fScore = {};

    for (let node in campusGraph) {
        gScore[node] = Infinity;
        fScore[node] = Infinity;
    }

    gScore[start] = 0;
    fScore[start] = heuristic(start, goal);

    while (openSet.length > 0) {
        let current = openSet[0];
        let lowestF = fScore[current];
        for (let i = 1; i < openSet.length; i++) {
            if (fScore[openSet[i]] < lowestF) {
                current = openSet[i];
                lowestF = fScore[openSet[i]];
            }
        }

        if (current === goal) {
            let path = [current];
            let totalDistance = gScore[current];

            while (cameFrom[current]) {
                current = cameFrom[current];
                path.unshift(current);
            }

            return { path, distance: totalDistance };
        }

        openSet = openSet.filter(node => node !== current);
        let neighbors = campusGraph[current] || {};

        for (let neighbor in neighbors) {
            let tentative_gScore = gScore[current] + neighbors[neighbor];

            if (tentative_gScore < gScore[neighbor]) {
                cameFrom[neighbor] = current;
                gScore[neighbor] = tentative_gScore;
                fScore[neighbor] = gScore[neighbor] + heuristic(neighbor, goal);

                if (!openSet.includes(neighbor)) {
                    openSet.push(neighbor);
                }
            }
        }
    }

    return null;
}

function buildLiveConnectorCoords(userCoords, targetLoc, distanceMeters) {
    if (distanceMeters < 3) {
        return [
            [userCoords.lat, userCoords.lng],
            [targetLoc.lat + 0.00012, targetLoc.lng + 0.00012]
        ];
    }
    return [
        [userCoords.lat, userCoords.lng],
        [targetLoc.lat, targetLoc.lng]
    ];
}

function getLiveToDestinationInfo() {
    if (!activeDestinationName) return null;
    const destLoc = findMapLocation(activeDestinationName);
    if (!destLoc) return null;

    if (showLiveToDestRoute && !showLiveToDestRoute.checked) {
        if (liveRouteLine) {
            map.removeLayer(liveRouteLine);
            liveRouteLine = null;
        }
        return { disabled: true, destName: destLoc.name };
    }

    if (!latestUserCoords) {
        return { waitingForGps: true, destName: destLoc.name };
    }

    const fromLatLng = [latestUserCoords.lat, latestUserCoords.lng];
    const toLatLng = [destLoc.lat, destLoc.lng];
    const distanceMeters = Math.round(map.distance(fromLatLng, toLatLng));
    const latlngs = buildLiveConnectorCoords(latestUserCoords, destLoc, distanceMeters);

    if (liveRouteLine) {
        liveRouteLine.setLatLngs(latlngs);
    } else {
        liveRouteLine = L.polyline(latlngs, {
            pane: "routePane",
            color: "#dc2626",
            weight: 5,
            opacity: 0.95
        }).addTo(map);
    }
    liveRouteLine.bringToFront();

    const walkMinutes = Math.max(1, Math.ceil(distanceMeters / 80));

    return {
        destName: destLoc.name,
        distanceMeters,
        walkMinutes
    };
}

function renderRouteDetails() {
    const liveInfo = getLiveToDestinationInfo();
    let liveSection = "";

    if (liveInfo) {
        if (liveInfo.disabled) {
            liveSection = `<p style="margin-bottom:0;"><strong>Live Location ➔ ${escapeHTML(liveInfo.destName)}:</strong> Hidden (toggle unchecked)</p>`;
        } else if (liveInfo.waitingForGps) {
            liveSection = `<p style="margin-bottom:0;"><strong>Live Location ➔ ${escapeHTML(liveInfo.destName)}:</strong> Tap "Show My Live Location" to draw this route.</p>`;
        } else {
            liveSection = `
                ${lastRouteSummaryHtml ? '<hr style="border:none; border-top:1px solid #cbd5e1; margin:10px 0;">' : ""}
                <p style="margin:0 0 4px 0;"><strong>Live Location ➔ ${escapeHTML(liveInfo.destName)} (Red):</strong></p>
                <p style="margin:0 0 4px 0;"><strong>Direct Distance:</strong> ${liveInfo.distanceMeters} meters</p>
                <p style="margin:0;"><strong>Estimated Walk Time:</strong> ${liveInfo.walkMinutes} minutes</p>
            `;
        }
    }

    if (lastRouteSummaryHtml || liveSection) {
        result.innerHTML = lastRouteSummaryHtml + liveSection;
    }
}

navigateButton.addEventListener("click", function() {
    const start = startLocation.value;
    const goal = endLocation.value;

    if (!start || !goal) {
        result.innerHTML = "<p>Please select both a start and destination.</p>";
        return;
    }

    if (start === LIVE_LOCATION_VALUE) {
        if (!latestUserCoords) {
            result.innerHTML = "<p>Tap 'Show My Live Location' first so your GPS coordinates are available.</p>";
            return;
        }

        const goalLoc = findMapLocation(goal);
        const resolvedGoal = goalLoc ? goalLoc.name : goal;

        const nearest = campusLocations.reduce(function(best, loc) {
            const dist = map.distance([latestUserCoords.lat, latestUserCoords.lng], [loc.lat, loc.lng]);
            return !best || dist < best.dist ? { loc, dist } : best;
        }, null);

        if (!nearest || !campusGraph?.[nearest.loc.name] || !campusGraph?.[resolvedGoal]) {
            result.innerHTML = "<p>Pathfinding data for your nearest campus node is incomplete.</p>";
            return;
        }

        if (nearest.loc.name === resolvedGoal) {
            activeDestinationName = resolvedGoal;
            drawLiveStartPathOnMap(latestUserCoords, nearest.loc, [resolvedGoal], 0);
            return;
        }

        const graphRoute = runAStar(nearest.loc.name, resolvedGoal);
        if (!graphRoute) {
            result.innerHTML = "<p>No walking route found from your live location to this destination.</p>";
            return;
        }

        activeDestinationName = resolvedGoal;
        drawLiveStartPathOnMap(latestUserCoords, nearest.loc, graphRoute.path, graphRoute.distance);
        return;
    }

    if (start === goal) {
        activeDestinationName = goal;
        lastRouteSummaryHtml = "<p>You are already at your destination!</p>";
        renderRouteDetails();
        return;
    }

    if (!campusGraph || !campusGraph[start] || !campusGraph[goal]) {
        result.innerHTML = "<p>Pathfinding data for these locations is incomplete.</p>";
        return;
    }

    const graphRoute = runAStar(start, goal);
    if (!graphRoute) {
        result.innerHTML = "<p>No walking route found between these locations.</p>";
        return;
    }

    activeDestinationName = goal;
    drawPathOnMap(graphRoute.path, graphRoute.distance);
});

if (showLiveToDestRoute) {
    showLiveToDestRoute.addEventListener("change", function() {
        renderRouteDetails();
    });
}

endLocation.addEventListener("change", function() {
    if (endLocation.value) {
        activeDestinationName = endLocation.value;
        renderRouteDetails();
        if (liveRouteLine && !currentRouteLine) {
            map.fitBounds(liveRouteLine.getBounds(), { padding: [30, 30] });
        }
    }
});

function drawLiveStartPathOnMap(userCoords, nearestNode, pathArray, graphDistance) {
    if (currentRouteLine) {
        map.removeLayer(currentRouteLine);
        currentRouteLine = null;
    }
    if (liveRouteLine) {
        map.removeLayer(liveRouteLine);
        liveRouteLine = null;
    }

    const connectorMeters = Math.round(
        map.distance([userCoords.lat, userCoords.lng], [nearestNode.lat, nearestNode.lng])
    );
    const totalMeters = connectorMeters + graphDistance;
    const liveCoords = buildLiveConnectorCoords(userCoords, nearestNode, connectorMeters);

    liveRouteLine = L.polyline(liveCoords, {
        pane: "routePane",
        color: "#dc2626",
        weight: 5,
        opacity: 0.95
    }).addTo(map);

    const latlngs = pathArray
        .map(name => findMapLocation(name))
        .filter(Boolean)
        .map(loc => [loc.lat, loc.lng]);

    const boundsLayers = [liveRouteLine];
    if (latlngs.length > 0) {
        currentRouteLine = L.polyline(latlngs, {
            pane: "routePane",
            color: "#dc2626",
            weight: 6,
            opacity: 0.95
        }).addTo(map);
        boundsLayers.push(currentRouteLine);
    }

    liveRouteLine.bringToFront();
    if (currentRouteLine) currentRouteLine.bringToFront();

    const group = L.featureGroup(boundsLayers);
    map.fitBounds(group.getBounds(), { padding: [35, 35], maxZoom: 18 });

    lastRouteSummaryHtml = `
        <h3 style="margin-top:0;">Route Found!</h3>
        <p><strong>Start:</strong> My Live Location ➔ ${escapeHTML(nearestNode.name)} (${connectorMeters} m)</p>
        <p><strong>Path:</strong> ${pathArray.map(escapeHTML).join(" ➔ ")}</p>
        <p><strong>Approximate Total Distance:</strong> ${totalMeters} meters</p>
        <p><strong>Estimated Walk Time:</strong> ${Math.max(1, Math.ceil(totalMeters / 80))} minutes</p>
    `;

    result.innerHTML = lastRouteSummaryHtml;
}

function drawPathOnMap(pathArray, distance) {
    if (currentRouteLine) {
        map.removeLayer(currentRouteLine);
    }

    let latlngs = [];
    pathArray.forEach(nodeName => {
        let loc = findMapLocation(nodeName);
        if (loc) latlngs.push([loc.lat, loc.lng]);
    });

    currentRouteLine = L.polyline(latlngs, {
        pane: "routePane",
        color: "#dc2626",
        weight: 5,
        opacity: 0.9
    }).addTo(map);

    getLiveToDestinationInfo();
    const boundsGroup = [currentRouteLine];
    if (liveRouteLine && (!showLiveToDestRoute || showLiveToDestRoute.checked)) {
        boundsGroup.push(liveRouteLine);
    }
    const group = L.featureGroup(boundsGroup);
    map.fitBounds(group.getBounds(), { padding: [30, 30] });

    lastRouteSummaryHtml = `
        <h3 style="margin-top:0;">Route Found!</h3>
        <p><strong>Selected Route (Red):</strong> ${pathArray.map(escapeHTML).join(" ➔ ")}</p>
        <p><strong>Approximate Distance:</strong> ${distance} meters</p>
        <p><strong>Estimated Walk Time:</strong> ${Math.ceil(distance / 80)} minutes</p>
    `;

    renderRouteDetails();
}

// =====================================
// 11. LOAD ROOMS FROM MONGODB
// =====================================

async function loadRooms() {
    try {
        const response = await fetch(`${API_BASE}/rooms`);
        if (!response.ok) throw new Error("Unable to fetch rooms");
        const responseData = await response.json();
        if (responseData.status !== "success") throw new Error("Rooms API error");

        allRooms = responseData.data;
        roomType.disabled = false;

        if (roomType.value) {
            populateRoomDropdown(roomType.value, roomSelect.value);
        }
    } catch (error) {
        console.error("Room loading error:", error);
        roomType.disabled = false;
        if (roomType.value) {
            populateRoomDropdown(roomType.value, roomSelect.value);
        }
        availabilityResult.innerHTML = "<p>Unable to load rooms. Check backend connection (saved custom rooms are still available).</p>";
    }
}

// =====================================
// 11.5 LOAD TIMETABLE FROM BACKEND
// =====================================

async function loadTimetable() {
    try {
        const response = await fetch(`${API_BASE}/timetable`);
        if (!response.ok) throw new Error("Unable to fetch timetable");
        const responseData = await response.json();
        if (responseData.status !== "success") throw new Error("Timetable API error");

        timetableData = responseData.data;
    } catch (error) {
        console.error("Timetable loading error:", error);
    }
}

// =====================================
// 12. UPDATE ROOM DROPDOWN + PERSIST MANUAL ROOMS
// =====================================

function loadSavedCustomRooms() {
    try {
        const raw = localStorage.getItem(CUSTOM_ROOMS_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
        console.error("Failed to read saved custom rooms:", error);
        return [];
    }
}

function saveCustomRoom(roomNumber, type) {
    const cleaned = String(roomNumber || "").trim();
    const roomKind = type === "Laboratory" ? "Laboratory" : "Classroom";
    if (!cleaned) return;

    const existing = loadSavedCustomRooms();
    const alreadyExists = existing.some(
        room => room.roomNumber.toLowerCase() === cleaned.toLowerCase() && room.type === roomKind
    );

    if (!alreadyExists) {
        existing.push({
            roomNumber: cleaned,
            name: "Custom Room",
            type: roomKind,
            isCustom: true
        });
        try {
            localStorage.setItem(CUSTOM_ROOMS_STORAGE_KEY, JSON.stringify(existing));
        } catch (error) {
            console.error("Failed to save custom room:", error);
        }
    }

    fetch(`${API_BASE}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            roomNumber: cleaned,
            type: roomKind,
            name: "Custom Room"
        })
    })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
            if (data?.status === "success" && data.data) {
                const existsInAll = allRooms.some(
                    r => r.roomNumber.toLowerCase() === cleaned.toLowerCase() && r.type === roomKind
                );
                if (!existsInAll) {
                    allRooms.push(data.data);
                }
            }
        })
        .catch(err => console.error("Backend room sync skipped:", err));
}

function getCombinedRoomsForType(selectedType) {
    const dbMatches = allRooms.filter(room => room.type === selectedType);
    const customMatches = loadSavedCustomRooms().filter(room => room.type === selectedType);

    const seen = new Set(dbMatches.map(room => room.roomNumber.toLowerCase()));
    const merged = [...dbMatches];

    customMatches.forEach(room => {
        const key = room.roomNumber.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            merged.push(room);
        }
    });

    return merged;
}

function populateRoomDropdown(selectedType, selectedRoomValue = "") {
    roomSelect.innerHTML = '<option value="">Select a room</option>';
    roomSelect.disabled = true;

    if (!selectedType) return;

    const filteredRooms = getCombinedRoomsForType(selectedType);
    if (filteredRooms.length === 0) {
        availabilityResult.innerHTML = "<p>No rooms found for this room type.</p>";
        return;
    }

    filteredRooms.forEach(room => {
        const option = document.createElement("option");
        option.value = room.roomNumber;
        option.textContent = room.isCustom
            ? `${room.roomNumber} - ${room.name} (Saved)`
            : `${room.roomNumber} - ${room.name}`;
        roomSelect.appendChild(option);
    });

    roomSelect.disabled = false;
    if (selectedRoomValue) {
        const match = Array.from(roomSelect.options).find(
            opt => opt.value.toLowerCase() === String(selectedRoomValue).toLowerCase()
        );
        if (match) {
            roomSelect.value = match.value;
        }
    }
}

function syncSectionAndBatchInputs(selectedType) {
    if (selectedType === "Classroom") {
        sectionSelect.disabled = false;
        batchSelect.value = "";
        batchSelect.disabled = true;
        if (sectionLabel) sectionLabel.textContent = "Enter Section:";
        if (batchLabel) batchLabel.textContent = "Enter Lab Batch (Disabled for Classrooms):";
    } else if (selectedType === "Laboratory") {
        batchSelect.disabled = false;
        sectionSelect.value = "";
        sectionSelect.disabled = true;
        if (sectionLabel) sectionLabel.textContent = "Enter Section (Disabled for Labs):";
        if (batchLabel) batchLabel.textContent = "Enter Lab Batch (For Labs Only):";
    } else {
        sectionSelect.disabled = false;
        batchSelect.disabled = false;
        if (sectionLabel) sectionLabel.textContent = "Enter Section:";
        if (batchLabel) batchLabel.textContent = "Enter Lab Batch (For Labs Only):";
    }
}

roomType.addEventListener("change", function() {
    const selectedType = roomType.value;
    customRoom.value = "";
    availabilityResult.innerHTML = "<p>Choose a room, day and time to continue.</p>";
    syncSectionAndBatchInputs(selectedType);

    if (selectedType === "") {
        roomSelect.innerHTML = '<option value="">Select a room</option>';
        roomSelect.disabled = true;
        return;
    }

    populateRoomDropdown(selectedType);
});

syncSectionAndBatchInputs(roomType.value);

// =====================================
// 13. CHECK ROOM AVAILABILITY (MULTI-WEEK & MULTI-MONTH)
// =====================================

const PERIOD_WINDOWS = [
    { id: 1, start: "09:00", end: "09:55" },
    { id: 2, start: "09:55", end: "10:50" },
    { id: 3, start: "11:10", end: "12:05" },
    { id: 4, start: "12:05", end: "13:00" },
    { id: 5, start: "13:45", end: "14:40" },
    { id: 6, start: "14:40", end: "15:35" },
    { id: 7, start: "15:35", end: "16:30" }
];

const DAY_INDEX_MAP = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6
};

function resolvePeriodStart(timeStr, dayStr) {
    if (timetableData?.sections) {
        for (const secKey in timetableData.sections) {
            const daySched = timetableData.sections[secKey]?.schedule?.[dayStr];
            if (daySched && daySched[timeStr]) return timeStr;
        }
    }
    const match = PERIOD_WINDOWS.find(p => timeStr >= p.start && timeStr < p.end);
    return match ? match.start : timeStr;
}

function parseTargetMonths(rawValue) {
    const now = new Date();
    const fallback = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    const parts = String(rawValue || "")
        .split(",")
        .map(s => s.trim())
        .filter(Boolean);

    const valid = parts
        .map(token => {
            const match = token.match(/^(\d{4})-(\d{1,2})$/);
            if (!match) return null;
            const year = Number(match[1]);
            const month = Number(match[2]);
            if (month < 1 || month > 12) return null;
            return {
                year,
                monthIndex: month - 1,
                label: `${year}-${String(month).padStart(2, "0")}`
            };
        })
        .filter(Boolean);

    if (valid.length > 0) return valid;

    const [fy, fm] = fallback.split("-").map(Number);
    return [{ year: fy, monthIndex: fm - 1, label: fallback }];
}

function parseWeeksMode(rawValue) {
    const cleaned = String(rawValue || "").trim().toLowerCase();
    if (!cleaned || cleaned === "1" || cleaned === "1 week") {
        return { mode: "count", count: 1, summary: "1 week" };
    }
    if (cleaned === "month" || cleaned === "full month" || cleaned === "all") {
        return { mode: "month", count: Infinity, summary: "Full selected month(s)" };
    }
    const num = Number(cleaned);
    if (Number.isFinite(num) && num >= 1) {
        const clamped = Math.min(Math.floor(num), 24);
        return { mode: "count", count: clamped, summary: `${clamped} week(s)` };
    }
    return { mode: "count", count: 1, summary: "1 week" };
}

function getOccurrencesForMonths(dayName, monthsList, weeksSpec) {
    const targetDow = DAY_INDEX_MAP[dayName];
    if (targetDow === undefined) return [];

    const rows = [];
    for (const m of monthsList) {
        const cursor = new Date(m.year, m.monthIndex, 1);
        while (cursor.getDay() !== targetDow) {
            cursor.setDate(cursor.getDate() + 1);
        }

        let weekInMonth = 1;
        while (cursor.getMonth() === m.monthIndex) {
            const yyyy = cursor.getFullYear();
            const mm = String(cursor.getMonth() + 1).padStart(2, "0");
            const dd = String(cursor.getDate()).padStart(2, "0");

            rows.push({
                monthLabel: m.label,
                weekInMonth,
                dateKey: `${yyyy}-${mm}-${dd}`,
                displayDate: cursor.toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric"
                })
            });

            if (weeksSpec.mode === "count" && rows.length >= weeksSpec.count) {
                return rows;
            }

            weekInMonth += 1;
            cursor.setDate(cursor.getDate() + 7);
        }
    }
    return rows;
}

function evaluateRoomSlotForOccurrence(selectedRoom, selectedDay, selectedTime, occurrence) {
    const sections = timetableData?.sections || {};
    const periodKey = resolvePeriodStart(selectedTime, selectedDay);

    for (const secKey in sections) {
        const sectionData = sections[secKey];
        const overrideSlot =
            sectionData?.weekOverrides?.[occurrence.dateKey]?.[periodKey] ||
            sectionData?.weekOverridesByNumber?.[String(occurrence.weekInMonth)]?.[selectedDay]?.[periodKey];
        const baseSlot = sectionData?.schedule?.[selectedDay]?.[periodKey];
        const slot = overrideSlot || baseSlot;
        const changed = Boolean(overrideSlot);

        if (!slot) continue;

        if (slot.type === "theory" && slot.room === selectedRoom) {
            return {
                occupied: true,
                changed,
                message: `Occupied by Section ${secKey} (Theory: ${slot.subject})${changed ? " • Updated" : ""}`
            };
        }
        if (slot.type === "lab" && slot.batches) {
            for (const batchKey in slot.batches) {
                if (slot.batches[batchKey] === selectedRoom) {
                    return {
                        occupied: true,
                        changed,
                        message: `Occupied by Lab Batch ${batchKey}${changed ? " • Updated" : ""}`
                    };
                }
            }
        }
    }

    return {
        occupied: false,
        changed: false,
        message: "No classes are scheduled to start at this exact time."
    };
}

checkAvailabilityButton.addEventListener("click", function() {
    const selectedType = roomType.value;
    const manualRoom = customRoom.value.trim();
    const selectedRoom = manualRoom || roomSelect.value;
    const selectedSection = selectedType === "Laboratory" ? "" : sectionSelect.value.trim().toUpperCase();
    const selectedBatch = selectedType === "Classroom" ? "" : batchSelect.value.trim().toUpperCase();
    const selectedDay = availabilityDay.value;
    const selectedTime = availabilityTime.value;

    if (selectedType === "" || selectedRoom === "" || selectedDay === "" || selectedTime === "") {
        availabilityResult.innerHTML = "<p>Please select Room Type, Room, Day, and Time.</p>";
        return;
    }

    saveCustomRoom(selectedRoom, selectedType);
    populateRoomDropdown(selectedType, selectedRoom);
    if (manualRoom) {
        customRoom.value = "";
    }

    if (!timetableData) {
        availabilityResult.innerHTML = "<p>Timetable data is still loading. Please try again in a moment.</p>";
        return;
    }

    const combinedRooms = getCombinedRoomsForType(selectedType);
    const roomDetails = combinedRooms.find(
        room => room.roomNumber.toLowerCase() === selectedRoom.toLowerCase()
    ) || allRooms.find(
        room => room.roomNumber.toLowerCase() === selectedRoom.toLowerCase()
    );

    const monthsList = parseTargetMonths(targetMonthsInput?.value);
    const weeksSpec = parseWeeksMode(weeksCountInput?.value);
    const occurrences = getOccurrencesForMonths(selectedDay, monthsList, weeksSpec);

    const evaluations = occurrences.map(occ => ({
        occ,
        evalResult: evaluateRoomSlotForOccurrence(selectedRoom, selectedDay, selectedTime, occ)
    }));

    const firstEval = evaluations[0]?.evalResult || {
        occupied: false,
        changed: false,
        message: "No classes are scheduled to start at this exact time."
    };

    const statusHtml = firstEval.occupied
        ? `<strong style="color: #dc2626; font-size: 1.3em;">OCCUPIED</strong><br><span style="color: #475569;">${escapeHTML(firstEval.message)}</span>`
        : `<strong style="color: #16a34a; font-size: 1.3em;">FREE</strong><br><span style="color: #475569;">${escapeHTML(firstEval.message)}</span>`;

    const tableRowsHtml = evaluations.map(({ occ, evalResult }) => {
        const badge = evalResult.changed
            ? `<span style="color:#b45309; font-weight:600;">Changed</span>`
            : `<span style="color:#64748b;">Standard</span>`;
        const statusText = evalResult.occupied
            ? `<span style="color:#dc2626; font-weight:600;">OCCUPIED</span>`
            : `<span style="color:#16a34a; font-weight:600;">FREE</span>`;

        return `
            <tr>
                <td style="padding:8px; border-bottom:1px solid #e2e8f0;">${escapeHTML(occ.displayDate)}</td>
                <td style="padding:8px; border-bottom:1px solid #e2e8f0;">Week ${occ.weekInMonth} (${escapeHTML(occ.monthLabel)})</td>
                <td style="padding:8px; border-bottom:1px solid #e2e8f0;">${statusText}</td>
                <td style="padding:8px; border-bottom:1px solid #e2e8f0;">${badge}</td>
                <td style="padding:8px; border-bottom:1px solid #e2e8f0;">${escapeHTML(evalResult.message)}</td>
            </tr>
        `;
    }).join("");

    const changedCount = evaluations.filter(e => e.evalResult.changed).length;

    availabilityResult.innerHTML = `
        <div style="padding: 16px; background: white; border-radius: 8px; border: 1px solid #cbd5e1; margin-bottom: 16px;">
            <h3 style="margin-top: 0;">Status (First Matched ${escapeHTML(selectedDay)})</h3>
            ${statusHtml}
        </div>
        <h3>Selection Details</h3>
        <p><strong>Room:</strong> ${escapeHTML(selectedRoom)} (${escapeHTML(roomDetails?.name || "Custom Room")})</p>
        <p><strong>Your Profile:</strong> Section ${escapeHTML(selectedSection || "None")} | Batch ${escapeHTML(selectedBatch || "None")}</p>
        <p><strong>Checked for:</strong> ${escapeHTML(selectedDay)} at ${escapeHTML(selectedTime)} • <strong>Range:</strong> ${escapeHTML(weeksSpec.summary)} across ${monthsList.map(m => escapeHTML(m.label)).join(", ")}</p>
        <p><strong>Schedule Changes Found:</strong> ${changedCount} date-specific override(s)</p>
        <div style="overflow-x:auto; margin-top:12px;">
            <table style="width:100%; border-collapse:collapse; background:white; border:1px solid #cbd5e1; font-size:0.92rem;">
                <thead>
                    <tr style="background:#f1f5f9; text-align:left;">
                        <th style="padding:8px; border-bottom:1px solid #cbd5e1;">Date</th>
                        <th style="padding:8px; border-bottom:1px solid #cbd5e1;">Week / Month</th>
                        <th style="padding:8px; border-bottom:1px solid #cbd5e1;">Status</th>
                        <th style="padding:8px; border-bottom:1px solid #cbd5e1;">Change</th>
                        <th style="padding:8px; border-bottom:1px solid #cbd5e1;">Details</th>
                    </tr>
                </thead>
                <tbody>
                    ${tableRowsHtml}
                </tbody>
            </table>
        </div>
    `;
});

// =====================================
// 13.5 LOAD CAMPUS GRAPH
// =====================================

async function loadGraph() {
    try {
        const response = await fetch(`${API_BASE}/graph`);
        const responseData = await response.json();
        if (responseData.status === "success") {
            campusGraph = responseData.data;
        }
    } catch (error) {
        console.error("Graph loading error:", error);
    }
}

// =====================================
// 14. START FRONTEND
// =====================================

loadLocations();
loadRooms();
loadTimetable();
loadGraph();

// =====================================
// 15. LIVE GPS TRACKING (BLUE DOT)
// =====================================

const locateMeBtn = document.getElementById("locateMeBtn");
let userMarker = null;
let userCircle = null;

locateMeBtn.addEventListener("click", function() {
    if (!navigator.geolocation) {
        alert("Your browser does not support GPS location.");
        return;
    }

    alert("Requesting GPS access. Please click 'Allow' on your phone.");

    navigator.geolocation.watchPosition(
        function(position) {
            const lat = position.coords.latitude;
            const lng = position.coords.longitude;
            const accuracy = position.coords.accuracy;

            latestUserCoords = { lat, lng };

            if (userMarker) {
                userMarker.setLatLng([lat, lng]);
                userCircle.setLatLng([lat, lng]);
                userCircle.setRadius(accuracy);
            } else {
                userCircle = L.circle([lat, lng], {
                    color: "#3b82f6",
                    fillColor: "#3b82f6",
                    fillOpacity: 0.2,
                    radius: accuracy,
                    weight: 1
                }).addTo(map);

                userMarker = L.circleMarker([lat, lng], {
                    color: "#ffffff",
                    fillColor: "#3b82f6",
                    fillOpacity: 1,
                    radius: 8,
                    weight: 2
                }).addTo(map);

                map.setView([lat, lng], 18);
            }

            if (startLocation.value !== LIVE_LOCATION_VALUE && activeDestinationName) {
                renderRouteDetails();
            }
        },
        function(error) {
            console.error("GPS Error:", error);
            alert("Unable to find you. Please make sure Location Services/GPS is turned on.");
        },
        {
            enableHighAccuracy: true,
            maximumAge: 0,
            timeout: 10000
        }
    );
});

// =====================================
// 16. TAB SWITCHER FUNCTION
// =====================================

function switchTab(tabId) {
    console.log("Switching to tab:", tabId);

    // Hide all tabs
    document.querySelectorAll(".tab-content").forEach(tab => {
        tab.classList.remove("active");
        tab.style.display = "none"; // Force hide
    });

    // Remove active class from all buttons
    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    // Show the selected tab
    const targetTab = document.getElementById(tabId);
    if (targetTab) {
        targetTab.classList.add("active");
        targetTab.style.display = "block"; // Force show
    } else {
        console.error("Tab not found:", tabId);
    }

    // Highlight clicked button
    if (typeof event !== "undefined" && event && event.currentTarget) {
        event.currentTarget.classList.add("active");
    }

    if (tabId === "map-section-view") {
        setTimeout(() => map.invalidateSize(), 50);
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}
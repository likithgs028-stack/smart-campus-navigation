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
const availabilityPeriod = document.getElementById("availabilityPeriod");

const checkAvailabilityButton =
    document.getElementById("checkAvailabilityButton");

const availabilityResult =
    document.getElementById("availabilityResult");

// Student Timetable Elements (Branch, Semester 1-8, Section A-Z)
const studentBranch = document.getElementById("studentBranch");
const studentSem = document.getElementById("studentSem");
const studentSection = document.getElementById("studentSection");
const loadStudentTimetableBtn = document.getElementById("loadStudentTimetableBtn");
const refreshTimetableBtn = document.getElementById("refreshTimetableBtn");
const studentTimetableResult = document.getElementById("studentTimetableResult");

if (studentSection) {
    for (let code = 65; code <= 90; code++) {
        const letter = String.fromCharCode(code);
        const opt = document.createElement("option");
        opt.value = letter;
        opt.textContent = `Section ${letter}`;
        studentSection.appendChild(opt);
    }
}

// Auto-uppercase text inputs inside Student / Availability tab only
document.querySelectorAll('#availability-section-view input[type="text"]').forEach((input) => {
    input.setAttribute("autocapitalize", "characters");
    input.addEventListener("input", () => {
        if (input.dataset.composing === "true") return;
        const start = input.selectionStart;
        const end = input.selectionEnd;
        const upper = input.value.toUpperCase();
        if (input.value !== upper) {
            input.value = upper;
            if (typeof start === "number" && typeof end === "number") {
                input.setSelectionRange(start, end);
            }
        }
    });
    input.addEventListener("compositionstart", () => {
        input.dataset.composing = "true";
    });
    input.addEventListener("compositionend", () => {
        input.dataset.composing = "false";
        input.value = input.value.toUpperCase();
    });
});


// =====================================
// 2. CAMPUS LOCATIONS
// =====================================

const FALLBACK_BUILDING_LOCATIONS = [
    { name: "College Canteen", type: "Canteen", building: "Canteen Building", latitude: 12.964419, longitude: 77.505241, description: "College food and refreshment area" },
    { name: "Ambedkar Park", type: "Park", building: "Campus Park", latitude: 12.963021, longitude: 77.50535, description: "Dr. B R Ambedkar Park" },
    { name: "Central Library", type: "Library", building: "Library Building", latitude: 12.9645810, longitude: 77.5055492, description: "Central library of the college" },
    { name: "Dr AIT Auditorium", type: "Auditorium", building: "Auditorium", latitude: 12.963446, longitude: 77.505928, description: "College auditorium" },
    { name: "Student Parking", type: "Parking", building: "Parking Area", latitude: 12.964157, longitude: 77.505232, description: "Student parking area" },
    { name: "Mechanical Department", type: "Department", building: "Mechanical Block", latitude: 12.964046, longitude: 77.506642, description: "Mechanical Engineering Department" },
    { name: "College Ground", type: "Sports Ground", building: "College Ground", latitude: 12.965528, longitude: 77.506354, description: "College sports ground" },
    { name: "ISE Department", type: "Department", building: "ISE Block", latitude: 12.963763, longitude: 77.506467, description: "Information Science and Engineering Department" },
    { name: "Ambedkar Statue", type: "Landmark", building: "Campus", latitude: 12.963156, longitude: 77.505421, description: "Dr. B R Ambedkar Statue" },
    { name: "Boys Hostel", type: "Hostel", building: "Boys Hostel", latitude: 12.966004, longitude: 77.505694, description: "Boys hostel" },
    { name: "Main Gate", type: "Entrance", building: "College Entrance", latitude: 12.96431, longitude: 77.505188, description: "Campus entrance" },
    { name: "Indoor Stadium", type: "Sports Facility", building: "Indoor Stadium", latitude: 12.964938, longitude: 77.506016, description: "Indoor sports facility" },
    { name: "CSE Department", type: "Department", building: "CSE Block", latitude: 12.963209, longitude: 77.506152, description: "Computer Science and Engineering Department" }
];

// Exact building pin overrides for landmarks whose MongoDB coordinates were offset
const BUILDING_COORD_OVERRIDES = {
    "central library": [12.9645810, 77.5055492],
    "college canteen": [12.964419, 77.505241]
};

// Road-end stop nodes
const ROAD_END_NODE_OVERRIDES = {
    "main gate": "P01",
    "college canteen": "P16",
    "central library": "P10",
    "ambedkar park": "P04",
    "ambedkar statue": "P04",
    "dr ait auditorium": "P12",
    "cse department": "P12",
    "ise department": "P12",
    "mechanical department": "P13"
};

const MAIN_TO_MECH_WAYPOINTS = [
    [12.9642830, 77.5053293],
    [12.9642213, 77.5056263],
    [12.9641576, 77.5061236]
];

const DEFAULT_CAMPUS_GRAPH = {
    nodes: [
        { id: "P01", lat: 12.9642879, lng: 77.5052401, isDestination: true, roadEnd: "Main Gate" },
        { id: "P02", lat: 12.9642866, lng: 77.5052441, isDestination: true, roadEnd: "Entrance Junction" },
        { id: "P03", lat: 12.9626242, lng: 77.5052079, isDestination: true, roadEnd: "South Exit Road" },
        { id: "P04", lat: 12.9630176, lng: 77.5056686, isDestination: true, roadEnd: "Auditorium South Road" },
        { id: "P05", lat: 12.9650172, lng: 77.5060169, isDestination: true, roadEnd: "Indoor Stadium Road" },
        { id: "P06", lat: 12.9633035, lng: 77.5055395, isDestination: true, roadEnd: "West Campus Road" },
        { id: "P07", lat: 12.9635067, lng: 77.5054201, isDestination: true, roadEnd: "West Campus Road" },
        { id: "P08", lat: 12.9646245, lng: 77.5064914, isDestination: true, roadEnd: "Girls Hostel Road" },
        { id: "P09", lat: 12.9628748, lng: 77.5063780, isDestination: true, roadEnd: "Balachandra Layout Road" },
        { id: "P10", lat: 12.9645921, lng: 77.5054094, isDestination: true, roadEnd: "Central Library Road-End" },
        { id: "P11", lat: 12.9652894, lng: 77.5055486, isDestination: true, roadEnd: "North Perimeter Road" },
        { id: "P12", lat: 12.9633218, lng: 77.5056133, isDestination: true, roadEnd: "Auditorium Front Road" },
        { id: "P13", lat: 12.9641749, lng: 77.5062241, isDestination: true, roadEnd: "Mechanical Department Road-End" },
        { id: "P14", lat: 12.9642399, lng: 77.5059355, isDestination: true, roadEnd: "Girls Hostel Road" },
        { id: "P15", lat: 12.9638759, lng: 77.5069949, isDestination: true, roadEnd: "PVP Road South" },
        { id: "P16", lat: 12.9643830, lng: 77.5053689, isDestination: true, roadEnd: "Entrance Junction" },
        { id: "P17", lat: 12.9649836, lng: 77.5074067, isDestination: true, roadEnd: "PVP Road" },
        { id: "P18", lat: 12.9643481, lng: 77.5071579, isDestination: true, roadEnd: "PVP Road South" }
    ],
    edges: [
        {
            from: "P01",
            to: "P13",
            road: "Main Gate to Mechanical Department Road",
            bidirectional: true,
            waypoints: MAIN_TO_MECH_WAYPOINTS
        },
        { from: "P01", to: "P07", road: "West Campus Road", bidirectional: true, waypoints: [] },
        { from: "P07", to: "P06", road: "West Campus Road", bidirectional: true, waypoints: [] },
        { from: "P06", to: "P04", road: "West Campus Road to South Road", bidirectional: true, waypoints: [] },
        { from: "P06", to: "P12", road: "Auditorium Front Road", bidirectional: true, waypoints: [] },
        { from: "P12", to: "P04", road: "Auditorium South Road", bidirectional: true, waypoints: [] },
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
        { from: "P04", to: "P03", road: "South Exit Road", bidirectional: true, waypoints: [] }
    ]
};

// =====================================
// 3. DATABASE DATA & ROUTE LAYERS
// =====================================

let databaseLocations = [...FALLBACK_BUILDING_LOCATIONS];
let allRooms = [];
let timetableData = null;

let rawCampusGraph = DEFAULT_CAMPUS_GRAPH;
let navGraph = null;
let currentRouteLine = null;
let startWalkLine = null;
let destinationWalkLine = null;
let destinationPinMarker = null;
let roadEndDotMarker = null;
let liveRouteLine = null;
let lastRouteSummaryHtml = "";
let activeDestinationName = "";
let latestUserCoords = null;

function ensureRequiredGraphEdges(graphPayload) {
    if (!graphPayload || !Array.isArray(graphPayload.nodes)) return graphPayload;
    const nodes = graphPayload.nodes.map(n => {
        if (n.id === "P01") {
            return { ...n, lat: 12.9642879, lng: 77.5052401 };
        }
        return n;
    });
    const nodeIds = new Set(nodes.map(n => n.id));
    let edges = Array.isArray(graphPayload.edges) ? [...graphPayload.edges] : [];

    // Upsert P01 <-> P13 with the exact traced road waypoints so Main Gate -> Mechanical stays on the road
    if (nodeIds.has("P01") && nodeIds.has("P13")) {
        edges = edges.filter(
            e => !((e.from === "P01" && e.to === "P13") || (e.from === "P13" && e.to === "P01"))
        );
        edges.unshift({
            from: "P01",
            to: "P13",
            road: "Main Gate to Mechanical Department Road",
            bidirectional: true,
            waypoints: MAIN_TO_MECH_WAYPOINTS
        });
    }

    // Guarantee direct P06 <-> P04 road edge so Ambedkar Park routes stay on the road without entering P12
    if (nodeIds.has("P06") && nodeIds.has("P04")) {
        const hasP06ToP04 = edges.some(
            e => (e.from === "P06" && e.to === "P04") || (e.from === "P04" && e.to === "P06")
        );
        if (!hasP06ToP04) {
            edges.push({
                from: "P06",
                to: "P04",
                road: "West Campus Road to South Road",
                bidirectional: true,
                waypoints: []
            });
        }
    }

    return { ...graphPayload, nodes, edges };
}

function ensureNavGraph() {
    if (navGraph) return navGraph;
    const api = window.CampusNavModule;
    if (!api || !rawCampusGraph || !Array.isArray(rawCampusGraph.nodes)) return null;
    const patchedGraph = ensureRequiredGraphEdges(rawCampusGraph);
    navGraph = api.buildCampusGraph(patchedGraph);
    return navGraph;
}

function getLocationDocByName(name) {
    const target = String(name || "").trim().toLowerCase();
    return (
        databaseLocations.find(loc => String(loc.name || "").trim().toLowerCase() === target) ||
        FALLBACK_BUILDING_LOCATIONS.find(loc => String(loc.name || "").trim().toLowerCase() === target) ||
        null
    );
}

function getBuildingLatLng(doc) {
    if (!doc) return null;
    const lower = String(doc.name || "").trim().toLowerCase();
    if (BUILDING_COORD_OVERRIDES[lower]) {
        return [...BUILDING_COORD_OVERRIDES[lower]];
    }
    const lat = Number(doc.latitude ?? doc.lat);
    const lng = Number(doc.longitude ?? doc.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return [lat, lng];
}

function buildParabolicCurve(startLatLng, endLatLng, liftRatio = 0.28, segments = 24) {
    const [lat1, lng1] = startLatLng;
    const [lat2, lng2] = endLatLng;
    const dLat = lat2 - lat1;
    const dLng = lng2 - lng1;

    let perpLat = -dLng;
    let perpLng = dLat;
    if (perpLat < 0) {
        perpLat = -perpLat;
        perpLng = -perpLng;
    }

    const ctrlLat = (lat1 + lat2) / 2 + perpLat * liftRatio;
    const ctrlLng = (lng1 + lng2) / 2 + perpLng * liftRatio;

    const points = [];
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const inv = 1 - t;
        const lat = inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2;
        const lng = inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2;
        points.push([lat, lng]);
    }
    return points;
}

function trimCoordsAtStop(coords, stopLatLng) {
    if (!Array.isArray(coords) || coords.length === 0) return [];
    if (!Array.isArray(stopLatLng)) return [...coords];

    let closestIdx = 0;
    let minDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
        const d = map.distance(coords[i], stopLatLng);
        if (d < minDist) {
            minDist = d;
            closestIdx = i;
        }
    }

    const trimmed = coords.slice(0, closestIdx + 1);
    const last = trimmed[trimmed.length - 1];
    if (!last || map.distance(last, stopLatLng) > 0.5) {
        trimmed.push([stopLatLng[0], stopLatLng[1]]);
    }
    return trimmed;
}

function clearActiveRouteLayers() {
    [currentRouteLine, startWalkLine, destinationWalkLine, destinationPinMarker, roadEndDotMarker].forEach((layer) => {
        if (layer && map.hasLayer(layer)) map.removeLayer(layer);
    });
    currentRouteLine = null;
    startWalkLine = null;
    destinationWalkLine = null;
    destinationPinMarker = null;
    roadEndDotMarker = null;
}

function placeDestinationDropPin(goalDoc, roadEndNodeId, roadEndLabel, walkMeters) {
    if (destinationPinMarker && map.hasLayer(destinationPinMarker)) {
        map.removeLayer(destinationPinMarker);
        destinationPinMarker = null;
    }
    const buildingLatLng = getBuildingLatLng(goalDoc);
    if (!buildingLatLng) return null;

    destinationPinMarker = L.marker(buildingLatLng).addTo(map);
    const subParts = [
        goalDoc.building ? `Building: ${escapeHTML(goalDoc.building)}` : "",
        goalDoc.description ? escapeHTML(goalDoc.description) : "",
        roadEndNodeId ? `Road-End Stop: ${escapeHTML(roadEndNodeId)}${roadEndLabel ? ` (${escapeHTML(roadEndLabel)})` : ""}` : "",
        walkMeters > 0 ? `Curved walk from road-end: ${walkMeters} m` : ""
    ].filter(Boolean);

    destinationPinMarker.bindPopup(`
        <b>📍 ${escapeHTML(goalDoc.name)}</b>
        ${subParts.length ? `<br>${subParts.join("<br>")}` : ""}
    `).openPopup();

    return destinationPinMarker;
}

function getRoadEndCoordForLocation(name) {
    const graph = ensureNavGraph();
    const doc = getLocationDocByName(name);
    const api = window.CampusNavModule;
    if (graph && api && doc) {
        const nodeId = resolveGraphNodeIdForLocation(name, graph, api);
        if (nodeId && graph.nodes.has(nodeId)) {
            const [lat, lng] = graph.nodes.get(nodeId);
            return { nodeId, lat, lng, roadEnd: graph.meta?.get(nodeId)?.roadEnd || "" };
        }
    }
    const bCoords = getBuildingLatLng(doc);
    return bCoords ? { nodeId: null, lat: bCoords[0], lng: bCoords[1], roadEnd: "" } : null;
}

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

const map = L.map("map").setView([12.9646, 77.505563], 17);
window.map = map;
window.campusMap = map;

const routePane = map.createPane("routePane");
routePane.style.zIndex = 450;

// Shift+Click bend picker to trace campus roads and log waypoints JSON
const pickedWaypoints = [];
const pickedWaypointMarkers = [];
let pickedWaypointsLine = null;

function clearPickedWaypoints() {
    pickedWaypoints.length = 0;
    while (pickedWaypointMarkers.length > 0) {
        const marker = pickedWaypointMarkers.pop();
        if (map.hasLayer(marker)) map.removeLayer(marker);
    }
    if (pickedWaypointsLine && map.hasLayer(pickedWaypointsLine)) {
        map.removeLayer(pickedWaypointsLine);
        pickedWaypointsLine = null;
    }
    console.log("Bend picker cleared.");
}

function undoPickedWaypoint() {
    if (pickedWaypoints.length === 0) return null;
    const removed = pickedWaypoints.pop();
    const marker = pickedWaypointMarkers.pop();
    if (marker && map.hasLayer(marker)) map.removeLayer(marker);
    if (pickedWaypointsLine) {
        if (pickedWaypoints.length >= 2) {
            pickedWaypointsLine.setLatLngs(pickedWaypoints);
        } else {
            map.removeLayer(pickedWaypointsLine);
            pickedWaypointsLine = null;
        }
    }
    console.log("Removed waypoint:", removed);
    console.log("waypoints JSON:", JSON.stringify({ waypoints: pickedWaypoints }));
    return removed;
}

window.campusBendPicker = {
    map,
    get: () => pickedWaypoints.map(pt => [...pt]),
    getJson: () => JSON.stringify({ waypoints: pickedWaypoints }, null, 2),
    undo: undoPickedWaypoint,
    clear: clearPickedWaypoints
};

map.on("click", function(e) {
    if (!e?.originalEvent?.shiftKey) return;
    const point = [
        Number(e.latlng.lat.toFixed(7)),
        Number(e.latlng.lng.toFixed(7))
    ];
    pickedWaypoints.push(point);

    const dot = L.circleMarker(point, {
        pane: "routePane",
        radius: 5,
        color: "#0f172a",
        fillColor: "#f59e0b",
        fillOpacity: 1,
        weight: 2
    }).addTo(map);
    dot.bindTooltip(`WP ${pickedWaypoints.length}: ${point[0]}, ${point[1]}`);
    pickedWaypointMarkers.push(dot);

    if (pickedWaypointsLine) {
        pickedWaypointsLine.setLatLngs(pickedWaypoints);
    } else if (pickedWaypoints.length >= 2) {
        pickedWaypointsLine = L.polyline(pickedWaypoints, {
            pane: "routePane",
            color: "#f59e0b",
            weight: 3,
            opacity: 0.9,
            dashArray: "4, 6"
        }).addTo(map);
    }

    if (pickedWaypoints.length === 1) {
        console.info("Bend picker active: Shift+Click road bends. Helpers: campusBendPicker.getJson(), campusBendPicker.undo(), campusBendPicker.clear()");
    }
    console.log(`Waypoint #${pickedWaypoints.length}:`, point);
    console.log("waypoints JSON:", JSON.stringify({ waypoints: pickedWaypoints }));
});

L.tileLayer(
    "https://tile.openstreetmap.de/{z}/{x}/{y}.png",
    { attribution: "&copy; OpenStreetMap contributors", maxZoom: 19 }
).addTo(map);


// =====================================
// 6. COLLEGE MARKER (DEFAULT PIN ON MAP)
// =====================================

const campusMarker = L.marker([12.9646, 77.50659]).addTo(map);
campusMarker.bindPopup("<b>Dr. Ambedkar Institute of Technology</b>");


// =====================================
// 7. LOAD LOCATIONS FROM MONGODB
// =====================================

function populateLocationDropdowns(locationsList) {
    startLocation.innerHTML = '<option value="">Select starting location</option>';
    endLocation.innerHTML = '<option value="">Select destination</option>';

    const liveOption = document.createElement("option");
    liveOption.value = LIVE_LOCATION_VALUE;
    liveOption.textContent = "📍 My Live Location";
    startLocation.appendChild(liveOption);

    locationsList.forEach(function(location) {
        const startOption = document.createElement("option");
        startOption.value = location.name;
        startOption.textContent = location.name;
        startLocation.appendChild(startOption);

        const endOption = document.createElement("option");
        endOption.value = location.name;
        endOption.textContent = location.name;
        endLocation.appendChild(endOption);
    });
}

populateLocationDropdowns(databaseLocations);

async function loadLocations() {
    try {
        const response = await fetch(`${API_BASE}/locations`);
        if (!response.ok) throw new Error("Unable to fetch locations");
        const responseData = await response.json();
        if (responseData.status !== "success") throw new Error("Locations API error");

        const incoming = Array.isArray(responseData.data) ? responseData.data : [];
        if (incoming.length > 0) {
            databaseLocations = incoming;
            populateLocationDropdowns(databaseLocations);
        }
    } catch (error) {
        console.error("Location loading error:", error);
    }
}


// =====================================
// 8. BUILDING TO NEAREST ROAD-END NODE RESOLUTION
// =====================================

function resolveGraphNodeIdForLocation(name, graph, api) {
    const lower = String(name || "").trim().toLowerCase();
    const overrideId = ROAD_END_NODE_OVERRIDES[lower];
    if (overrideId && graph.nodes.has(overrideId)) return overrideId;
    const doc = getLocationDocByName(name);
    if (!doc) return null;
    if (doc.nodeId && graph.nodes.has(doc.nodeId)) return doc.nodeId;
    const coords = getBuildingLatLng(doc);
    return api.resolveDestinationNode(graph, coords ? { latitude: coords[0], longitude: coords[1] } : doc);
}

function findRouteAvoidingNode(graph, api, startId, goalId, blockedNodeId) {
    if (!blockedNodeId || startId === blockedNodeId || goalId === blockedNodeId) {
        return api.findShortestRoute(graph, startId, goalId);
    }
    const filteredGraph = {
        nodes: graph.nodes,
        meta: graph.meta,
        adj: new Map()
    };
    for (const [nodeId, edges] of graph.adj.entries()) {
        if (nodeId === blockedNodeId) {
            filteredGraph.adj.set(nodeId, []);
        } else {
            filteredGraph.adj.set(nodeId, edges.filter(e => e.to !== blockedNodeId));
        }
    }
    return api.findShortestRoute(filteredGraph, startId, goalId) || api.findShortestRoute(graph, startId, goalId);
}

// =====================================
// 9. ROAD-END A* + PARABOLIC RED DOTTED ARC + DROP PIN
// =====================================

function closestPointOnPolyline(userLatLng, routeLatLngs) {
    if (!Array.isArray(routeLatLngs) || routeLatLngs.length === 0) return null;

    const lat0 = userLatLng[0];
    const cosLat = Math.cos((lat0 * Math.PI) / 180);
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * cosLat;

    const toXY = ([lat, lng]) => [
        (lng - userLatLng[1]) * metersPerDegLng,
        (lat - userLatLng[0]) * metersPerDegLat
    ];

    let bestPoint = routeLatLngs[0];
    let bestDist = map.distance(userLatLng, routeLatLngs[0]);

    for (let i = 0; i < routeLatLngs.length - 1; i++) {
        const a = routeLatLngs[i];
        const b = routeLatLngs[i + 1];
        const [ax, ay] = toXY(a);
        const [bx, by] = toXY(b);
        const dx = bx - ax;
        const dy = by - ay;
        const lenSq = dx * dx + dy * dy;

        let t = 0;
        if (lenSq > 0) {
            t = Math.max(0, Math.min(1, (-ax * dx - ay * dy) / lenSq));
        }

        const lat = a[0] + t * (b[0] - a[0]);
        const lng = a[1] + t * (b[1] - a[1]);
        const d = map.distance(userLatLng, [lat, lng]);
        if (d < bestDist) {
            bestDist = d;
            bestPoint = [lat, lng];
        }
    }

    return { point: bestPoint, distanceMeters: Math.round(bestDist) };
}

function getActiveRouteLatLngs() {
    if (!currentRouteLine) return null;
    const latlngs = currentRouteLine.getLatLngs();
    if (!Array.isArray(latlngs) || latlngs.length === 0) return null;
    const flat = Array.isArray(latlngs[0]) ? latlngs.flat() : latlngs;
    return flat.map(p => (Array.isArray(p) ? p : [p.lat, p.lng]));
}

function getLiveToDestinationInfo() {
    if (!activeDestinationName) {
        if (liveRouteLine) {
            map.removeLayer(liveRouteLine);
            liveRouteLine = null;
        }
        return null;
    }
    const destCoord = getRoadEndCoordForLocation(activeDestinationName);
    if (!destCoord) return null;

    if (showLiveToDestRoute && !showLiveToDestRoute.checked) {
        if (liveRouteLine) {
            map.removeLayer(liveRouteLine);
            liveRouteLine = null;
        }
        return { disabled: true, destName: activeDestinationName };
    }

    if (!latestUserCoords) return { waitingForGps: true, destName: activeDestinationName };

    const fromLatLng = [latestUserCoords.lat, latestUserCoords.lng];
    const routeLatLngs = getActiveRouteLatLngs();
    const nearestOnRoute = routeLatLngs ? closestPointOnPolyline(fromLatLng, routeLatLngs) : null;
    const targetLatLng = nearestOnRoute ? nearestOnRoute.point : [destCoord.lat, destCoord.lng];
    const distanceMeters = nearestOnRoute
        ? nearestOnRoute.distanceMeters
        : Math.round(map.distance(fromLatLng, targetLatLng));

    const coordsToDraw = buildParabolicCurve(fromLatLng, targetLatLng, 0.15);
    if (liveRouteLine) {
        liveRouteLine.setLatLngs(coordsToDraw);
        liveRouteLine.setStyle({
            color: "#dc2626",
            weight: 4,
            opacity: 0.92,
            dashArray: "6, 8"
        });
    } else {
        liveRouteLine = L.polyline(coordsToDraw, {
            pane: "routePane",
            color: "#dc2626",
            weight: 4,
            opacity: 0.92,
            dashArray: "6, 8"
        }).addTo(map);
    }
    liveRouteLine.bringToFront();

    return {
        destName: activeDestinationName,
        nodeId: destCoord.nodeId,
        attachedToRoute: Boolean(nearestOnRoute),
        distanceMeters,
        walkMinutes: Math.max(1, Math.ceil(distanceMeters / 80))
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
            const targetLabel = liveInfo.attachedToRoute
                ? `Nearest point on route to ${liveInfo.destName}`
                : `${liveInfo.destName}${liveInfo.nodeId ? ` (${liveInfo.nodeId})` : ""}`;
            liveSection = `
                ${lastRouteSummaryHtml ? '<hr style="border:none; border-top:1px solid #cbd5e1; margin:10px 0;">' : ""}
                <p style="margin:0 0 4px 0;"><strong>Live Location ➔ ${escapeHTML(targetLabel)} (Red):</strong></p>
                <p style="margin:0 0 4px 0;"><strong>Connector Distance:</strong> ${liveInfo.distanceMeters} meters</p>
                <p style="margin:0;"><strong>Estimated Walk Time:</strong> ${liveInfo.walkMinutes} minutes</p>
            `;
        }
    }

    if (lastRouteSummaryHtml || liveSection) {
        result.innerHTML = lastRouteSummaryHtml + liveSection;
    }
}

navigateButton.addEventListener("click", async function() {
    const start = startLocation.value;
    const goal = endLocation.value;

    if (!start || !goal) {
        result.innerHTML = "<p>Please select both a start and destination.</p>";
        return;
    }

    const graph = ensureNavGraph();
    const api = window.CampusNavModule;
    if (!graph || !api || graph.nodes.size === 0) {
        result.innerHTML = "<p>Campus road graph is still loading. Try again in a moment.</p>";
        return;
    }

    const goalDoc = getLocationDocByName(goal);
    const goalNodeId = resolveGraphNodeIdForLocation(goal, graph, api);
    if (!goalDoc || !goalNodeId) {
        result.innerHTML = "<p>Could not map destination building to its nearest campus path.</p>";
        return;
    }

    const goalLower = String(goal).trim().toLowerCase();
    const blockedNodeId = (goalLower === "ambedkar park" || goalLower === "ambedkar statue") ? "P12" : null;

    if (start === LIVE_LOCATION_VALUE) {
        if (!latestUserCoords) {
            result.innerHTML = "<p>Tap 'Show My Live Location' first so your GPS coordinates are available.</p>";
            return;
        }

        const startNodeId = api.resolveDestinationNode(graph, {
            latitude: latestUserCoords.lat,
            longitude: latestUserCoords.lng
        });
        const route = findRouteAvoidingNode(graph, api, startNodeId, goalNodeId, blockedNodeId);
        if (!route) {
            result.innerHTML = "<p>No walkable route found from your live location to this destination.</p>";
            return;
        }

        activeDestinationName = goal;
        await drawLiveStartPathOnMap(latestUserCoords, startNodeId, goalDoc, route);
        return;
    }

    if (start === goal) {
        clearActiveRouteLayers();
        activeDestinationName = goal;
        placeDestinationDropPin(goalDoc, goalNodeId, graph.meta?.get(goalNodeId)?.roadEnd || "", 0);
        lastRouteSummaryHtml = `<p>You are already at <strong>${escapeHTML(goal)}</strong> (nearest path: ${escapeHTML(goalNodeId)})!</p>`;
        renderRouteDetails();
        return;
    }

    const startDoc = getLocationDocByName(start);
    const startNodeId = resolveGraphNodeIdForLocation(start, graph, api);
    const route = findRouteAvoidingNode(graph, api, startNodeId, goalNodeId, blockedNodeId);
    if (!route) {
        result.innerHTML = "<p>No walkable route found between these locations.</p>";
        return;
    }

    activeDestinationName = goal;
    await drawPathOnMap(startDoc, goalDoc, route);
});

if (showLiveToDestRoute) {
    showLiveToDestRoute.addEventListener("change", renderRouteDetails);
}

endLocation.addEventListener("change", function() {
    if (endLocation.value) {
        activeDestinationName = endLocation.value;
        renderRouteDetails();
        if (liveRouteLine && !currentRouteLine) {
            map.fitBounds(liveRouteLine.getBounds(), { padding: [30, 30] });
        }
    } else {
        activeDestinationName = "";
        getLiveToDestinationInfo();
    }
});

async function drawLiveStartPathOnMap(userCoords, startNodeId, goalDoc, route) {
    clearActiveRouteLayers();
    if (liveRouteLine && map.hasLayer(liveRouteLine)) {
        map.removeLayer(liveRouteLine);
        liveRouteLine = null;
    }

    const goalName = goalDoc.name;
    const goalBuildingLatLng = getBuildingLatLng(goalDoc);
    const roadEndCoord = navGraph.nodes.get(route.destinationNodeId);

    // 1. Solid teal line trimmed right at the road-end stop
    const routeCoords = trimCoordsAtStop(route.coords, roadEndCoord);
    currentRouteLine = L.polyline(routeCoords, {
        pane: "routePane",
        color: "#0F766E",
        weight: 6,
        opacity: 0.95
    }).addTo(map);

    // 2. Parabolic red dotted arc from road-end stop to destination pin
    let endWalkMeters = 0;
    const boundsLayers = [currentRouteLine];
    if (goalBuildingLatLng && roadEndCoord) {
        roadEndDotMarker = L.circleMarker(roadEndCoord, {
            pane: "routePane",
            radius: 6,
            color: "#0F766E",
            fillColor: "#ffffff",
            fillOpacity: 1,
            weight: 3
        }).addTo(map);
        boundsLayers.push(roadEndDotMarker);

        endWalkMeters = Math.round(map.distance(roadEndCoord, goalBuildingLatLng));
        if (endWalkMeters >= 2) {
            destinationWalkLine = L.polyline(buildParabolicCurve(roadEndCoord, goalBuildingLatLng, 0.32), {
                pane: "routePane",
                color: "#dc2626",
                weight: 5,
                opacity: 0.96,
                dashArray: "2, 9"
            }).addTo(map);
            boundsLayers.push(destinationWalkLine);
        }
        const pin = placeDestinationDropPin(goalDoc, route.destinationNodeId, route.destinationRoadEnd, endWalkMeters);
        if (pin) boundsLayers.push(pin);
    }

    // 3. Live GPS curved red dashed connector to nearest point on road route
    const userLatLng = [userCoords.lat, userCoords.lng];
    const nearestOnRoute = closestPointOnPolyline(userLatLng, routeCoords);
    const startCoord = navGraph.nodes.get(startNodeId);
    const attachPoint = nearestOnRoute ? nearestOnRoute.point : startCoord;
    const connectorMeters = nearestOnRoute
        ? nearestOnRoute.distanceMeters
        : Math.round(map.distance(userLatLng, startCoord));
    const totalMeters = connectorMeters + route.totalMeters + endWalkMeters;
    const showRedLine = !showLiveToDestRoute || showLiveToDestRoute.checked;

    if (showRedLine) {
        liveRouteLine = L.polyline(buildParabolicCurve(userLatLng, attachPoint, 0.15), {
            pane: "routePane",
            color: "#dc2626",
            weight: 4,
            opacity: 0.92,
            dashArray: "6, 8"
        }).addTo(map);
        liveRouteLine.bringToFront();
        boundsLayers.push(liveRouteLine);
    }

    const group = L.featureGroup(boundsLayers);
    map.fitBounds(group.getBounds(), { padding: [35, 35], maxZoom: 18 });

    const stepsList = [...(route.steps || [])];
    if (endWalkMeters >= 2) {
        stepsList.push(`Stopped at ${route.destinationNodeId} and followed curved red dotted path ${endWalkMeters} m to ${goalName}`);
    }
    const stepsHtml = stepsList.map(s => `<li>${escapeHTML(s)}</li>`).join("");
    const hiddenNote = showRedLine
        ? ""
        : `<p style="margin-bottom:0;"><strong>Live Location ➔ ${escapeHTML(goalName)}:</strong> Hidden (toggle unchecked)</p>`;

    lastRouteSummaryHtml = `
        <h3 style="margin-top:0;">Route Found!</h3>
        <p><strong>Start:</strong> My Live Location ➔ nearest point on route (${connectorMeters} m)</p>
        <p><strong>Road-End Stop:</strong> ${escapeHTML(route.destinationNodeId)}${route.destinationRoadEnd ? ` • ${escapeHTML(route.destinationRoadEnd)}` : ""} ➔ <strong>${escapeHTML(goalName)}</strong> (${endWalkMeters} m curved red dotted approach)</p>
        <p><strong>Path:</strong> ${route.path.map(escapeHTML).join(" ➔ ")} ➔ ${escapeHTML(goalName)}</p>
        <p><strong>Approximate Total Distance:</strong> ${totalMeters} meters</p>
        <p><strong>Estimated Walk Time:</strong> ${Math.max(1, Math.ceil(totalMeters / 80))} minutes</p>
        ${stepsHtml ? `<ol style="margin:6px 0 0; padding-left:1.2rem;">${stepsHtml}</ol>` : ""}
    `;

    result.innerHTML = lastRouteSummaryHtml + hiddenNote;
}

async function drawPathOnMap(startDoc, goalDoc, route) {
    clearActiveRouteLayers();

    const startName = startDoc.name;
    const goalName = goalDoc.name;
    const startBuildingLatLng = getBuildingLatLng(startDoc);
    const goalBuildingLatLng = getBuildingLatLng(goalDoc);
    const roadStartCoord = navGraph.nodes.get(route.path[0]);
    const roadEndCoord = navGraph.nodes.get(route.destinationNodeId);

    const boundsGroup = [];

    // 1. Optional curved red dotted entrance line if starting building is off the road node
    let startWalkMeters = 0;
    if (startBuildingLatLng && roadStartCoord) {
        startWalkMeters = Math.round(map.distance(startBuildingLatLng, roadStartCoord));
        if (startWalkMeters >= 4) {
            startWalkLine = L.polyline(buildParabolicCurve(startBuildingLatLng, roadStartCoord, 0.2), {
                pane: "routePane",
                color: "#dc2626",
                weight: 4,
                opacity: 0.9,
                dashArray: "2, 8"
            }).addTo(map);
            boundsGroup.push(startWalkLine);
        }
    }

    // 2. Solid teal line trimmed right at the road-end stop
    const routeCoords = trimCoordsAtStop(route.coords, roadEndCoord);
    currentRouteLine = L.polyline(routeCoords, {
        pane: "routePane",
        color: "#0F766E",
        weight: 6,
        opacity: 0.95
    }).addTo(map);
    boundsGroup.push(currentRouteLine);

    // 3. Parabolic red dotted arc where road ends & building starts + dropped destination pin
    let endWalkMeters = 0;
    if (goalBuildingLatLng && roadEndCoord) {
        roadEndDotMarker = L.circleMarker(roadEndCoord, {
            pane: "routePane",
            radius: 6,
            color: "#0F766E",
            fillColor: "#ffffff",
            fillOpacity: 1,
            weight: 3
        }).addTo(map);
        boundsGroup.push(roadEndDotMarker);

        endWalkMeters = Math.round(map.distance(roadEndCoord, goalBuildingLatLng));
        if (endWalkMeters >= 2) {
            destinationWalkLine = L.polyline(buildParabolicCurve(roadEndCoord, goalBuildingLatLng, 0.32), {
                pane: "routePane",
                color: "#dc2626",
                weight: 5,
                opacity: 0.96,
                dashArray: "2, 9"
            }).addTo(map);
            boundsGroup.push(destinationWalkLine);
        }
        const pin = placeDestinationDropPin(goalDoc, route.destinationNodeId, route.destinationRoadEnd, endWalkMeters);
        if (pin) boundsGroup.push(pin);
    }

    getLiveToDestinationInfo();
    if (liveRouteLine && (!showLiveToDestRoute || showLiveToDestRoute.checked)) {
        boundsGroup.push(liveRouteLine);
    }

    const group = L.featureGroup(boundsGroup);
    map.fitBounds(group.getBounds(), { padding: [36, 36], maxZoom: 18 });

    const totalMeters = startWalkMeters + route.totalMeters + endWalkMeters;
    const stepsList = [];
    if (startWalkMeters >= 4) {
        stepsList.push(`Walk ${startWalkMeters} m from ${startName} to campus path (${route.path[0]})`);
    }
    stepsList.push(...(route.steps || []));
    if (endWalkMeters >= 2) {
        stepsList.push(`Stopped at ${route.destinationNodeId} and followed curved red dotted path ${endWalkMeters} m to ${goalName}`);
    }

    const stepsHtml = stepsList.map(s => `<li>${escapeHTML(s)}</li>`).join("");
    lastRouteSummaryHtml = `
        <h3 style="margin-top:0;">Route Found!</h3>
        <p><strong>${escapeHTML(startName)} ➔ ${escapeHTML(goalName)}</strong> (Road stop: ${escapeHTML(route.destinationNodeId)}${route.destinationRoadEnd ? ` • ${escapeHTML(route.destinationRoadEnd)}` : ""})</p>
        <p><strong>Path:</strong> ${route.path.map(escapeHTML).join(" ➔ ")} ➔ ${escapeHTML(goalName)}</p>
        <p><strong>Approximate Distance:</strong> ${totalMeters} meters (Road: ${route.totalMeters} m${endWalkMeters >= 2 ? `, Red curved approach: ${endWalkMeters} m` : ""})</p>
        <p><strong>Estimated Walk Time:</strong> ${Math.max(1, Math.ceil(totalMeters / 80))} minutes</p>
        ${stepsHtml ? `<ol style="margin:6px 0 0; padding-left:1.2rem;">${stepsHtml}</ol>` : ""}
    `;

    renderRouteDetails();
}

// =====================================
// 10. LOAD ROOMS FROM MONGODB
// =====================================

async function loadRooms() {
    if (!roomType || !roomSelect) return;
    try {
        const response = await fetch(`${API_BASE}/rooms`);
        if (!response.ok) throw new Error("Unable to fetch rooms");
        const responseData = await response.json();
        if (responseData.status !== "success") throw new Error("Rooms API error");

        allRooms = Array.isArray(responseData.data) ? responseData.data : [];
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
        if (availabilityResult) {
            availabilityResult.innerHTML = "<p>Unable to load rooms. Check backend connection (saved custom rooms are still available).</p>";
        }
    }
}

// =====================================
// 10.5 LOAD TIMETABLE FROM BACKEND
// =====================================

async function loadTimetable() {
    try {
        const response = await fetch(`${API_BASE}/timetable?_=${Date.now()}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const responseData = await response.json();
        if (responseData.status !== "success" || !responseData.data) {
            throw new Error("Invalid timetable payload");
        }
        timetableData = responseData.data;
        return null;
    } catch (error) {
        console.error("Timetable loading error:", error);
        return error.message || "Unable to load timetable";
    }
}

// =====================================
// 11. UPDATE ROOM DROPDOWN + PERSIST MANUAL ROOMS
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
    const cleaned = String(roomNumber || "").trim().toUpperCase();
    const roomKind = type === "Laboratory" ? "Laboratory" : "Classroom";
    if (!cleaned) return;

    const existing = loadSavedCustomRooms();
    const alreadyExists = existing.some(
        room => room.roomNumber.toLowerCase() === cleaned.toLowerCase() && room.type === roomKind
    );

    if (!alreadyExists) {
        existing.push({ roomNumber: cleaned, name: "Custom Room", type: roomKind, isCustom: true });
        try {
            localStorage.setItem(CUSTOM_ROOMS_STORAGE_KEY, JSON.stringify(existing));
        } catch (error) {
            console.error("Failed to save custom room:", error);
        }
    }

    fetch(`${API_BASE}/rooms`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomNumber: cleaned, type: roomKind, name: "Custom Room" })
    })
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
            if (data?.status === "success" && data.data) {
                const existsInAll = allRooms.some(
                    r => r.roomNumber.toLowerCase() === cleaned.toLowerCase() && r.type === roomKind
                );
                if (!existsInAll) allRooms.push(data.data);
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
    if (!roomSelect) return;
    roomSelect.innerHTML = '<option value="">Select a room</option>';
    roomSelect.disabled = true;

    if (!selectedType) return;

    const filteredRooms = getCombinedRoomsForType(selectedType);
    if (filteredRooms.length === 0) {
        if (availabilityResult) availabilityResult.innerHTML = "<p>No rooms found for this room type.</p>";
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
        if (match) roomSelect.value = match.value;
    }
}

function syncSectionAndBatchInputs(selectedType) {
    if (!sectionSelect || !batchSelect) return;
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

if (roomType) {
    roomType.addEventListener("change", function() {
        const selectedType = roomType.value;
        if (customRoom) customRoom.value = "";
        if (availabilityResult) availabilityResult.innerHTML = "<p>Choose a room, day and period to continue.</p>";
        syncSectionAndBatchInputs(selectedType);

        if (selectedType === "") {
            if (roomSelect) {
                roomSelect.innerHTML = '<option value="">Select a room</option>';
                roomSelect.disabled = true;
            }
            return;
        }

        populateRoomDropdown(selectedType);
    });
    syncSectionAndBatchInputs(roomType.value);
}

// =====================================
// 12. CHECK ROOM AVAILABILITY (BY PERIOD)
// =====================================

const PERIOD_SLOT_MAP = {
    "09:00": { kind: "period", label: "Period 1", start: "09:00", end: "09:55" },
    "09:55": { kind: "period", label: "Period 2", start: "09:55", end: "10:50" },
    "break:morning": { kind: "break", label: "Morning Break", start: "10:50", end: "11:10" },
    "11:10": { kind: "period", label: "Period 3", start: "11:10", end: "12:05" },
    "12:05": { kind: "period", label: "Period 4", start: "12:05", end: "13:00" },
    "break:lunch": { kind: "break", label: "Lunch Break", start: "13:00", end: "13:45" },
    "13:45": { kind: "period", label: "Period 5", start: "13:45", end: "14:40" },
    "14:40": { kind: "period", label: "Period 6", start: "14:40", end: "15:35" },
    "15:35": { kind: "period", label: "Period 7", start: "15:35", end: "16:30" }
};

function checkRoomInPeriod(selectedRoom, selectedDay, periodStart) {
    const sections = timetableData?.sections || {};
    for (const secKey in sections) {
        const daySchedule = sections[secKey]?.schedule?.[selectedDay];
        const timeSlot = daySchedule?.[periodStart];
        if (!timeSlot) continue;

        if (timeSlot.type === "theory" && String(timeSlot.room || "").toUpperCase() === selectedRoom) {
            return {
                occupied: true,
                message: `Occupied by Section ${secKey} (Theory: ${timeSlot.subject})`
            };
        }
        if (timeSlot.type === "lab" && timeSlot.batches) {
            for (const batchKey in timeSlot.batches) {
                if (String(timeSlot.batches[batchKey] || "").toUpperCase() === selectedRoom) {
                    return {
                        occupied: true,
                        message: `Occupied by Lab Batch ${batchKey}`
                    };
                }
            }
        }
    }
    return { occupied: false, message: "" };
}

if (checkAvailabilityButton) {
    checkAvailabilityButton.addEventListener("click", function() {
        const selectedType = roomType?.value || "";
        const manualRoom = (customRoom?.value || "").trim().toUpperCase();
        const selectedRoom = (manualRoom || roomSelect?.value || "").trim().toUpperCase();
        const selectedSection = selectedType === "Laboratory" ? "" : (sectionSelect?.value || "").trim().toUpperCase();
        const selectedBatch = selectedType === "Classroom" ? "" : (batchSelect?.value || "").trim().toUpperCase();
        const selectedDay = availabilityDay?.value || "";
        const selectedPeriodValue = availabilityPeriod?.value || "";

        if (!selectedType || !selectedRoom || !selectedDay || !selectedPeriodValue) {
            if (availabilityResult) availabilityResult.innerHTML = "<p>Please select Room Type, Room, Day, and Period.</p>";
            return;
        }

        saveCustomRoom(selectedRoom, selectedType);
        populateRoomDropdown(selectedType, selectedRoom);
        if (manualRoom && customRoom) customRoom.value = "";

        if (!timetableData) {
            if (availabilityResult) availabilityResult.innerHTML = "<p>Timetable data is still loading. Please try again in a moment.</p>";
            return;
        }

        const combinedRooms = getCombinedRoomsForType(selectedType);
        const roomDetails = combinedRooms.find(
            room => room.roomNumber.toLowerCase() === selectedRoom.toLowerCase()
        ) || allRooms.find(
            room => room.roomNumber.toLowerCase() === selectedRoom.toLowerCase()
        );

        const slotInfo = PERIOD_SLOT_MAP[selectedPeriodValue];
        if (!slotInfo) {
            if (availabilityResult) availabilityResult.innerHTML = "<p>Invalid period selected.</p>";
            return;
        }

        let statusHtml = "";
        if (slotInfo.kind === "break") {
            statusHtml = `<strong style="color: #fde68a; font-size: 1.25em;">${escapeHTML(slotInfo.label.toUpperCase())}</strong><br><span>${escapeHTML(slotInfo.start)} – ${escapeHTML(slotInfo.end)} (Break time).</span>`;
        } else {
            const hit = checkRoomInPeriod(selectedRoom, selectedDay, selectedPeriodValue);
            const slotWindowText = `${slotInfo.label} (${slotInfo.start} – ${slotInfo.end})`;
            statusHtml = hit.occupied
                ? `<strong style="color: #f87171; font-size: 1.3em;">OCCUPIED</strong><br><span>${escapeHTML(hit.message)} • ${escapeHTML(slotWindowText)}</span>`
                : `<strong style="color: #4ade80; font-size: 1.3em;">FREE</strong><br><span>No classes scheduled in ${escapeHTML(slotWindowText)}.</span>`;
        }

        if (availabilityResult) {
            availabilityResult.innerHTML = `
                <div style="padding: 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); margin-bottom: 16px;">
                    <h3 style="margin-top: 0;">Status</h3>
                    ${statusHtml}
                </div>
                <h3>Selection Details</h3>
                <p><strong>Room:</strong> ${escapeHTML(selectedRoom)} (${escapeHTML(roomDetails?.name || "Custom Room")})</p>
                <p><strong>Your Profile:</strong> Section ${escapeHTML(selectedSection || "None")} | Batch ${escapeHTML(selectedBatch || "None")}</p>
                <p><strong>Checked for:</strong> ${escapeHTML(selectedDay)} • ${escapeHTML(slotInfo.label)} (${escapeHTML(slotInfo.start)} – ${escapeHTML(slotInfo.end)})</p>
            `;
        }
    });
}

// =====================================
// 12B. STUDENT TIMETABLE (BRANCH, SEM, A-Z)
// =====================================

const DAYS_ORDER = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const PERIOD_ROWS = [
    { type: "period", start: "09:00", label: "P1 (09:00–09:55)" },
    { type: "period", start: "09:55", label: "P2 (09:55–10:50)" },
    { type: "break",  label: "Morning Break (10:50–11:10)" },
    { type: "period", start: "11:10", label: "P3 (11:10–12:05)" },
    { type: "period", start: "12:05", label: "P4 (12:05–13:00)" },
    { type: "lunch",  label: "Lunch Break (13:00–13:45)" },
    { type: "period", start: "13:45", label: "P5 (13:45–14:40)" },
    { type: "period", start: "14:40", label: "P6 (14:40–15:35)" },
    { type: "period", start: "15:35", label: "P7 (15:35–16:30)" }
];

const ROOM_LAB_LABELS = {
    C117: "CGIP Lab",
    C108: "CN Lab"
};

const shownChangePopups = new Set();

function formatLocalIsoDate(dateObj) {
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, "0");
    const dd = String(dateObj.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

function getTodayIsoDate() {
    return formatLocalIsoDate(new Date());
}

function getCurrentWeekDatesByDay() {
    const now = new Date();
    const dayIdx = now.getDay();
    const mondayOffset = dayIdx === 0 ? -6 : 1 - dayIdx;
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
    const weekMap = {};
    DAYS_ORDER.forEach((dayName, idx) => {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + idx);
        weekMap[dayName] = formatLocalIsoDate(d);
    });
    return weekMap;
}

function getLabSignature(slot) {
    if (!slot || slot.type !== "lab") return null;
    const batches = Object.entries(slot.batches || {})
        .sort(([a], [b]) => String(a).localeCompare(String(b)))
        .map(([b, r]) => `${b}:${String(r || "").trim().toUpperCase()}`)
        .join("|");
    const title = String(slot.subject || slot.labName || slot.name || "").trim().toUpperCase();
    return `${title}|${batches}|${slot.bookingDate || ""}`;
}

function formatSlotCell(slot, fallbackLabs = [], isTodayOverride = false) {
    if (!slot) return `<span style="color:#64748b;">Free</span>`;

    const badgeHtml = isTodayOverride
        ? `<span class="override-today-badge">⚡ Changed for Today</span>`
        : slot.bookingDate
            ? `<br><span style="color:#fde68a; font-size:0.75rem;">📅 ${escapeHTML(slot.bookingDate)} only</span>`
            : "";

    if (slot.type === "theory") {
        return `<strong>${escapeHTML(slot.subject || "Theory")}</strong><br><span style="color:#94a3b8;">Room: ${escapeHTML(slot.room || "-")}</span>${badgeHtml ? `<br>${badgeHtml}` : ""}`;
    }
    if (slot.type === "lab") {
        const defaultLab = slot.subject || slot.labName || slot.name || "";
        const batchEntries = Object.entries(slot.batches || {});
        const batchesHtml = batchEntries.length
            ? batchEntries.map(([b, r]) => {
                const roomKey = String(r || "").trim().toUpperCase();
                const batchLab =
                    slot.batchSubjects?.[b] ||
                    defaultLab ||
                    ROOM_LAB_LABELS[roomKey] ||
                    (fallbackLabs.length ? fallbackLabs.join(" / ") : "Lab");
                return `${escapeHTML(b)}: <strong>${escapeHTML(batchLab)}</strong> (${escapeHTML(r || "-")})`;
            }).join("<br>")
            : `<strong>${escapeHTML(defaultLab || (fallbackLabs.length ? fallbackLabs.join(" / ") : "Lab"))}</strong>`;

        const headerLabel = defaultLab || "Lab";
        return `<span style="color:#2dd4bf; font-weight:600;">${escapeHTML(headerLabel)}</span><br><span style="color:#cbd5e1;">${batchesHtml}</span>${badgeHtml ? `<br>${badgeHtml}` : ""}`;
    }
    return escapeHTML(JSON.stringify(slot));
}

function getSectionLabSubjects(schedule) {
    const subjects = new Set();
    if (!schedule) return [];
    for (const day of Object.keys(schedule)) {
        const daySlots = schedule[day] || {};
        for (const timeKey of Object.keys(daySlots)) {
            const slot = daySlots[timeKey];
            if (slot?.type === "theory" && slot.subject && /lab/i.test(slot.subject)) {
                subjects.add(slot.subject.trim());
            }
        }
    }
    return Array.from(subjects);
}

function extractScheduleObj(sectionRecord) {
    if (!sectionRecord || typeof sectionRecord !== "object") return null;
    if (sectionRecord.schedule && typeof sectionRecord.schedule === "object") {
        return sectionRecord.schedule;
    }
    const hasDayKeys = DAYS_ORDER.some(d => sectionRecord[d] && typeof sectionRecord[d] === "object");
    return hasDayKeys ? sectionRecord : null;
}

function resolveSectionSchedule(branch, sem, section, forcedKey = "") {
    const sections = timetableData?.sections || {};
    const keys = Object.keys(sections);

    if (forcedKey && extractScheduleObj(sections[forcedKey])) {
        return { key: forcedKey, schedule: extractScheduleObj(sections[forcedKey]) };
    }

    const wanted = `${branch}_${sem}_${section}`.toUpperCase();
    const candidates = [
        `${branch}_${sem}_${section}`,
        `${branch}-${sem}-${section}`,
        `${branch}${sem}${section}`,
        `${sem}_${section}`,
        `${sem}${section}`,
        section
    ];

    for (const key of candidates) {
        const sched = extractScheduleObj(sections[key]);
        if (sched) return { key, schedule: sched };
    }

    const exactCI = keys.find(k => String(k).toUpperCase() === wanted);
    if (exactCI && extractScheduleObj(sections[exactCI])) {
        return { key: exactCI, schedule: extractScheduleObj(sections[exactCI]) };
    }

    const sectionUpper = String(section || "").toUpperCase();
    const branchUpper = String(branch || "").toUpperCase();
    const branchSectionMatch = keys.find(k => {
        const ku = String(k).toUpperCase();
        return ku.startsWith(`${branchUpper}_`) && (ku.endsWith(`_${sectionUpper}`) || ku.endsWith(sectionUpper));
    });
    if (branchSectionMatch && extractScheduleObj(sections[branchSectionMatch])) {
        return { key: branchSectionMatch, schedule: extractScheduleObj(sections[branchSectionMatch]) };
    }

    const suffixMatch = keys.find(
        k => String(k).toUpperCase().endsWith(`_${sectionUpper}`) || String(k).toUpperCase() === sectionUpper
    );
    if (suffixMatch && extractScheduleObj(sections[suffixMatch])) {
        return { key: suffixMatch, schedule: extractScheduleObj(sections[suffixMatch]) };
    }

    return { key: section, schedule: null };
}

function getEffectiveSlotEntry(schedule, resolvedKey, section, day, periodStart, weekDates, todayIso) {
    const baseSlot = schedule?.[day]?.[periodStart] || null;
    const isoDate = weekDates[day];
    const dateOverrides = timetableData?.dateOverrides?.[isoDate] || {};
    const sectionKeyUpper = String(section || "").toUpperCase();
    const resolvedUpper = String(resolvedKey || "").toUpperCase();

    const overrideForSection =
        dateOverrides[resolvedKey]?.[periodStart] ||
        dateOverrides[resolvedUpper]?.[periodStart] ||
        dateOverrides[section]?.[periodStart] ||
        dateOverrides[sectionKeyUpper]?.[periodStart] ||
        null;

    if (overrideForSection) {
        return {
            slot: overrideForSection,
            isOverride: true,
            isTodayOverride: isoDate === todayIso,
            overrideDate: isoDate,
            day
        };
    }

    return {
        slot: baseSlot,
        isOverride: false,
        isTodayOverride: false,
        overrideDate: "",
        day
    };
}

function collectSectionOverrides(resolvedKey, section, weekDates, todayIso) {
    const allOverrides = timetableData?.dateOverrides || {};
    const sectionUpper = String(section || "").toUpperCase();
    const resolvedUpper = String(resolvedKey || "").toUpperCase();
    const todayChanges = [];
    const weekChanges = [];

    for (const [isoDate, dayMap] of Object.entries(allOverrides)) {
        const secSlots =
            dayMap?.[resolvedKey] ||
            dayMap?.[resolvedUpper] ||
            dayMap?.[section] ||
            dayMap?.[sectionUpper] ||
            null;
        if (!secSlots || typeof secSlots !== "object") continue;

        const matchingDay = DAYS_ORDER.find(d => weekDates[d] === isoDate) || "";
        for (const [periodStart, slot] of Object.entries(secSlots)) {
            const roomOrBatches = slot.type === "lab"
                ? Object.entries(slot.batches || {}).map(([b, r]) => `${b}→${r}`).join(", ")
                : `Room ${slot.room || "-"}`;
            const item = {
                date: isoDate,
                day: matchingDay,
                periodStart,
                subject: slot.subject || (slot.type === "lab" ? "Lab" : "Class"),
                detail: roomOrBatches
            };
            if (isoDate === todayIso) {
                todayChanges.push(item);
            } else if (matchingDay) {
                weekChanges.push(item);
            }
        }
    }

    return { todayChanges, weekChanges };
}

function showTimetableChangePopup(sectionLabel, todayChanges, weekChanges) {
    const popup = document.getElementById("timetableChangePopup");
    const titleEl = document.getElementById("ttPopupTitle");
    const subtitleEl = document.getElementById("ttPopupSubtitle");
    const listEl = document.getElementById("ttPopupList");
    if (!popup || !titleEl || !subtitleEl || !listEl) return;

    const list = todayChanges.length ? todayChanges : weekChanges;
    if (!list.length) return;

    if (todayChanges.length) {
        titleEl.textContent = "⚡ Class Changed for Today";
        subtitleEl.textContent = `Section ${sectionLabel} has one-off updates active today only:`;
    } else {
        titleEl.textContent = "📅 Upcoming Date-Specific Class Change";
        subtitleEl.textContent = `Section ${sectionLabel} has approved changes for specific dates this week:`;
    }

    listEl.innerHTML = list.map(ch => `
        <li>
            <strong>${escapeHTML(ch.date)}</strong>${ch.day ? ` (${escapeHTML(ch.day)})` : ""} • <strong>${escapeHTML(ch.periodStart)}</strong>:
            ${escapeHTML(ch.subject)} (${escapeHTML(ch.detail)})
        </li>
    `).join("");

    popup.classList.remove("hidden");
}

document.getElementById("closeTtPopupBtn")?.addEventListener("click", () => {
    document.getElementById("timetableChangePopup")?.classList.add("hidden");
});

function buildScheduleGridData(schedule, resolvedKey, section, fallbackLabs) {
    const skipCells = new Set();
    const rows = [];
    const weekDates = getCurrentWeekDatesByDay();
    const todayIso = getTodayIsoDate();

    for (let rowIdx = 0; rowIdx < PERIOD_ROWS.length; rowIdx++) {
        const row = PERIOD_ROWS[rowIdx];
        if (row.type === "break") {
            rows.push({ kind: "break", label: row.label });
            continue;
        }
        if (row.type === "lunch") {
            rows.push({ kind: "lunch", label: row.label });
            continue;
        }

        const nextRow = PERIOD_ROWS[rowIdx + 1];
        const cells = [];

        for (const day of DAYS_ORDER) {
            const cellKey = `${rowIdx}:${day}`;
            if (skipCells.has(cellKey)) continue;

            const currentEntry = getEffectiveSlotEntry(schedule, resolvedKey, section, day, row.start, weekDates, todayIso);
            let rowspan = 1;

            if (currentEntry.slot?.type === "lab" && nextRow?.type === "period") {
                const nextEntry = getEffectiveSlotEntry(schedule, resolvedKey, section, day, nextRow.start, weekDates, todayIso);
                const currentSig = getLabSignature(currentEntry.slot);
                const nextSig = getLabSignature(nextEntry.slot);
                const isKnownLabPair =
                    (row.start === "09:00" && nextRow.start === "09:55") ||
                    (row.start === "11:10" && nextRow.start === "12:05") ||
                    (row.start === "13:45" && nextRow.start === "14:40") ||
                    (row.start === "14:40" && nextRow.start === "15:35");

                if (isKnownLabPair && currentSig && currentSig === nextSig) {
                    skipCells.add(`${rowIdx + 1}:${day}`);
                    rowspan = 2;
                }
            }

            cells.push({
                day,
                rowspan,
                isTodayOverride: currentEntry.isTodayOverride,
                html: formatSlotCell(currentEntry.slot, fallbackLabs, currentEntry.isTodayOverride)
            });
        }

        rows.push({ kind: "period", label: row.label, cells });
    }

    return rows;
}

async function renderStudentTimetable(forceRefresh = false, forcedKey = "") {
    if (!studentTimetableResult) return;
    const branch = studentBranch?.value || "";
    const sem = studentSem?.value || "";
    const section = studentSection?.value || "";

    if (!forcedKey && (!branch || !sem || !section)) {
        studentTimetableResult.innerHTML = "<p>Please select Branch, Semester, and Section (A–Z).</p>";
        return;
    }

    let loadError = null;
    if (forceRefresh || !timetableData) {
        studentTimetableResult.innerHTML = "<p>Loading latest timetable from server...</p>";
        loadError = await loadTimetable();
    }

    if (!timetableData) {
        studentTimetableResult.innerHTML = `
            <p style="color:#f87171;">Unable to load timetable from server (${escapeHTML(loadError || "Network error")}).</p>
            <p style="color:#94a3b8; font-size:0.88rem;">If Render just woke up, wait a few seconds and click <strong>Refresh Live Data</strong>.</p>
        `;
        return;
    }

    const { key, schedule } = resolveSectionSchedule(branch, sem, section, forcedKey);
    if (!schedule) {
        const availableKeys = Object.keys(timetableData?.sections || {});
        const quickButtons = availableKeys.length
            ? `<div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.75rem;">
                ${availableKeys.map(k => `<button type="button" class="nav-btn" onclick="renderStudentTimetable(false, '${escapeHTML(k)}')">Load ${escapeHTML(k)}</button>`).join("")}
               </div>`
            : "";
        studentTimetableResult.innerHTML = `
            <p>No timetable entries found yet for <strong>${escapeHTML(branch)}</strong> • Sem <strong>${escapeHTML(sem)}</strong> • Section <strong>${escapeHTML(section)}</strong> (checked key: <code>${escapeHTML(key)}</code>).</p>
            <p style="color:#94a3b8; font-size:0.88rem;">Available sections in DB: ${availableKeys.length ? escapeHTML(availableKeys.join(", ")) : "none"}.</p>
            ${quickButtons}
        `;
        return;
    }

    const fallbackLabs = getSectionLabSubjects(schedule);
    const gridRows = buildScheduleGridData(schedule, key, section, fallbackLabs);

    const rowsHtml = gridRows.map(row => {
        if (row.kind === "break") {
            return `<tr class="break-row"><td>${row.label}</td><td colspan="${DAYS_ORDER.length}">Break</td></tr>`;
        }
        if (row.kind === "lunch") {
            return `<tr class="lunch-row"><td>${row.label}</td><td colspan="${DAYS_ORDER.length}">Lunch Break</td></tr>`;
        }
        const cellsHtml = row.cells.map(cell => {
            const classes = [];
            if (cell.isTodayOverride) classes.push("override-today-cell");
            const classAttr = classes.length ? ` class="${classes.join(" ")}"` : "";
            const spanAttr = cell.rowspan > 1 ? ` rowspan="${cell.rowspan}" style="vertical-align:middle;"` : "";
            return `<td${classAttr}${spanAttr}>${cell.html}</td>`;
        }).join("");
        return `<tr><td><strong>${row.label}</strong></td>${cellsHtml}</tr>`;
    }).join("");

    const weekDates = getCurrentWeekDatesByDay();
    const todayIso = getTodayIsoDate();
    const { todayChanges, weekChanges } = collectSectionOverrides(key, section, weekDates, todayIso);

    const changeNoticeBanner = todayChanges.length
        ? `<div style="margin-bottom:0.75rem; padding:0.65rem 0.9rem; border-radius:10px; background:rgba(13,148,136,0.18); border:1px solid #2dd4bf; color:#ccfbf1; font-size:0.88rem;">
            ⚡ <strong>${todayChanges.length} class change(s) active for today (${escapeHTML(todayIso)})</strong> — highlighted in teal below.
           </div>`
        : "";

    studentTimetableResult.innerHTML = `
        <p style="margin-bottom:0.5rem;">
            Showing live timetable for <strong>${escapeHTML(branch || "Selected")}</strong> • Sem <strong>${escapeHTML(sem || "-")}</strong> • Section <strong>${escapeHTML(section || key)}</strong> (${escapeHTML(key)}) • Today: <strong>${escapeHTML(todayIso)}</strong>
        </p>
        ${changeNoticeBanner}
        <div class="timetable-grid-wrap">
            <table class="student-timetable">
                <thead>
                    <tr>
                        <th>Period</th>
                        ${DAYS_ORDER.map(d => `<th>${d} <span style="color:#94a3b8; font-weight:400;">(${weekDates[d].slice(5)})</span></th>`).join("")}
                    </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
            </table>
        </div>
    `;

    const popupItems = todayChanges.length ? todayChanges : weekChanges;
    if (popupItems.length) {
        const signature = `${key}|${JSON.stringify(popupItems)}`;
        if (!shownChangePopups.has(signature) || forceRefresh) {
            shownChangePopups.add(signature);
            showTimetableChangePopup(section || key, todayChanges, weekChanges);
        }
    }
}

loadStudentTimetableBtn?.addEventListener("click", () => renderStudentTimetable(true));
refreshTimetableBtn?.addEventListener("click", () => renderStudentTimetable(true));
studentBranch?.addEventListener("change", () => { if (studentSem?.value && studentSection?.value) renderStudentTimetable(false); });
studentSem?.addEventListener("change", () => { if (studentBranch?.value && studentSection?.value) renderStudentTimetable(false); });
studentSection?.addEventListener("change", () => { if (studentBranch?.value && studentSem?.value) renderStudentTimetable(false); });

// =====================================
// 12.5 LOAD CAMPUS GRAPH
// =====================================

async function loadGraph() {
    try {
        const response = await fetch(`${API_BASE}/graph?_=${Date.now()}`, { cache: "no-store" });
        const responseData = await response.json();
        if (responseData.status === "success" && responseData.data) {
            const incoming = responseData.data;
            const hasNodes = Array.isArray(incoming.nodes) && incoming.nodes.length > 0;
            rawCampusGraph = ensureRequiredGraphEdges(hasNodes ? incoming : DEFAULT_CAMPUS_GRAPH);
            navGraph = null;
            ensureNavGraph();
            if (activeDestinationName) renderRouteDetails();
        }
    } catch (error) {
        console.error("Graph loading error:", error);
    }
}

window.addEventListener("campus-nav-ready", () => {
    navGraph = null;
    ensureNavGraph();
});

// =====================================
// 13. START FRONTEND
// =====================================

loadLocations();
loadRooms();
loadTimetable();
loadGraph();

// =====================================
// 14. LIVE GPS TRACKING (BLUE DOT)
// =====================================

const locateMeBtn = document.getElementById("locateMeBtn");
let userMarker = null;
let userCircle = null;
let watchId = null;

locateMeBtn?.addEventListener("click", function() {
    if (!navigator.geolocation) {
        alert("Your browser does not support GPS location.");
        return;
    }

    if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
    }

    alert("Requesting GPS access. Please click 'Allow' on your phone.");

    watchId = navigator.geolocation.watchPosition(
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

            if (activeDestinationName) {
                renderRouteDetails();
            }
        },
        function(error) {
            console.error("GPS Error:", error);
            alert("Unable to find you. Please make sure Location Services/GPS is turned on.");
        },
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
});

// =====================================
// 15. TAB SWITCHER FUNCTION
// =====================================

function switchTab(tabId, triggerEl = null) {
    document.querySelectorAll(".tab-content").forEach(tab => {
        tab.classList.remove("active");
        tab.style.display = "none";
    });

    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.remove("active");
    });

    const targetTab = document.getElementById(tabId);
    if (targetTab) {
        targetTab.classList.add("active");
        targetTab.style.display = "block";
    }

    if (triggerEl) {
        triggerEl.classList.add("active");
    }

    if (tabId === "map-section-view") {
        setTimeout(() => map.invalidateSize(), 50);
    } else if (tabId === "availability-section-view") {
        loadTimetable().then(() => {
            if (studentBranch?.value && studentSem?.value && studentSection?.value) {
                renderStudentTimetable(false);
            }
        });
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
}
export const CAMPUS_COORDS = [
  [12.9643249, 77.5051090],
  [12.9642866, 77.5052441],
  [12.9626242, 77.5052079],
  [12.9630176, 77.5056686],
  [12.9650172, 77.5060169],
  [12.9633035, 77.5055395],
  [12.9635067, 77.5054201],
  [12.9646245, 77.5064914],
  [12.9628748, 77.5063780],
  [12.9645921, 77.5054094],
  [12.9652894, 77.5055486],
  [12.9633218, 77.5056133],
  [12.9641867, 77.5062781],
  [12.9642399, 77.5059355],
  [12.9638759, 77.5069949],
  [12.9643830, 77.5053689],
  [12.9649836, 77.5074067],
  [12.9643481, 77.5071579]
];

function haversineMeters([lat1, lng1], [lat2, lng2]) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function bearingDeg([lat1, lng1], [lat2, lng2]) {
  const toRad = d => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function turnInstruction(prevBearing, nextBearing, distMeters, roadName = "") {
  const delta = ((nextBearing - prevBearing + 540) % 360) - 180;
  const d = Math.round(distMeters);
  const via = roadName ? ` via ${roadName}` : "";
  if (Math.abs(delta) < 25) return `Continue straight${via} for ${d} m`;
  if (delta >= 25 && delta < 135) return `Turn right${via} (${Math.round(delta)}°), walk ${d} m`;
  if (delta <= -25 && delta > -135) return `Turn left${via} (${Math.round(Math.abs(delta))}°), walk ${d} m`;
  return `Turn around${via}, walk ${d} m`;
}

export function buildCampusGraph(graphJson) {
  const nodes = new Map();
  const meta = new Map();
  const adj = new Map();

  for (const n of graphJson.nodes || []) {
    nodes.set(n.id, [n.lat, n.lng]);
    meta.set(n.id, {
      isDestination: n.isDestination !== false,
      roadEnd: n.roadEnd || ""
    });
    adj.set(n.id, []);
  }

  const addEdge = (a, b, road = "", waypoints = null) => {
    const cost = haversineMeters(nodes.get(a), nodes.get(b));
    if (!adj.get(a).some(e => e.to === b)) {
      adj.get(a).push({ to: b, cost, road, waypoints });
    }
  };

  for (const e of graphJson.edges || []) {
    if (!nodes.has(e.from) || !nodes.has(e.to)) continue;
    addEdge(e.from, e.to, e.road || "", e.waypoints || null);
    if (e.bidirectional !== false) {
      const revWaypoints = Array.isArray(e.waypoints) ? [...e.waypoints].reverse() : null;
      addEdge(e.to, e.from, e.road || "", revWaypoints);
    }
  }

  return { nodes, meta, adj };
}

export function resolveDestinationNode(graph, locationDoc) {
  if (locationDoc?.nodeId && graph.nodes.has(locationDoc.nodeId)) {
    return locationDoc.nodeId;
  }
  const lat = Number(locationDoc?.latitude ?? locationDoc?.lat);
  const lng = Number(locationDoc?.longitude ?? locationDoc?.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  let bestId = null;
  let bestDist = Infinity;
  for (const [id, coord] of graph.nodes.entries()) {
    const info = graph.meta?.get(id);
    if (info && info.isDestination === false) continue;
    const d = haversineMeters([lat, lng], coord);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return bestId;
}

export function findShortestRoute(graph, startId, goalId) {
  const { nodes, meta, adj } = graph;
  if (!nodes.has(startId) || !nodes.has(goalId)) return null;

  const open = new Set([startId]);
  const cameFrom = new Map();
  const cameEdge = new Map();
  const gScore = new Map([[startId, 0]]);
  const fScore = new Map([[startId, haversineMeters(nodes.get(startId), nodes.get(goalId))]]);

  while (open.size > 0) {
    let current = null;
    let bestF = Infinity;
    for (const id of open) {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        current = id;
      }
    }

    if (current === goalId) {
      const path = [];
      let curr = current;
      while (curr) {
        path.push(curr);
        curr = cameFrom.get(curr);
      }
      path.reverse();

      const steps = [];
      const detailedCoords = [];
      let totalMeters = 0;

      for (let i = 0; i < path.length - 1; i++) {
        const a = nodes.get(path[i]);
        const b = nodes.get(path[i + 1]);
        const edge = cameEdge.get(path[i + 1]) || {};
        const dist = haversineMeters(a, b);
        totalMeters += dist;

        if (i === 0) detailedCoords.push(a);
        if (Array.isArray(edge.waypoints) && edge.waypoints.length > 0) {
          for (const wp of edge.waypoints) detailedCoords.push(wp);
        }
        detailedCoords.push(b);

        const nextBearing = bearingDeg(a, b);
        if (i === 0) {
          const via = edge.road ? ` along ${edge.road}` : "";
          steps.push(`Head ${Math.round(nextBearing)}°${via} for ${Math.round(dist)} m`);
        } else {
          const prevBearing = bearingDeg(nodes.get(path[i - 1]), a);
          steps.push(turnInstruction(prevBearing, nextBearing, dist, edge.road || ""));
        }
      }

      const goalInfo = meta?.get(goalId) || {};
      return {
        path,
        destinationNodeId: goalId,
        destinationRoadEnd: goalInfo.roadEnd || "",
        coords: detailedCoords,
        totalMeters: Math.round(totalMeters),
        steps
      };
    }

    open.delete(current);
    for (const edge of adj.get(current) || []) {
      const tentativeG = (gScore.get(current) ?? Infinity) + edge.cost;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        cameFrom.set(edge.to, current);
        cameEdge.set(edge.to, edge);
        gScore.set(edge.to, tentativeG);
        fScore.set(edge.to, tentativeG + haversineMeters(nodes.get(edge.to), nodes.get(goalId)));
        open.add(edge.to);
      }
    }
  }

  return null;
}

async function snapPairToOsrm(a, b) {
  try {
    const waypointStr = `${a[1]},${a[0]};${b[1]},${b[0]}`;
    const url = `https://router.project-osrm.org/route/v1/foot/${waypointStr}?overview=full&geometries=geojson&radiuses=120;120`;
    const res = await fetch(url);
    if (!res.ok) return [a, b];
    const data = await res.json();
    const geom = data?.routes?.[0]?.geometry?.coordinates;
    if (!Array.isArray(geom) || geom.length < 2) return [a, b];
    return geom.map(([lng, lat]) => [lat, lng]);
  } catch {
    return [a, b];
  }
}

export async function snapToWalkableRoads(coords) {
  if (!Array.isArray(coords) || coords.length < 2) return coords;
  if (coords.length === 2) {
    return snapPairToOsrm(coords[0], coords[1]);
  }

  const merged = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const seg = await snapPairToOsrm(coords[i], coords[i + 1]);
    if (merged.length > 0 && seg.length > 0) {
      merged.push(...seg.slice(1));
    } else {
      merged.push(...seg);
    }
  }
  return merged.length >= 2 ? merged : coords;
}

export async function drawCampusRoute(map, graph, startLocationOrId, goalLocationOrId, existingLayer = null) {
  const startId = typeof startLocationOrId === "string"
    ? startLocationOrId
    : resolveDestinationNode(graph, startLocationOrId);
  const goalId = typeof goalLocationOrId === "string"
    ? goalLocationOrId
    : resolveDestinationNode(graph, goalLocationOrId);

  const result = findShortestRoute(graph, startId, goalId);
  if (!result) return null;

  if (existingLayer && map.hasLayer(existingLayer)) {
    map.removeLayer(existingLayer);
  }

  const roadSnappedCoords = await snapToWalkableRoads(result.coords);
  const polyline = L.polyline(roadSnappedCoords, {
    color: "#14b8a6",
    weight: 6,
    opacity: 0.92,
    lineJoin: "round",
    lineCap: "round"
  }).addTo(map);

  map.fitBounds(polyline.getBounds(), { padding: [36, 36] });
  return { ...result, coords: roadSnappedCoords, polyline };
}
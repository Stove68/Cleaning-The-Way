// CleaningTheWay: Supabase-Verbindungstest
async function testPointsConnection() {
    try {
        const { data, error } = await supabaseClient.functions.invoke(
            "cleaningtheway-points",
            {
                body: { action: "status" }
            }
        );

        if (error) {
            console.error("Points-Verbindung fehlgeschlagen:", error);
            alert("Supabase-Verbindung fehlgeschlagen.");
            return;
        }

        console.log("Points-Verbindung:", data);
        alert("Supabase Points: " + data.message);

    } catch (error) {
        console.error("Verbindungsfehler:", error);
        alert("Supabase-Verbindungsfehler.");
    }
}
// testPointsConnection();
// CleaningTheWay: Zentrale Punkte testweise lesen
async function testGetPoints() {
    try {
        const { data, error } = await supabaseClient.functions.invoke(
            "cleaningtheway-points",
            {
                body: { action: "get_points" }
            }
        );

        if (error) {
            console.error("Punkteabfrage fehlgeschlagen:", error);
            alert("Zentrale Punkte konnten nicht geladen werden.");
            return;
        }

        const points = data?.points;

        if (!Array.isArray(points)) {
            alert("Ungültige Antwort der Punkteabfrage.");
            return;
        }

        console.log("Zentrale Punkte:", points);

        alert(
            "Supabase: " +
            points.length +
            " zentrale Punkte gefunden."
        );

    } catch (error) {
        console.error("Fehler beim Laden:", error);
        alert("Fehler bei der zentralen Punkteabfrage.");
    }
}
// testGetPoints();

const map = L.map("map").setView([51.1657, 10.4515], 6);

L.tileLayer(
    "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    {
        attribution: "&copy; OpenStreetMap contributors"
    }
).addTo(map);

let currentMarker = null;
let watchId = null;

let routePoints = [];
let routeLine = null;

let currentActionId = null;

let isTracking = false;

let wakeLock = null

let actionCounter =
    parseInt(localStorage.getItem("actionCounter")) || 0;

let totalDistance =
    parseFloat(localStorage.getItem("totalDistance")) || 0;
let tours =
    JSON.parse(
        localStorage.getItem("tours")
    ) || [];
let savedRoutes =
    JSON.parse(
        localStorage.getItem("savedRoutes")
    ) || [];
console.log(
    "Gespeicherte Routen:",
    savedRoutes.length
);
console.log(
    savedRoutes
);
console.log(
    "Route Länge geladen:",
    savedRoutes[0]
        ? savedRoutes[0].route.length
        : 0
);
let knownPoints =
    JSON.parse(
        localStorage.getItem(
            "knownPoints"
        )
    ) || [];

console.log(
    "knownPoints:",
    knownPoints.length
);

console.log(
    "localStorage knownPoints:",
    localStorage.getItem("knownPoints")
);
console.log(
    "Bekannte Punkte geladen:",
    knownPoints.length
    );

const status = document.getElementById("status");
function debug(text) {

    const log =
        document.getElementById(
            "debugLog"
        );

    if (!log) {
        return;
    }

    log.innerHTML =
        text +
        "<br>" +
        log.innerHTML;
}
debug(
    "Debug-System gestartet"
);
const routeCount = document.getElementById("routeCount");
const distanceCount = document.getElementById("distanceCount");
const historyList =document.getElementById("historyList");

routeCount.innerText =
    "Sammelaktionen: " + actionCounter;

distanceCount.innerText =
    "📏 Strecke: " + totalDistance.toFixed(2) + " km";

async function requestWakeLock() {

    try {

        wakeLock =
            await navigator.wakeLock.request(
                "screen"
            );

        console.log(
            "Wake Lock aktiv"
        );

    } catch (err) {

        console.log(
            "Wake Lock Fehler:",
            err
        );
    }
}
function renderHistory() {

    if (tours.length === 0) {

        historyList.innerHTML =
            "Noch keine Sammelaktionen gespeichert.";

        return;
    }

    historyList.innerHTML = "";

    tours
        .slice()
        .reverse()
        .forEach((tour) => {

            historyList.innerHTML +=

                tour.date +
                " | " +
                tour.time +
                " | " +
                tour.distance.toFixed(2) +
                " km<br>";
        });
}

renderHistory();

function renderSavedRoutes() {
    
const drawnConnections = new Set();
    
    savedRoutes.forEach((savedRoute) => {

        if (
            !savedRoute.route ||
            savedRoute.route.length < 2
        ) {
            return;
        }
        
        const displayPoints = savedRoute.route.map(([lat, lng]) => {
            const known = findKnownPoint(lat, lng);

            return known
                ? [known.lat, known.lng]
                : [lat, lng];
        });

        const smoothedPoints = smoothRoute(displayPoints);
        
        for (
            let i = 0;
            i < savedRoute.route.length - 1;
            i++
        ) {

            const start = savedRoute.route[i];
            const end = savedRoute.route[i + 1];
            
// Verbindung unabhängig von der Laufrichtung erkennen
const connectionKey = [
    start.join(","),
    end.join(",")
].sort().join("|");

// Exakt gleiche Verbindung nur einmal zeichnen
if (drawnConnections.has(connectionKey)) {
    continue;
}

drawnConnections.add(connectionKey);
            
            const startPoint = findKnownPoint(
                start[0],
                start[1]
            );

            const endPoint = findKnownPoint(
                end[0],
                end[1]
            );
            
let pointConnectionKey = null;

if (
    startPoint &&
    endPoint
)
 {
    pointConnectionKey = [
        startPoint.id,
        endPoint.id
    ].sort((a, b) => a - b).join("_");
}
if (pointConnectionKey) {
    window.knownConnectionCount =
        (window.knownConnectionCount || 0) + 1;
}

            let lineColor = "gray";

            if (startPoint && endPoint) {

                const startStatus = getPointStatus(
                    startPoint.lastCheck
                );

                const endStatus = getPointStatus(
                    endPoint.lastCheck
                );

                if (
                    startStatus === "green" &&
                    endStatus === "green"
                ) {
                    lineColor = "green";

                } else if (
                    startStatus === "gray" ||
                    endStatus === "gray"
                ) {
                    lineColor = "gray";

                } else {
                    lineColor = "orange";
                }
            }

         const curvePoints = roundRouteCorners(
    smoothedPoints[i - 1] || smoothedPoints[i],
    smoothedPoints[i],
    smoothedPoints[i + 1],
    smoothedPoints[i + 2] || smoothedPoints[i + 1]
);

L.polyline(
    curvePoints,
    {
        color: lineColor,
        weight: 4
    }
).addTo(map);

        }

    });
}    

renderSavedRoutes();

console.log(
    "Bekannte Punkte:",
    knownPoints.length
);
function comparePoints(pointsA, pointsB) {
    let matches = 0;

    for (let i = 0; i < 5; i++) {

        const distance = calculateDistance(
            pointsA[i][0],
            pointsA[i][1],
            pointsB[i][0],
            pointsB[i][1]
        );

        if (distance < 0.05) {
            matches++;
        }
    }

    return matches >= 3;
}

function isSameSegment(
    segmentA,
    segmentB
) {

    if (
        !segmentA ||
        !segmentB ||
        segmentA.length < 2 ||
        segmentB.length < 2
    ) {
        return false;
    }

    let matches = 0;

    segmentA.forEach(
        (pointA) => {

            const found =
                segmentB.some(
                    (pointB) =>

                        calculateDistance(
                            pointA[0],
                            pointA[1],
                            pointB[0],
                            pointB[1]
                        ) < 0.02

                );

            if (found) {
                matches++;
            }

        }
    );

    const matchRatio =
        matches /
        segmentA.length;
console.log(
    "MatchRatio:",
    matchRatio
);

    return (
        matchRatio >= 0.2
    );

}

function countMatchingSegments(
    segmentsA,
    segmentsB
) {

let matches = 0;

segmentsA.forEach(
    (segmentA) => {

        const foundMatch =
            segmentsB.some(
                (segmentB) =>

                    isSameSegment(
                        segmentA,
                        segmentB
                    )
            );

        if (foundMatch) {

            matches++;

            console.log(
                "Segment erkannt"
            );

        } else {

            console.log(
                "Segment nicht erkannt"
            );

        }

    }
);

return matches;
}

function calculateDistance(lat1, lon1, lat2, lon2) {

    const R = 6371;

    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;

    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);

    const c =
        2 * Math.atan2(
            Math.sqrt(a),
            Math.sqrt(1 - a)
        );

    return R * c;
}

function findKnownPoint(lat, lng) {

    let nearestPoint = null;
    let shortestDistance = 0.01;

    knownPoints.forEach((point) => {

        const distance = calculateDistance(
            lat,
            lng,
            point.lat,
            point.lng
        );

        if (distance <= shortestDistance) {
            shortestDistance = distance;
            nearestPoint = point;
        }

    });

    if (nearestPoint) {
        // debug("Treffer gefunden");
        console.log(
            "Nächster Punkt gefunden:",
            shortestDistance * 1000,
            "Meter"
        );
    }

    return nearestPoint;
}
function getPointStatus(lastCheck) {

    const lastVisit = new Date(lastCheck);
    const today = new Date();

    const ageInMinutes =
        (today - lastVisit) / (1000 * 60);

    if (ageInMinutes >= 10) {
        return "gray";
    }

    if (ageInMinutes >= 5) {
        return "orange";
    }

    return "green";
}
function countMatchingKnownPoints(routePoints) {

    let matches = 0;
debug(
    "Zu prüfende Punkte: " +
    routePoints.length
);
    routePoints.forEach(([lat, lng]) => {

        const existingPoint =
            findKnownPoint(
                lat,
                lng
            );

        if (existingPoint) {

            matches++;

        }

    });

    return matches;
}

function isNearRoute(routeA, routeB) {

    if (
        !routeA ||
        !routeB ||
        routeA.length === 0 ||
        routeB.length === 0
    ) {
        return false;
    }

    const startDistance =
        calculateDistance(
            routeA[0][0],
            routeA[0][1],
            routeB[0][0],
            routeB[0][1]
        );

    const endDistance =
        calculateDistance(
            routeA[routeA.length - 1][0],
            routeA[routeA.length - 1][1],
            routeB[routeB.length - 1][0],
            routeB[routeB.length - 1][1]
        );

    return (
        startDistance < 0.02 &&
        endDistance < 0.02
    );
}

function getRouteLength(points) {

    let distance = 0;

    for (let i = 1; i < points.length; i++) {

        distance += calculateDistance(
            points[i - 1][0],
            points[i - 1][1],
            points[i][0],
            points[i][1]
        );
    }

    return distance;
 }

function smoothRoute(points) {

    if (points.length < 3) {
        return points;
    }

    const smoothed = [points[0]];

    for (let i = 1; i < points.length - 1; i++) {

        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];

        const latScale = 111320;
        const lngScale =
            111320 * Math.cos(curr[0] * Math.PI / 180);

        const ax = (curr[1] - prev[1]) * lngScale;
        const ay = (curr[0] - prev[0]) * latScale;

        const bx = (next[1] - curr[1]) * lngScale;
        const by = (next[0] - curr[0]) * latScale;

        const lengthA = Math.hypot(ax, ay);
        const lengthB = Math.hypot(bx, by);

        if (lengthA < 0.1 || lengthB < 0.1) {
            smoothed.push(curr);
            continue;
        }

        const dot =
            (ax * bx + ay * by) /
            (lengthA * lengthB);

        const angle =
            Math.acos(Math.max(-1, Math.min(1, dot))) *
            180 / Math.PI;

        let smoothing = 0;

        if (angle < 15) {
    smoothing = 0.25;
} else if (angle < 45) {
    smoothing = 0.15;
} else if (angle < 100) {
    smoothing = 0.10;
} else {
    smoothing = 0;
}

        const averageLat =
            (prev[0] + next[0]) / 2;

        const averageLng =
            (prev[1] + next[1]) / 2;

        smoothed.push([
            curr[0] * (1 - smoothing) +
            averageLat * smoothing,

            curr[1] * (1 - smoothing) +
            averageLng * smoothing
        ]);
    }

    smoothed.push(points[points.length - 1]);

    return smoothed;
}
function roundRouteCorners(prev, start, end, next) {

    if (!prev || !next) {
        return [start, end];
    }

    const result = [start];

    const steps = 6;

    for (let i = 1; i < steps; i++) {

        const t = i / steps;

        const t2 = t * t;
        const t3 = t2 * t;

        const lat = 0.5 * (
            2 * start[0] +
            (-prev[0] + end[0]) * t +
            (2 * prev[0] - 5 * start[0] +
             4 * end[0] - next[0]) * t2 +
            (-prev[0] + 3 * start[0] -
             3 * end[0] + next[0]) * t3
        );

        const lng = 0.5 * (
            2 * start[1] +
            (-prev[1] + end[1]) * t +
            (2 * prev[1] - 5 * start[1] +
             4 * end[1] - next[1]) * t2 +
            (-prev[1] + 3 * start[1] -
             3 * end[1] + next[1]) * t3
        );

        result.push([lat, lng]);
    }

    result.push(end);

    return result;
}
navigator.geolocation.getCurrentPosition(

    (position) => {

        const lat = position.coords.latitude;
        const lng = position.coords.longitude;

        map.setView([lat, lng], 16);

       currentMarker = L.marker([lat, lng])
    .addTo(map);
    }
);

document
    .getElementById("startBtn")
    .addEventListener("click", () => {
debug(
    "Start gedrückt"
);

routePoints = [];

currentActionId = crypto.randomUUID();

localStorage.setItem(
    "currentActionId",
    currentActionId
);

isTracking = true;
        requestWakeLock();
        document.getElementById(
    "startBtn"
).disabled = true;

document.getElementById(
    "menuBtn"
).disabled = true;

document.getElementById(
    "resetBtn"
).disabled = true;

        status.innerText =
            "🟢 Sammelaktion läuft";

        watchId =
            navigator.geolocation.watchPosition(
                (position) => {

                    const lat =
                        position.coords.latitude;

                    const lng =
                        position.coords.longitude;

                    const accuracy =
                        position.coords.accuracy;

                    if (accuracy > 10) {
                        return;
                    }

                    if (routePoints.length > 0) {

                        const last =
                            routePoints[
                                routePoints.length - 1
                            ];

                        const jumpDistance =
                            calculateDistance(
                                last[0],
                                last[1],
                                lat,
                                lng
                            );

                        if (jumpDistance > 0.05) {
                            return;
                        }

                        if (jumpDistance < 0.002) {
                            return;
                        }
                    }

                   const existingPoint = findKnownPoint(lat, lng);

routePoints.push([lat, lng]);
                    
console.log(
    "RoutePoints:",
    routePoints.length
);
                    if (routeLine) {
                        map.removeLayer(routeLine);
                    }

                    routeLine = L.polyline(
                        routePoints,
                        {
                            color: "green",
                            weight: 6
                        }
                    ).addTo(map);
                }
            );
    });

document
    .getElementById("stopBtn")
    .addEventListener("click", () => {
debug(
    "Stop gedrückt"
);
        if (!isTracking) {
            return;
        }

        if (
            !confirm(
                "Sammelaktion wirklich beenden?"
            )
        ) {
            return;

        }
       
        if (watchId !== null) {

        navigator.geolocation.clearWatch(
        watchId
        );

    watchId = null;
}

if (routeLine) {
    map.removeLayer(routeLine);
    routeLine = null;
}

alert("Stop erreicht");  
        
        status.innerText =
    "Stop bestätigt";
        actionCounter++;
        
    status.innerText =
    "Bekannte Punkte werden erkannt";
        
        const routeDistance =
            getRouteLength(routePoints);
let updatedPoints = 0;
let newPoints = 0;

let currentActionPoints = [];
        const updatedPointIds = new Set();

        totalDistance += routeDistance;
tours.push({

    date: new Date().toLocaleDateString(),
    time: new Date().toLocaleTimeString(),
    
    distance:
        routeDistance
   
});
isTracking = false; 
        
        let consecutiveNewPoints = 0;
        let pendingNewPoints = [];
        
 routePoints.forEach(
    ([lat, lng]) => {

        const existingPoint =
            findKnownPoint(
                lat,
                lng
            );

        if (existingPoint) {
            
consecutiveNewPoints = 0;
pendingNewPoints = [];
            
if (updatedPointIds.has(existingPoint.id)) {
        return;
    }

    updatedPointIds.add(existingPoint.id);
     currentActionPoints.push([lat, lng]);       
            existingPoint.lastCheck =
                new Date().toISOString();

            existingPoint.cleanCount++;
console.log(
    "Bekannter Punkt aktualisiert:",
    existingPoint.cleanCount
);

            existingPoint.status =
    getPointStatus(
        existingPoint.lastCheck
    );
 console.log(
    "Status:",
    existingPoint.status
);           
console.log(
        "Bekannter Punkt aktualisiert:",
        existingPoint.cleanCount
    );
            updatedPoints++;
debug(
    "Aktualisiert: " +
    updatedPoints
);
     } else {

    consecutiveNewPoints++;

    pendingNewPoints.push([lat, lng]);

    if (consecutiveNewPoints >= 3) {

        pendingNewPoints.forEach(
            ([newLat, newLng]) => {

                const newPoint = {
                    id: Date.now() + Math.random(),
                    lat: newLat,
                    lng: newLng,
                    cleanCount: 1,
                    firstSeen: new Date().toISOString(),
                    lastCheck: new Date().toISOString(),
                    status: getPointStatus(
                        new Date().toISOString()
                    )
                };

                knownPoints.push(newPoint);

currentActionPoints.push([newLat, newLng]);

newPoints++;

            }
        );

        pendingNewPoints = [];
        consecutiveNewPoints = 0;
    }

}

    }
);

console.log(
    "Bekannte Punkte:",
    updatedPoints
);

console.log(
    "Neue Punkte:",
    newPoints
);
debug(
    "Punkte dieser Sammelaktion: " +
    currentActionPoints.length
);  
// const segments =
//     splitRouteIntoSegments(
//         routePoints
//     );
// status.innerText =
//     "Segmente erzeugt";
        
 debug(
    "Gespeicherte Routen: " +
    savedRoutes.length
);
 console.log(
    "Anzahl gespeicherter Routen:",
    savedRoutes.length
);

console.log(
    savedRoutes
);
/*
savedRoutes.forEach((savedRoute) => {

    const overlap =
        getOverlapPercent(
            savedRoute.route,
            routePoints
        );

    const pointMatches =
    countMatchingKnownPoints(
        routePoints
        );
    
    debug(
    "Treffer Route: " +
    pointMatches
    );

        debug(
    "PointMatches: " +
    pointMatches

    );
    console.log(
        "Neue Segmente:",
        segments.length
);

   console.log(
    "Gespeicherte Segmente:",
    savedRoute.segments
        ? savedRoute.segments.length
        : 0
);

   console.log(
    "PointMatches:",
    pointMatches
);
    console.log(
    "Bekannte Punkte:",
    pointMatches
);

    console.log(
        "isSameRoute:",
        isSameRoute(
            savedRoute.route,
            routePoints
        )
    );

    console.log(
        "isNearRoute:",
        isNearRoute(
            savedRoute.route,
            routePoints
        )
    );

    console.log(
        "overlap:",
        overlap
    );

    console.log(
    "pointMatches:",
    pointMatches
);

    console.log(
    "Punktquote:",
    pointMatches
);
    console.log(
    "Prüfe Route:",
    savedRoute.date,
    savedRoute.time,
    "Punkte:",
    savedRoute.route.length
);
 if (
    pointMatches > bestMatchCount
) {

    bestMatchCount =
        pointMatches;

    matchingRoute =
        savedRoute;
     
console.log(
    "Neue beste Route:",
    bestMatchCount,
    savedRoute.date,
    savedRoute.time
);
}
});
*/
/*
console.log(
    "Route erkannt:",
    matchingRoute !== null
);

if (bestMatchCount < 10) {
    matchingRoute = null;
}

debug(
    "Bester Treffer: " +
    bestMatchCount
);

debug(
    "Route erkannt: " +
    (matchingRoute !== null)
);
*/
   debug(
    "Bekannte Punkte erkannt: " +
    updatedPoints
);   

if (false) {
    alert(
    "Route-Punkte vorher: " +
    matchingRoute.route.length
);
    matchingRoute.cleanCount =
        (matchingRoute.cleanCount || 1) + 1;
    console.log(
        "Bestehender Weg wird aktualisiert"
    );

status.innerText =
    "Bekannte Wege werden geprüft";  

segments.forEach((newSegment) => {

    matchingRoute.segments.forEach(
        (oldSegment, index) => {

            if (
                !matchedIndices.has(index) &&
                isSameSegment(
                    newSegment,
                    oldSegment
                )
            ) {

                matchedIndices.add(index);
                updatedSegments++;

            }

        }
    );

});   
status.innerText =
    "Prüfung abgeschlossen";
    
status.innerHTML = "✅ Sammelaktion beendet";

matchingRoute.date =
    new Date().toLocaleDateString();

    matchingRoute.time =
    new Date().toLocaleTimeString();

    matchingRoute.isoDate =
        new Date().toISOString();

    matchingRoute.collector =
        "Anonym";

    matchingRoute.distance =
        routeDistance;
    
    debug(
    "Alte Route: " +
    matchingRoute.route.length
);

  // matchingRoute.route =
//     [...routePoints];
    
    debug(
    "Neue Route: " +
    matchingRoute.route.length
);
    
alert(
    "Route-Punkte nachher: " +
    matchingRoute.route.length
);
// matchingRoute.segments =
//     splitRouteIntoSegments(
//         routePoints
//     );

} else {
    
// const segments =
//     splitRouteIntoSegments(
//         routePoints
//     );
     
savedRoutes.push({

    date:
        new Date().toLocaleDateString(),

    isoDate:
        new Date().toISOString(),

    time:
        new Date().toLocaleTimeString(),

    collector:
        "Anonym",

    cleanCount:
        1,

    distance:
        routeDistance,

  // segments:
//     segments,

    route:
        [...routePoints]

});
 }
 /*
console.log(
    "Segmente:",
    segments.length
);
*/
// }
console.log(
    "Punkte vor dem Speichern:",
    knownPoints.length
);        
localStorage.setItem(
    "tours",
    JSON.stringify(tours)
);
localStorage.setItem(
    "savedRoutes",
    JSON.stringify(savedRoutes)
);
 localStorage.setItem(
    "knownPoints",
    JSON.stringify(
        knownPoints
    )
); 
        localStorage.setItem(
    "currentActionPoints",
    JSON.stringify(currentActionPoints)
);

        renderSavedRoutes();
        renderHistory();
        
        localStorage.setItem(
            "actionCounter",
            actionCounter
        );

        localStorage.setItem(
            "totalDistance",
            totalDistance
        );

        routeCount.innerText =
            "Sammelaktionen: " +
            actionCounter;

        distanceCount.innerText =
            "📏 Strecke: " +
            totalDistance.toFixed(2) +
            " km";
        
    if (wakeLock) {

    wakeLock.release();

    wakeLock = null;
}
 document.getElementById(
    "startBtn"
).disabled = false;

document.getElementById(
    "menuBtn"
).disabled = false;

document.getElementById(
    "resetBtn"
).disabled = false;

//status.innerText =
    //"✅ Sammelaktion beendet";
        
});

document
    .getElementById("menuBtn")
    .addEventListener("click", function () {

        const panel =
            document.getElementById(
                "menuPanel"
            );

        
        if (
            panel.style.display ===
            "block"
        ) {

            panel.style.display =
                "none";

        } else {

            panel.style.display =
                "block";
        }
    });

document
    .getElementById("resetBtn")
    .addEventListener("click", function () {

        if (
            confirm(
                "Alle Testdaten löschen?"
            )
        ) {

                        localStorage.removeItem(
                "savedRoutes"
            );
            localStorage.removeItem(
            "knownPoints"
            );
            localStorage.removeItem(
                "tours"
            );

            localStorage.removeItem(
                "actionCounter"
            );
            localStorage.removeItem(
            "totalDistance"
            );
            savedRoutes = [];
            tours = [];

            actionCounter = 0;
            totalDistance = 0;
            
            location.reload();
        }
    });

function hideAllPages() {

    document.getElementById(
        "grundideePage"
    ).style.display = "none";

    document.getElementById(
        "regelnPage"
    ).style.display = "none";

    document.getElementById(
        "zielgruppePage"
    ).style.display = "none";

    document.getElementById(
        "ausruestungPage"
    ).style.display = "none";

    document.getElementById(
        "historiePage"
    ).style.display = "none";

    document.getElementById(
    "farbenPage"
    ).style.display = "none";

}

document
    .getElementById("grundideeTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();
            
            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "grundideePage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromGrundidee"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "grundideePage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

document
    .getElementById("ausruestungTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();
            
            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "ausruestungPage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromAusruestung"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "ausruestungPage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

document
    .getElementById("regelnTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();
            
            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "regelnPage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromRegeln"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "regelnPage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

document
    .getElementById("zielgruppeTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();
            
            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "zielgruppePage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromZielgruppe"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "zielgruppePage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

document
    .getElementById("historieTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();
            
            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "historiePage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromHistorie"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "historiePage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

document
    .getElementById("farbenTitel")
    .addEventListener(
        "click",
        function () {

            hideAllPages();

            document.getElementById(
                "menuPanel"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "none";

            document.getElementById(
                "farbenPage"
            ).style.display = "block";

        }
    );

document
    .getElementById(
        "backFromFarben"
    )
    .addEventListener(
        "click",
        function () {

            document.getElementById(
                "farbenPage"
            ).style.display = "none";

            document.getElementById(
                "mainPage"
            ).style.display = "block";

        }
    );

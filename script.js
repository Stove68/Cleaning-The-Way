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
let currentLanguage = 
    localStorage.getItem("language") || "de";
let translations = {};
async function loadTranslations(language) {
    try {
        const response = await fetch(
            "languages/" + language + ".json"
        );

        if (!response.ok) {
            throw new Error("Sprachdatei nicht erreichbar");
        }

        translations = await response.json();
if (language === currentLanguage) {
    updateLanguage();
}
        console.log(
            "Sprachdatei geladen:",
            language
        );

    } catch (error) {
        console.error(
            "Fehler beim Laden der Sprachdatei:",
            error
        );
    }
}
const languageSelect = document.getElementById("languageSelect");

if (languageSelect) {
    languageSelect.value = currentLanguage;

    languageSelect.addEventListener("change", function () {
        currentLanguage = this.value;
        localStorage.setItem("language", currentLanguage);
        loadTranslations(currentLanguage);
        updateLanguage();
    });
}
function updateLanguage() {
    const subtitle = document.getElementById("appSubtitle");
    const startButton = document.getElementById("startBtn");
    const stopButton = document.getElementById("stopBtn");

    if (subtitle && translations.subtitle) {
    subtitle.textContent = translations.subtitle;
}

    if (startButton && translations.start) {
    startButton.textContent =
        "🟢 " + translations.start;
}

   if (stopButton && translations.stop) {
    stopButton.textContent =
        "🔴 " + translations.stop;
}
    
    const grundideeTitel =
    document.getElementById("grundideeTitel");

if (grundideeTitel && translations.coreIdea) {
    grundideeTitel.textContent =
        "🌱 " + translations.coreIdea;
}
    const regelnTitel =
    document.getElementById("regelnTitel");

if (regelnTitel && translations.rules) {
    regelnTitel.textContent =
        "📜 " + translations.rules;
}
    const zielgruppeTitel =
    document.getElementById("zielgruppeTitel");

if (zielgruppeTitel && translations.targetGroup) {
    zielgruppeTitel.textContent =
        "👥 " + translations.targetGroup;
}
    // Weitere Menütitel übersetzen
const menuTranslations = [
    ["ausruestungTitel", "equipment", "🧰 "],
    ["historieTitel", "history", "📊 "],
    ["farbenTitel", "mapColors", "🗺️ "],
    ["profilTitel", "profile", "👤 "],
    ["hilfeTitel", "help", "❓ "],
    ["eigeneSacheTitel", "aboutProject", "💚 "],
    ["rechtlichesTitel", "legal", "⚖️ "],
    ["impressumTitel", "imprint", "📜 "],
    ["linksTitel", "links", "🔗 "]

];

menuTranslations.forEach(([id, key, icon]) => {
    const element = document.getElementById(id);

    if (element && translations[key]) {
        element.textContent = icon + translations[key];
    }
});
    // Entwicklertexte aus der Sprachdatei übernehmen
const developerFields = [
    "developerText1",
    "developerText2",
    "developerText3",
    "developerText4",
    "developerText5",
    "developerName",
    "developerRole"
];

developerFields.forEach((id) => {
    const element = document.getElementById(id);

    if (element && translations[id]) {
        element.textContent = translations[id];
    }
});
    // Überschrift der Entwicklerseite
const developerPageTitle =
    document.getElementById("developerPageTitle");

if (developerPageTitle && translations.aboutProject) {
    developerPageTitle.textContent =
        "🌿 " + translations.aboutProject;
}

// Zurück-Button der Entwicklerseite
const backFromEigeneSache =
    document.getElementById("backFromEigeneSache");

if (backFromEigeneSache && translations.back) {
    backFromEigeneSache.textContent =
        "← " + translations.back;
}
    // Gemeinsame Übersetzung der Seitenüberschriften
document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    const icon = element.dataset.icon || "";

    if (translations[key]) {
        element.textContent =
            (icon ? icon + " " : "") + translations[key];
    }
});
}

updateLanguage();
loadTranslations(currentLanguage);

console.log(
    "Gespeicherte Routen:",
    savedRoutes.length
);
let knownPoints =
    JSON.parse(
        localStorage.getItem(
            "knownPoints"
        )
    ) || [];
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

const savedLine = L.polyline(
    curvePoints,
    {
        color: lineColor,
        weight: 4
    }
).addTo(map);

if (lineColor === "green") {
    savedLine.bindPopup(
        "✅ Dieser Wegeabschnitt wurde kürzlich gepflegt."
    );
}

        }

    });
}    

renderSavedRoutes();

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
    currentLanguage === "en"
        ? "🟢 Cleanup in progress"
        : "🟢 Sammelaktion läuft";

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
    currentLanguage === "en"
        ? "Stop confirmed"
        : "Stop bestätigt";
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
 debug(
    "Bekannte Punkte erkannt: " +
    updatedPoints
);   
        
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

    route:
        [...routePoints],

    actionPoints:
        currentActionPoints.map(
            point => [...point]
        )

});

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
    
    document.getElementById(
    "profilPage"
    ).style.display = "none";
    
    document.getElementById(
    "hilfePage"
    ).style.display = "none";
    
    document.getElementById(
    "eigeneSachePage"
    ).style.display = "none";
    
    document.getElementById(
    "rechtlichesPage"
    ).style.display = "none";
    
    document.getElementById(
    "impressumPage"
    ).style.display = "none";

    document.getElementById(
    "linksPage"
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
// Profilseite öffnen
document.getElementById("profilTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("profilPage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromProfil")
    .addEventListener("click", function () {
        document.getElementById("profilPage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });
// Hilfeseite öffnen
document.getElementById("hilfeTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("hilfePage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromHilfe")
    .addEventListener("click", function () {
        document.getElementById("hilfePage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });
// Über den Entwickler öffnen
document.getElementById("eigeneSacheTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("eigeneSachePage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromEigeneSache")
    .addEventListener("click", function () {
        document.getElementById("eigeneSachePage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });
// Rechtliche Hinweise öffnen
document.getElementById("rechtlichesTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("rechtlichesPage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromRechtliches")
    .addEventListener("click", function () {
        document.getElementById("rechtlichesPage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });
// Impressum öffnen
document.getElementById("impressumTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("impressumPage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromImpressum")
    .addEventListener("click", function () {
        document.getElementById("impressumPage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });
// Links-Seite öffnen
document.getElementById("linksTitel")
    .addEventListener("click", function () {
        hideAllPages();

        document.getElementById("menuPanel").style.display = "none";
        document.getElementById("mainPage").style.display = "none";
        document.getElementById("linksPage").style.display = "block";
    });

// Zurück zur Hauptseite
document.getElementById("backFromLinks")
    .addEventListener("click", function () {
        document.getElementById("linksPage").style.display = "none";
        document.getElementById("mainPage").style.display = "block";
    });

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
canvas.width = CANVAS_WIDTH;
canvas.height = CANVAS_HEIGHT;

// --- Game State ---
let gameState = 'countdown';
let countdown = 3;
let winnerText = "";
const TOTAL_LAPS = 3;
let cameraAngle = -Math.PI / 2;

// --- Colors & Style ---
const GRASS_COLOR = '#5a8b43';
const ASPHALT_COLOR = '#888888';
const PLAYER_CAR_COLOR = '#e60000';
const OPPONENT_CAR_COLOR = '#0044ff';
const BOOST_PAD_COLOR = '#00ffff';
const GUARDRAIL_COLOR = 'rgba(255, 140, 0, 0.5)'; // Orange

const racingLine = [
    { x: 800, y: 2800 - 80 }, // Start/Finish
    { x: 1000, y: 2800 + 80 },// Copse
    { x: 1200, y: 2600 + 80 },
    { x: 1200, y: 2200 - 80 },// Maggots
    { x: 1100, y: 2000 + 80 },// Becketts
    { x: 900, y: 1950 - 80 }, // Chapel
    { x: 600, y: 2000 - 80 }, // Hangar Straight
    { x: 400, y: 2200 + 80 }, // Stowe
    { x: 400, y: 2600 + 80 },
    { x: 600, y: 2800 - 80 }, // Vale
    { x: 700, y: 2900 - 80 }, // Club
    { x: 2000, y: 2900 + 80 },
    { x: 2200, y: 2700 + 80 },
    { x: 2200, y: 1800 - 80 },// Aintree
    { x: 2000, y: 1600 - 80 },
    { x: 1800, y: 1600 + 80 },// Wellington Straight
    { x: 1400, y: 1600 + 80 },// Brooklands
    { x: 1200, y: 1700 - 80 },// Luffield
    { x: 1150, y: 1800 - 80 },
    { x: 1200, y: 1300 + 80 },// Woodcote
    { x: 1000, y: 1100 + 80 },
    { x: 800, y: 1100 - 80 },
    { x: 600, y: 1300 - 80 },
    { x: 600, y: 2600 + 80 },
];

// --- Procedural Track Generation ---
const centerline = [
    { x: 800, y: 2800 }, // Start/Finish
    { x: 1000, y: 2800 },// Copse
    { x: 1200, y: 2600 },
    { x: 1200, y: 2200 },// Maggots
    { x: 1100, y: 2000 },// Becketts
    { x: 900, y: 1950 }, // Chapel
    { x: 600, y: 2000 }, // Hangar Straight
    { x: 400, y: 2200 }, // Stowe
    { x: 400, y: 2600 },
    { x: 600, y: 2800 }, // Vale
    { x: 700, y: 2900 }, // Club
    { x: 2000, y: 2900 },
    { x: 2200, y: 2700 },
    { x: 2200, y: 1800 },// Aintree
    { x: 2000, y: 1600 },
    { x: 1800, y: 1600 },// Wellington Straight
    { x: 1400, y: 1600 },// Brooklands
    { x: 1200, y: 1700 },// Luffield
    { x: 1150, y: 1800 },
    { x: 1200, y: 1300 },// Woodcote
    { x: 1000, y: 1100 },
    { x: 800, y: 1100 },
    { x: 600, y: 1300 },
    { x: 600, y: 2600 },
];
const trackWidth = 250;
const { trackOuterPath, trackInnerPath } = generateTrackPaths(centerline, trackWidth);
const checkpoints = centerline; // Use racingLine for AI pathing and lap counting

const boostPads = [
    { x: 450, y: 2050, width: 100, height: 300 },
    { x: 1650, y: 1550, width: 300, height: 100 },
];
const startFinishLine = { x: 800, y: 2800 };

function generateTrackPaths(points, width) {
    const outer = new Path2D();
    const inner = new Path2D();
    const outerPoints = [];
    const innerPoints = [];

    for (let i = 0; i < points.length; i++) {
        const p1 = points[i];
        const p2 = points[(i + 1) % points.length];
        const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        const normal = angle + Math.PI / 2;

        outerPoints.push({ 
            x: p1.x + Math.cos(normal) * width / 2, 
            y: p1.y + Math.sin(normal) * width / 2 
        });
        innerPoints.push({ 
            x: p1.x - Math.cos(normal) * width / 2, 
            y: p1.y - Math.sin(normal) * width / 2 
        });
    }

    // Create paths through the generated points
    outer.moveTo(outerPoints[0].x, outerPoints[0].y);
    inner.moveTo(innerPoints[0].x, innerPoints[0].y);
    for (let i = 1; i < outerPoints.length; i++) {
        outer.lineTo(outerPoints[i].x, outerPoints[i].y);
        inner.lineTo(innerPoints[i].x, innerPoints[i].y);
    }
    outer.closePath();
    inner.closePath();

    return { trackOuterPath: outer, trackInnerPath: inner };
}

// --- Car Definition ---
let player, opponent;
function createCar(x, y, angle, color) {
    return {
        x, y, angle, color,
        width: 24, height: 14, speed: 0,
        acceleration: 0.18, maxSpeed: 5.8, friction: 0.985, 
        turnSpeed: 0.05, offTrackFriction: 0.85, aiTurnSharpness: 1.0,
        lap: 0, currentCheckpoint: 1, lastCheckpointHit: -1, // Lap counting fix
        boostTimer: 0
    };
}

function initCars() {
    player = createCar(800, 2800 - 20, 0, PLAYER_CAR_COLOR);
    // opponent = createCar(800, 2800 + 20, 0, OPPONENT_CAR_COLOR);
    // opponent.maxSpeed = 5.8; // Final AI buff
}

// --- Input & Game Reset Handling ---
const keys = { ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
document.addEventListener('keydown', (e) => { if (keys.hasOwnProperty(e.key)) keys[e.key] = true; });
document.addEventListener('keyup', (e) => { if (keys.hasOwnProperty(e.key)) keys[e.key] = false; });
document.addEventListener('click', () => { if (gameState === 'finished') resetGame(); });

function resetGame() {
    winnerText = "";
    countdown = 3;
    cameraAngle = -Math.PI / 2;
    initCars();
    gameState = 'countdown';
    startCountdown();
}

// --- Main Logic ---
function update() {
    if (gameState !== 'racing') return;
    updateCar(player, true);
    // updateCar(opponent, false);
}

function updateCar(car, isPlayer) {
    let currentMaxSpeed = car.maxSpeed;
    if (car.boostTimer > 0) { currentMaxSpeed *= 1.5; car.boostTimer--; }

    if (isPlayer) {
        if (keys.ArrowUp) car.speed += car.acceleration;
        else if (keys.ArrowDown) car.speed -= car.acceleration;
    } else {
        const target = checkpoints[car.currentCheckpoint];
        const targetAngle = Math.atan2(target.y - car.y, target.x - car.x);
        let angleDiff = targetAngle - car.angle;
        while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
        while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
        car.angle += angleDiff * car.aiTurnSharpness;
        if (car.speed < currentMaxSpeed) car.speed += car.acceleration;
    }

    car.speed *= car.friction;
    if (car.speed > currentMaxSpeed) car.speed = currentMaxSpeed;
    if (car.speed < -currentMaxSpeed / 2) car.speed = -currentMaxSpeed / 2;
    if (Math.abs(car.speed) < 0.05) car.speed = 0;

    if (car.speed !== 0 && isPlayer) {
        const turnFactor = 1 - (Math.abs(car.speed) / (car.maxSpeed * 1.5));
        const turnSpeed = car.turnSpeed * (turnFactor + 0.2);
        const turnDirection = car.speed > 0 ? 1 : -1;
        if (keys.ArrowLeft) car.angle -= turnSpeed * turnDirection;
        if (keys.ArrowRight) car.angle += turnSpeed * turnDirection;
    }

    const prevX = car.x;
    const prevY = car.y;

    car.x += car.speed * Math.cos(car.angle);
    car.y += car.speed * Math.sin(car.angle);

    if (!ctx.isPointInPath(trackOuterPath, car.x, car.y) || ctx.isPointInPath(trackInnerPath, car.x, car.y)) {
        car.x = prevX;
        car.y = prevY;
        car.speed = -car.speed * 0.5; // Bounce back
    }

    boostPads.forEach(pad => {
        if(car.x > pad.x && car.x < pad.x + pad.width && car.y > pad.y && car.y < pad.y + pad.height) car.boostTimer = 150;
    });

    // --- Corrected Lap Counting Logic ---
    /*
    const target = checkpoints[car.currentCheckpoint];
    const dx = car.x - target.x;
    const dy = car.y - target.y;
    if (Math.sqrt(dx*dx + dy*dy) < 250) {
        if (car.currentCheckpoint === 0 && car.lastCheckpointHit === checkpoints.length - 1) {
            car.lap++;
            if (car.lap >= TOTAL_LAPS) {
                gameState = 'finished';
                winnerText = "You Win!";
            }
        }
        car.lastCheckpointHit = car.currentCheckpoint;
        car.currentCheckpoint = (car.currentCheckpoint + 1) % checkpoints.length;
    }
    */
}

function draw() {
    // --- Camera Smoothing ---
    const targetAngle = -player.angle - Math.PI / 2;
    let angleDiff = targetAngle - cameraAngle;
    while (angleDiff < -Math.PI) angleDiff += 2 * Math.PI;
    while (angleDiff > Math.PI) angleDiff -= 2 * Math.PI;
    cameraAngle += angleDiff * 0.08; // Smoothing factor

    ctx.fillStyle = GRASS_COLOR;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.save();
    // --- Dynamic Camera ---
    ctx.translate(CANVAS_WIDTH / 2, CANVAS_HEIGHT * 0.75); // Move origin to where the car is drawn
    ctx.rotate(cameraAngle);
    ctx.translate(-player.x, -player.y);


    // Draw track
    ctx.fillStyle = ASPHALT_COLOR;
    ctx.fill(trackOuterPath);
    ctx.fillStyle = GRASS_COLOR;
    ctx.fill(trackInnerPath);

    // drawDashedCenterline();

    drawGuardrails();

    // Also draw elements that are part of the track world
    // drawFinishLine();
    drawBoostPads();
    drawCar(player);
    // drawCar(opponent);

    ctx.restore();

    // Draw UI on top, without camera transforms
    drawUI();
}

function drawDashedCenterline() {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 5;
    ctx.setLineDash([20, 30]);

    ctx.beginPath();
    // Draw the main part of the track
    ctx.moveTo(centerline[0].x, centerline[0].y);
    for (let i = 1; i <= 18; i++) {
        ctx.lineTo(centerline[i].x, centerline[i].y);
    }

    // Draw the last segment of the main track
    ctx.moveTo(centerline[23].x, centerline[23].y);
    ctx.lineTo(centerline[0].x, centerline[0].y);
    
    ctx.stroke();

    // Reset line dash for other drawing functions
    ctx.setLineDash([]);
    ctx.closePath(); // closePath is not strictly needed after stroke
}

function drawFinishLine() {
    const TILE_SIZE = 20;
    const LINE_HEIGHT = 50;
    ctx.save();
    ctx.translate(startFinishLine.x - LINE_HEIGHT/2, startFinishLine.y - trackWidth/2);
    for (let i = 0; i < LINE_HEIGHT / TILE_SIZE; i++) {
        for (let j = 0; j < trackWidth / TILE_SIZE; j++) {
            ctx.fillStyle = ((i + j) % 2 === 0) ? '#ffffff' : '#bbbbbb';
            ctx.fillRect(i * TILE_SIZE, j * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }
    }
    ctx.restore();
}

function drawBoostPads() { /* ... */ }
function drawCar(car) { /* ... */ }
function drawUI() {
    ctx.fillStyle = 'white';
    ctx.font = 'bold 24px Courier New';
    ctx.textAlign = 'left';
    // ctx.fillText(`Player Lap: ${player.lap}/${TOTAL_LAPS}`, 20, 30);
    // ctx.fillText(`Opponent Lap: ${opponent.lap}/${TOTAL_LAPS}`, 20, 60);

    if (player.boostTimer > 0) {
        ctx.fillStyle = BOOST_PAD_COLOR;
        ctx.font = 'bold 30px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText(`BOOST!!`, CANVAS_WIDTH / 2, 50);
    }

    if (gameState === 'countdown') {
        ctx.font = 'bold 100px Courier New';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
        const text = countdown > 0 ? countdown : "GO!";
        ctx.fillText(text, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2);
    }

    if (gameState === 'finished') {
        ctx.font = 'bold 80px Courier New';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(255, 255, 0, 0.9)';
        ctx.fillText(winnerText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);
        ctx.font = 'bold 30px Courier New';
        ctx.fillStyle = 'white';
        ctx.fillText("Click to Play Again", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 40);
    }
}

function drawGuardrails() {
    ctx.strokeStyle = GUARDRAIL_COLOR;
    ctx.lineWidth = 10;
    // ctx.stroke(trackOuterPath);
    // ctx.stroke(trackInnerPath);
}

function gameLoop() { update(); draw(); requestAnimationFrame(gameLoop); }
function startCountdown() { /* ... */ }

// Re-pasting functions
function drawBoostPads() {
    boostPads.forEach(pad => {
        ctx.save();
        ctx.translate(pad.x, pad.y);
        ctx.fillStyle = `rgba(0, 255, 255, ${0.2 + Math.random()*0.2})`;
        ctx.fillRect(0, 0, pad.width, pad.height);
        ctx.restore();
    });
}

function drawCar(car) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const w = car.width;
    const h = car.height;
    ctx.fillStyle = car.color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = `rgba(0,0,0,0.4)`;
    ctx.fillRect(-w / 2 + 5, -h/2 + 1, w / 3, h - 2);
    ctx.fillStyle = `rgba(0,0,0,0.8)`;
    ctx.fillRect(-w/2 - 2, -h/2 - 1, 4, h + 2);
    ctx.restore();
}

function startCountdown() {
    const countdownInterval = setInterval(() => {
        countdown--;
        if (countdown < 0) { clearInterval(countdownInterval); gameState = 'racing'; }
    }, 1000);
}

// --- Start Game ---
initCars();
console.log("Game definitive version loaded.");
startCountdown();
requestAnimationFrame(gameLoop);

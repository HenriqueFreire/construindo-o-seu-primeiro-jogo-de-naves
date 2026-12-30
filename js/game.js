(() => {
    const canvas = document.getElementById('game-canvas');
    const ctx = canvas.getContext('2d');

    const W = canvas.width;
    const H = canvas.height;
    const ROAD_TOP = 424;
    const GROUND_Y = 472;
    const BEST_KEY = 'dio_resgate_best_score';

    // UI elements
    const elScore = document.getElementById('hud-score');
    const elSaved = document.getElementById('hud-saved');
    const elLost = document.getElementById('hud-lost');
    const elBest = document.getElementById('best-score');
    const elBars = Array.from(document.querySelectorAll('#energy-bars .bar'));

    const overlayStart = document.getElementById('overlay-start');
    const overlayPause = document.getElementById('overlay-pause');
    const overlayGameOver = document.getElementById('overlay-gameover');

    const elFinalScore = document.getElementById('final-score');
    const elFinalSaved = document.getElementById('final-saved');
    const elFinalLost = document.getElementById('final-lost');
    const elFinalBest = document.getElementById('final-best');

    const btnStart = document.getElementById('btn-start');
    const btnResume = document.getElementById('btn-resume');
    const btnRestart = document.getElementById('btn-restart');
    const btnMute = document.getElementById('btn-mute');
    const btnPause = document.getElementById('btn-pause');

    const touchUp = document.getElementById('touch-up');
    const touchDown = document.getElementById('touch-down');
    const touchFire = document.getElementById('touch-fire');

    // Stars & skyline pre-generation
    const stars = Array.from({ length: 64 }, () => ({
        x: Math.random() * W,
        y: Math.random() * (ROAD_TOP - 110),
        r: Math.random() * 1.6 + 0.4,
        speed: Math.random() * 18 + 8,
        twinkle: Math.random() * Math.PI * 2,
    }));

    const buildings = [];
    for (let x = 0; x < W + 160;) {
        const bw = Math.floor(Math.random() * 46) + 34;
        const bh = Math.floor(Math.random() * 120) + 46;
        const litRows = [];
        for (let wy = 10; wy < bh - 12; wy += 14) {
            for (let wx = 6; wx < bw - 10; wx += 10) {
                if (Math.random() < 0.32) litRows.push({ wx, wy });
            }
        }
        buildings.push({ x, w: bw, h: bh, litRows });
        x += bw + Math.floor(Math.random() * 18) + 6;
    }

    // Input state
    const keys = { up: false, down: false, fire: false };

    let bestScore = Number(localStorage.getItem(BEST_KEY) || 0);
    elBest.textContent = String(bestScore);

    // Game state
    let mode = 'start'; // start | playing | paused | gameover
    let lastTime = 0;
    let elapsed = 0;
    let scrollX = 0;
    let shakeTime = 0;
    let shakeStrength = 0;

    let score = 0;
    let saved = 0;
    let lost = 0;
    let energy = 3;

    let player = null;
    let bullets = [];
    let drones = [];
    let trucks = [];
    let allies = [];
    let particles = [];
    let popups = [];

    let droneTimer = 0;
    let truckTimer = 0;
    let allyTimer = 0;

    function resetGame() {
        elapsed = 0;
        score = 0;
        saved = 0;
        lost = 0;
        energy = 3;
        shakeTime = 0;

        player = {
            x: 110,
            y: 205,
            w: 88,
            h: 36,
            vy: 0,
            speed: 320,
            cooldown: 0,
            invuln: 0,
            rotorAngle: 0,
        };

        bullets = [];
        drones = [];
        trucks = [];
        allies = [];
        particles = [];
        popups = [];

        droneTimer = 0.8;
        truckTimer = 2.4;
        allyTimer = 1.8;

        updateHud();
    }

    function updateHud() {
        elScore.textContent = String(score);
        elSaved.textContent = String(saved);
        elLost.textContent = String(lost);
        elBest.textContent = String(bestScore);

        elBars.forEach((bar, idx) => {
            bar.classList.remove('active', 'warn', 'crit');
            if (idx < energy) {
                if (energy === 3) bar.classList.add('active');
                else if (energy === 2) bar.classList.add('warn');
                else bar.classList.add('crit');
            }
        });
    }

    function startGame() {
        GameAudio.unlock();
        GameAudio.start();
        resetGame();
        mode = 'playing';
        overlayStart.classList.add('hidden');
        overlayPause.classList.add('hidden');
        overlayGameOver.classList.add('hidden');
        btnPause.disabled = false;
        btnPause.textContent = '⏸';
    }

    function togglePause() {
        if (mode === 'playing') {
            mode = 'paused';
            overlayPause.classList.remove('hidden');
            btnPause.textContent = '▶';
        } else if (mode === 'paused') {
            mode = 'playing';
            overlayPause.classList.add('hidden');
            btnPause.textContent = '⏸';
            lastTime = performance.now();
        }
    }

    function triggerGameOver() {
        mode = 'gameover';
        btnPause.disabled = true;
        GameAudio.gameOver();
        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem(BEST_KEY, String(bestScore));
        }
        updateHud();
        elFinalScore.textContent = String(score);
        elFinalSaved.textContent = String(saved);
        elFinalLost.textContent = String(lost);
        elFinalBest.textContent = String(bestScore);
        overlayGameOver.classList.remove('hidden');
    }

    function addShake(strength, duration) {
        shakeStrength = Math.max(shakeStrength, strength);
        shakeTime = Math.max(shakeTime, duration);
    }

    function spawnPopup(x, y, text, color) {
        popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    }

    function spawnExplosion(x, y, color = '#f97316', count = 20) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const spd = Math.random() * 190 + 40;
            const isSmoke = i % 4 === 0;
            particles.push({
                x,
                y,
                vx: Math.cos(angle) * spd,
                vy: Math.sin(angle) * spd - (isSmoke ? 30 : 0),
                r: isSmoke ? Math.random() * 11 + 6 : Math.random() * 4 + 2,
                color: isSmoke ? '#475569' : i % 3 === 0 ? '#fde047' : color,
                life: isSmoke ? 0.55 : Math.random() * 0.35 + 0.2,
                maxLife: isSmoke ? 0.55 : 0.55,
                smoke: isSmoke,
            });
        }
    }

    function spawnDrone() {
        const difficulty = 1 + Math.min(score / 2500, 1.4);
        drones.push({
            x: W + 60,
            y: Math.random() * (ROAD_TOP - 150) + 70,
            w: 64,
            h: 28,
            speed: (Math.random() * 80 + 210) * difficulty,
            bobOffset: Math.random() * Math.PI * 2,
            rotorAngle: 0,
        });
    }

    function spawnTruck() {
        const difficulty = 1 + Math.min(score / 3000, 1.2);
        trucks.push({
            x: W + 80,
            y: GROUND_Y - 40,
            w: 84,
            h: 42,
            speed: (Math.random() * 40 + 150) * difficulty,
        });
    }

    function spawnAlly() {
        allies.push({
            x: -36,
            y: GROUND_Y - 34,
            w: 24,
            h: 36,
            speed: 78,
            wave: Math.random() * Math.PI * 2,
        });
    }

    function fireBullet() {
        if (!player || player.cooldown > 0) return;
        bullets.push({
            x: player.x + player.w - 4,
            y: player.y + player.h * 0.56,
            w: 26,
            h: 6,
            speed: 760,
        });
        player.cooldown = 0.22;
        GameAudio.shoot();
        // Muzzle spark
        particles.push({
            x: player.x + player.w,
            y: player.y + player.h * 0.56,
            vx: 60,
            vy: (Math.random() - 0.5) * 40,
            r: 8,
            color: '#bae6fd',
            life: 0.08,
            maxLife: 0.08,
            smoke: false,
        });
    }

    function rectsOverlap(a, b) {
        return (
            a.x < b.x + b.w &&
            a.x + a.w > b.x &&
            a.y < b.y + b.h &&
            a.y + a.h > b.y
        );
    }

    function damagePlayer() {
        if (player.invuln > 0) return;
        energy -= 1;
        player.invuln = 1.4;
        addShake(9, 0.28);
        spawnExplosion(player.x + player.w * 0.5, player.y + player.h * 0.5, '#ef4444', 18);
        GameAudio.hit();
        updateHud();
        if (energy <= 0) {
            triggerGameOver();
        }
    }

    function update(dt) {
        elapsed += dt;
        const speedFactor = 1 + Math.min(score / 4000, 0.85);
        scrollX += 110 * speedFactor * dt;

        // Ambient stars always move
        for (const s of stars) {
            s.x -= s.speed * (mode === 'playing' ? speedFactor : 0.4) * dt;
            s.twinkle += dt * 3;
            if (s.x < -2) s.x = W + 2;
        }

        if (mode !== 'playing') return;

        if (shakeTime > 0) {
            shakeTime = Math.max(0, shakeTime - dt);
            if (shakeTime === 0) shakeStrength = 0;
        }

        // Player movement
        let moveDir = 0;
        if (keys.up) moveDir -= 1;
        if (keys.down) moveDir += 1;
        player.vy = moveDir * player.speed;
        player.y += player.vy * dt;
        player.y = Math.max(66, Math.min(GROUND_Y - player.h, player.y));
        player.rotorAngle += dt * 26;
        if (player.cooldown > 0) player.cooldown -= dt;
        if (player.invuln > 0) player.invuln -= dt;

        if (keys.fire) {
            fireBullet();
        }

        // Spawners
        droneTimer -= dt;
        if (droneTimer <= 0) {
            spawnDrone();
            droneTimer = Math.max(0.85, 2.0 - score / 4500) + Math.random() * 0.6;
        }

        truckTimer -= dt;
        if (truckTimer <= 0) {
            spawnTruck();
            truckTimer = Math.max(2.2, 4.4 - score / 6000) + Math.random() * 1.4;
        }

        allyTimer -= dt;
        if (allyTimer <= 0) {
            if (allies.length < 2) spawnAlly();
            allyTimer = 4.2 + Math.random() * 2.2;
        }

        // Bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.x += b.speed * dt;
            if (b.x > W + 40) bullets.splice(i, 1);
        }

        // Drones
        for (let i = drones.length - 1; i >= 0; i--) {
            const d = drones[i];
            d.x -= d.speed * dt;
            d.bobOffset += dt * 4;
            d.y += Math.sin(d.bobOffset) * 35 * dt;
            d.rotorAngle += dt * 30;

            if (d.x < -90) {
                drones.splice(i, 1);
                continue;
            }

            if (rectsOverlap(player, d)) {
                spawnExplosion(d.x + d.w / 2, d.y + d.h / 2, '#f97316', 22);
                drones.splice(i, 1);
                damagePlayer();
                continue;
            }

            for (let j = bullets.length - 1; j >= 0; j--) {
                if (rectsOverlap(bullets[j], d)) {
                    bullets.splice(j, 1);
                    spawnExplosion(d.x + d.w / 2, d.y + d.h / 2, '#fb923c', 22);
                    addShake(4, 0.12);
                    score += 100;
                    spawnPopup(d.x + 12, d.y, '+100', '#38bdf8');
                    GameAudio.explosion();
                    updateHud();
                    drones.splice(i, 1);
                    break;
                }
            }
        }

        // Trucks
        for (let i = trucks.length - 1; i >= 0; i--) {
            const t = trucks[i];
            t.x -= t.speed * dt;
            if (t.x < -110) {
                trucks.splice(i, 1);
                continue;
            }

            if (rectsOverlap(player, t)) {
                spawnExplosion(t.x + t.w / 2, t.y + t.h / 2, '#ef4444', 24);
                trucks.splice(i, 1);
                damagePlayer();
                continue;
            }

            for (let j = bullets.length - 1; j >= 0; j--) {
                if (rectsOverlap(bullets[j], t)) {
                    bullets.splice(j, 1);
                    spawnExplosion(t.x + t.w / 2, t.y + t.h / 2, '#f59e0b', 26);
                    addShake(5, 0.15);
                    score += 50;
                    spawnPopup(t.x + 18, t.y - 6, '+50', '#fbbf24');
                    GameAudio.explosion();
                    updateHud();
                    trucks.splice(i, 1);
                    break;
                }
            }
        }

        // Allies (survivors)
        for (let i = allies.length - 1; i >= 0; i--) {
            const a = allies[i];
            a.x += a.speed * dt;
            a.wave += dt * 10;

            if (a.x > W + 40) {
                allies.splice(i, 1);
                continue;
            }

            if (rectsOverlap(player, a)) {
                saved += 1;
                score += 150;
                spawnPopup(a.x, a.y - 14, 'SALVO! +150', '#34d399');
                spawnExplosion(a.x + a.w / 2, a.y + a.h / 2, '#34d399', 10);
                GameAudio.rescue();
                updateHud();
                allies.splice(i, 1);
                continue;
            }

            for (const t of trucks) {
                if (rectsOverlap(a, t)) {
                    lost += 1;
                    spawnPopup(a.x, a.y - 14, 'PERDIDO!', '#f87171');
                    spawnExplosion(a.x + a.w / 2, a.y + a.h / 2, '#ef4444', 12);
                    GameAudio.lost();
                    updateHud();
                    allies.splice(i, 1);
                    break;
                }
            }
        }

        // Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.life -= dt;
            if (p.smoke) p.r += dt * 14;
            if (p.life <= 0) particles.splice(i, 1);
        }

        // Popups
        for (let i = popups.length - 1; i >= 0; i--) {
            const pp = popups[i];
            pp.y -= 36 * dt;
            pp.life -= dt;
            if (pp.life <= 0) popups.splice(i, 1);
        }
    }

    function drawBackground() {
        // Sky gradient
        const sky = ctx.createLinearGradient(0, 0, 0, ROAD_TOP);
        sky.addColorStop(0, '#070c1a');
        sky.addColorStop(0.55, '#0f1f3d');
        sky.addColorStop(1, '#1e3a5f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, ROAD_TOP);

        // Glowing moon
        const moonX = W - 150;
        const moonY = 98;
        const moonGlow = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 90);
        moonGlow.addColorStop(0, 'rgba(186, 230, 253, 0.9)');
        moonGlow.addColorStop(0.35, 'rgba(56, 189, 248, 0.25)');
        moonGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = moonGlow;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 90, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
        ctx.fill();

        // Stars
        for (const s of stars) {
            const alpha = 0.45 + 0.55 * Math.abs(Math.sin(s.twinkle));
            ctx.fillStyle = `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        }

        // Distant mountains
        ctx.fillStyle = '#0c1a30';
        ctx.beginPath();
        ctx.moveTo(0, ROAD_TOP);
        for (let x = 0; x <= W; x += 60) {
            const h = 70 + Math.sin((x + scrollX * 0.12) * 0.012) * 32 + Math.cos((x + scrollX * 0.12) * 0.028) * 18;
            ctx.lineTo(x, ROAD_TOP - h);
        }
        ctx.lineTo(W, ROAD_TOP);
        ctx.closePath();
        ctx.fill();

        // City skyline parallax
        const cityOffset = (scrollX * 0.28) % (W + 160);
        for (const b of buildings) {
            let bx = b.x - cityOffset;
            if (bx + b.w < 0) bx += W + 160;
            const by = ROAD_TOP - b.h;
            ctx.fillStyle = '#0a1426';
            ctx.fillRect(bx, by, b.w, b.h);
            ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
            for (const win of b.litRows) {
                ctx.fillRect(bx + win.wx, by + win.wy, 4, 6);
            }
        }

        // Horizon glow line
        const horizon = ctx.createLinearGradient(0, ROAD_TOP - 28, 0, ROAD_TOP);
        horizon.addColorStop(0, 'rgba(56, 189, 248, 0)');
        horizon.addColorStop(1, 'rgba(56, 189, 248, 0.2)');
        ctx.fillStyle = horizon;
        ctx.fillRect(0, ROAD_TOP - 28, W, 28);

        // Tactical ground & road
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, ROAD_TOP, W, H - ROAD_TOP);
        ctx.fillStyle = '#1f2937';
        ctx.fillRect(0, ROAD_TOP + 10, W, 56);

        // Top rail accent
        ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
        ctx.fillRect(0, ROAD_TOP, W, 2);

        // Dashed road markings
        const dashOffset = scrollX % 76;
        ctx.fillStyle = 'rgba(248, 250, 252, 0.45)';
        for (let x = -dashOffset; x < W; x += 76) {
            ctx.fillRect(x, ROAD_TOP + 36, 38, 4);
        }

        // Lower ground grass/concrete strip
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, ROAD_TOP + 66, W, H - (ROAD_TOP + 66));
    }

    function drawPlayer(p) {
        if (p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0) return;

        ctx.save();
        ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
        const tilt = Math.max(-0.18, Math.min(0.18, p.vy / 1500));
        ctx.rotate(tilt);

        // Thruster glow
        const flameLen = 14 + Math.sin(elapsed * 40) * 5;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(-42, 0);
        ctx.lineTo(-42 - flameLen, -5);
        ctx.lineTo(-42 - flameLen, 5);
        ctx.closePath();
        ctx.fill();

        // Tail boom
        ctx.fillStyle = '#0284c7';
        ctx.fillRect(-42, -5, 32, 9);
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(-42, -5);
        ctx.lineTo(-48, -16);
        ctx.lineTo(-34, -5);
        ctx.closePath();
        ctx.fill();

        // Skids
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-14, 15);
        ctx.lineTo(24, 15);
        ctx.moveTo(-6, 8);
        ctx.lineTo(-6, 15);
        ctx.moveTo(14, 8);
        ctx.lineTo(14, 15);
        ctx.stroke();

        // Fuselage
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.ellipse(6, 0, 32, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0ea5e9';
        ctx.beginPath();
        ctx.ellipse(2, 4, 24, 6, 0, 0, Math.PI);
        ctx.fill();

        // Cockpit glass
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.ellipse(20, -2, 14, 8, 0.15, -Math.PI * 0.5, Math.PI * 0.5);
        ctx.fill();
        ctx.fillStyle = 'rgba(125, 211, 252, 0.7)';
        ctx.beginPath();
        ctx.ellipse(22, -4, 7, 3, 0.15, 0, Math.PI * 2);
        ctx.fill();

        // Main rotor mast + spinning blades
        ctx.fillStyle = '#64748b';
        ctx.fillRect(-2, -18, 4, 8);
        const bladeHalf = 34 + Math.sin(p.rotorAngle) * 14;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
        ctx.fillRect(-bladeHalf, -20, bladeHalf * 2, 3);

        ctx.restore();
    }

    function drawDrone(d) {
        ctx.save();
        ctx.translate(d.x + d.w / 2, d.y + d.h / 2);

        // Tail
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(10, -4, 26, 7);
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(28, -4);
        ctx.lineTo(36, -14);
        ctx.lineTo(22, -4);
        ctx.closePath();
        ctx.fill();

        // Body
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.ellipse(-2, 0, 26, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glowing eye
        ctx.fillStyle = '#f87171';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(-18, -1, 7, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Rotor
        const bw = 24 + Math.sin(d.rotorAngle) * 10;
        ctx.fillStyle = 'rgba(248, 113, 113, 0.85)';
        ctx.fillRect(-bw, -17, bw * 2, 3);

        ctx.restore();
    }

    function drawTruck(t) {
        ctx.save();
        ctx.translate(t.x, t.y);

        // Armored body
        ctx.fillStyle = '#334155';
        ctx.fillRect(6, 6, 76, 26);
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, 14, 22, 18);

        // Hazard stripe
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(24, 22, 54, 4);

        // Windshield
        ctx.fillStyle = '#f87171';
        ctx.fillRect(2, 17, 10, 7);

        // Turret
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(38, -2, 24, 10);
        ctx.fillRect(26, 1, 14, 4);

        // Wheels
        ctx.fillStyle = '#0f172a';
        for (const wx of [14, 44, 68]) {
            ctx.beginPath();
            ctx.arc(wx, 34, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(wx, 34, 3.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
        }

        ctx.restore();
    }

    function drawAlly(a) {
        ctx.save();
        ctx.translate(a.x + a.w / 2, a.y + a.h);

        // Beacon aura
        ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
        ctx.beginPath();
        ctx.ellipse(0, -16, 18, 22, 0, 0, Math.PI * 2);
        ctx.fill();

        // Legs
        const legSwing = Math.sin(a.wave) * 5;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(-4 + legSwing, 0);
        ctx.moveTo(0, -12);
        ctx.lineTo(4 - legSwing, 0);
        ctx.stroke();

        // Torso
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(0, -12);
        ctx.stroke();

        // Waving arms
        const armLift = Math.sin(a.wave * 1.4) * 5;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(-9, -30 + armLift);
        ctx.moveTo(0, -22);
        ctx.lineTo(9, -30 - armLift);
        ctx.stroke();

        // Head
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(0, -30, 5.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawBullets() {
        for (const b of bullets) {
            ctx.save();
            ctx.shadowColor = '#38bdf8';
            ctx.shadowBlur = 12;
            const grad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
            grad.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
            grad.addColorStop(0.6, '#38bdf8');
            grad.addColorStop(1, '#ffffff');
            ctx.fillStyle = grad;
            ctx.fillRect(b.x, b.y - b.h / 2, b.w, b.h);
            ctx.restore();
        }
    }

    function drawParticles() {
        for (const p of particles) {
            const alpha = Math.max(0, p.life / p.maxLife);
            ctx.globalAlpha = p.smoke ? alpha * 0.55 : alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    }

    function drawPopups() {
        ctx.font = 'bold 16px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        for (const pp of popups) {
            ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
            ctx.fillStyle = pp.color;
            ctx.fillText(pp.text, pp.x, pp.y);
        }
        ctx.globalAlpha = 1;
    }

    function render() {
        ctx.save();
        if (shakeTime > 0) {
            const dx = (Math.random() - 0.5) * shakeStrength * 2;
            const dy = (Math.random() - 0.5) * shakeStrength * 2;
            ctx.translate(dx, dy);
        }

        drawBackground();

        if (player) {
            for (const a of allies) drawAlly(a);
            for (const t of trucks) drawTruck(t);
            for (const d of drones) drawDrone(d);
            drawBullets();
            drawPlayer(player);
            drawParticles();
            drawPopups();
        }

        ctx.restore();
    }

    function loop(now) {
        const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
        lastTime = now;

        update(dt);
        render();
        requestAnimationFrame(loop);
    }

    // Keyboard listeners
    window.addEventListener('keydown', (e) => {
        if (['ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
            e.preventDefault();
        }

        if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = true;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = true;
        if (e.code === 'Space' || e.code === 'KeyD' || e.code === 'KeyF') keys.fire = true;

        if (e.code === 'KeyP' || e.code === 'Escape') {
            if (mode === 'playing' || mode === 'paused') togglePause();
        }
        if (e.code === 'KeyM') {
            const isMuted = GameAudio.toggleMute();
            btnMute.textContent = isMuted ? '🔇' : '🔊';
        }
        if (e.code === 'Enter' && (mode === 'start' || mode === 'gameover')) {
            startGame();
        }
    });

    window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
        if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
        if (e.code === 'Space' || e.code === 'KeyD' || e.code === 'KeyF') keys.fire = false;
    });

    // Touch controls
    function bindHold(el, keyName) {
        const on = (e) => {
            e.preventDefault();
            GameAudio.unlock();
            keys[keyName] = true;
        };
        const off = (e) => {
            e.preventDefault();
            keys[keyName] = false;
        };
        el.addEventListener('pointerdown', on);
        el.addEventListener('pointerup', off);
        el.addEventListener('pointercancel', off);
        el.addEventListener('pointerleave', off);
    }
    bindHold(touchUp, 'up');
    bindHold(touchDown, 'down');
    bindHold(touchFire, 'fire');

    // Buttons
    btnStart.addEventListener('click', startGame);
    btnRestart.addEventListener('click', startGame);
    btnResume.addEventListener('click', togglePause);
    btnPause.addEventListener('click', togglePause);
    btnMute.addEventListener('click', () => {
        GameAudio.unlock();
        const isMuted = GameAudio.toggleMute();
        btnMute.textContent = isMuted ? '🔇' : '🔊';
    });

    // Initial render for atmospheric start screen
    resetGame();
    lastTime = performance.now();
    requestAnimationFrame(loop);
})();

/**
 * game.js – Main game controller.
 *
 * Initialises Three.js, manages game state, handles input,
 * runs the game loop and wires everything together.
 */

(function () {
    'use strict';

    // ── DOM refs ─────────────────────────────────────────────────
    const canvas        = document.getElementById('gameCanvas');
    const hudEl         = document.getElementById('hud');
    const menuEl        = document.getElementById('menu');
    const levelCompleteEl = document.getElementById('level-complete');
    const gameOverEl    = document.getElementById('game-over');
    const winScreenEl   = document.getElementById('win-screen');

    const healthBar     = document.getElementById('health-bar');
    const scoreValue    = document.getElementById('score-value');
    const levelNameEl   = document.getElementById('level-name');
    const enemyCountEl  = document.getElementById('enemy-count');
    const messageBanner = document.getElementById('message-banner');
    const lcScoreEl     = document.getElementById('lc-score');
    const goScoreEl     = document.getElementById('go-score');
    const winScoreEl    = document.getElementById('win-final-score');
    const lcLevelEl     = document.getElementById('lc-level-name');

    // ── Three.js core ─────────────────────────────────────────────
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type    = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x1a1a2e);

    const scene  = new THREE.Scene();
    scene.fog    = new THREE.Fog(0x1a1a2e, 30, 90);

    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);

    function resizeRenderer() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        renderer.setSize(w, h);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resizeRenderer);
    resizeRenderer();

    // ── Lighting ──────────────────────────────────────────────────
    function setupLighting() {
        scene.add(new THREE.AmbientLight(0xffffff, 0.45));

        const sun = new THREE.DirectionalLight(0xfff5e0, 1.0);
        sun.position.set(30, 50, 30);
        sun.castShadow = true;
        sun.shadow.mapSize.width  = 2048;
        sun.shadow.mapSize.height = 2048;
        sun.shadow.camera.near = 1;
        sun.shadow.camera.far  = 200;
        sun.shadow.camera.left   = -80;
        sun.shadow.camera.right  =  80;
        sun.shadow.camera.top    =  80;
        sun.shadow.camera.bottom = -80;
        scene.add(sun);

        const fill = new THREE.DirectionalLight(0x6688cc, 0.3);
        fill.position.set(-20, 10, -20);
        scene.add(fill);
    }
    setupLighting();

    // ── Game state ────────────────────────────────────────────────
    const GS = {
        MENU:           'MENU',
        PLAYING:        'PLAYING',
        LEVEL_COMPLETE: 'LEVEL_COMPLETE',
        GAME_OVER:      'GAME_OVER',
        WIN:            'WIN'
    };

    let gameState    = GS.MENU;
    let currentLevel = 0;
    let score        = 0;
    let player       = null;
    let bots         = [];
    let walls        = [];        // [{mesh, aabb}] for collision
    let walkablePos  = [];        // open cell centres for bot patrolling
    let lastTime     = null;

    // ── Input ─────────────────────────────────────────────────────
    const keys = {};
    window.addEventListener('keydown', e => { keys[e.code] = true;  });
    window.addEventListener('keyup',   e => { keys[e.code] = false; });

    let canShoot      = true;
    let shootCooldown = 0.45;   // seconds
    let shootTimer    = 0;

    // ── Helper: AABB ──────────────────────────────────────────────
    function makeAABB(cx, cz, hw, hd) {
        return { minX: cx - hw, maxX: cx + hw, minZ: cz - hd, maxZ: cz + hd };
    }

    function aabbOverlap(ax, az, ahw, ahd, b) {
        return ax - ahw < b.maxX && ax + ahw > b.minX &&
               az - ahd < b.maxZ && az + ahd > b.minZ;
    }

    // ── Level loading ─────────────────────────────────────────────
    function clearLevel() {
        for (const w of walls)    scene.remove(w.mesh);
        walls    = [];
        walkablePos = [];
        bots.forEach(b => b.destroy());
        bots = [];
        if (player) { player.destroy(); player = null; }
        // Remove ground if re-loading
        const old = scene.getObjectByName('ground');
        if (old) scene.remove(old);
    }

    function loadLevel(levelIndex) {
        clearLevel();

        const lvl   = LEVELS[levelIndex];
        const map   = lvl.map;
        const rows  = map.length;
        const cols  = map[0].length;
        const S     = CELL_SIZE;

        // ── Ground ──
        const groundGeo = new THREE.PlaneGeometry(cols * S, rows * S);
        const groundMat = new THREE.MeshLambertMaterial({ color: 0x4a5240 });
        const ground    = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.set((cols * S) / 2 - S / 2, 0, (rows * S) / 2 - S / 2);
        ground.receiveShadow = true;
        ground.name = 'ground';
        scene.add(ground);

        // ── Walls & open cells ──
        const wallMat = new THREE.MeshLambertMaterial({ color: WALL_COLOR });
        const wallGeo = new THREE.BoxGeometry(S, WALL_HEIGHT, S);

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const ch   = map[r][c];
                const wx   = c * S;
                const wz   = r * S;

                if (ch === '#') {
                    const mesh = new THREE.Mesh(wallGeo, wallMat);
                    mesh.position.set(wx, WALL_HEIGHT / 2, wz);
                    mesh.castShadow    = true;
                    mesh.receiveShadow = true;
                    scene.add(mesh);
                    walls.push({ mesh, aabb: makeAABB(wx, wz, S / 2, S / 2) });
                } else {
                    walkablePos.push([wx, wz]);
                }
            }
        }

        // ── Player ──
        const ps = lvl.playerStart;
        player = new Tank({
            scene,
            x:      ps.col * S,
            z:      ps.row * S,
            angle:  0,
            color:  0x4db6ac,
            health: lvl.playerHealth,
            speed:  7
        });
        shootTimer = 0;
        canShoot   = true;

        // ── Bots ──
        const spawns = lvl.botSpawns.slice(0, lvl.botCount);
        for (const sp of spawns) {
            const bot = new Bot({
                scene,
                x:             sp.col * S,
                z:             sp.row * S,
                angle:         Math.PI,
                health:        60,
                speed:         lvl.botSpeed,
                fireInterval:  lvl.botFireInterval,
                walkable:      walkablePos
            });
            bots.push(bot);
        }

        // ── HUD ──
        levelNameEl.textContent = lvl.name;
        updateHUD();
    }

    // ── Collision helpers ─────────────────────────────────────────

    const TANK_HW = 1.1;   // half-width
    const TANK_HD = 1.5;   // half-depth

    function resolveWallCollision(tank) {
        const p = tank.mesh.position;
        for (const w of walls) {
            if (aabbOverlap(p.x, p.z, TANK_HW, TANK_HD, w.aabb)) {
                // Push out along smallest axis
                const overlapX = Math.min(
                    p.x + TANK_HW - w.aabb.minX,
                    w.aabb.maxX - (p.x - TANK_HW)
                );
                const overlapZ = Math.min(
                    p.z + TANK_HD - w.aabb.minZ,
                    w.aabb.maxZ - (p.z - TANK_HD)
                );
                if (overlapX < overlapZ) {
                    p.x += (p.x < (w.aabb.minX + w.aabb.maxX) / 2) ? -overlapX : overlapX;
                } else {
                    p.z += (p.z < (w.aabb.minZ + w.aabb.maxZ) / 2) ? -overlapZ : overlapZ;
                }
            }
        }
    }

    function bulletHitsWall(bullet) {
        const p = bullet.position;
        for (const w of walls) {
            if (p.x > w.aabb.minX && p.x < w.aabb.maxX &&
                p.z > w.aabb.minZ && p.z < w.aabb.maxZ) {
                return true;
            }
        }
        return false;
    }

    function bulletHitsTank(bullet, tank) {
        if (!tank.alive) return false;
        const dx = bullet.position.x - tank.mesh.position.x;
        const dz = bullet.position.z - tank.mesh.position.z;
        return (dx * dx + dz * dz) < 2.5 * 2.5;
    }

    // ── Bot pushMove callback ─────────────────────────────────────

    function botPushMove(bot, dx, dz) {
        bot.mesh.position.x += dx;
        bot.mesh.position.z += dz;
        resolveWallCollision(bot);
    }

    // ── HUD update ────────────────────────────────────────────────

    function updateHUD() {
        if (!player) return;

        const pct = Math.max(0, player.health / player.maxHealth);
        healthBar.style.width = (pct * 100) + '%';

        if (pct > 0.6) {
            healthBar.style.background = 'linear-gradient(90deg,#2ecc71,#27ae60)';
        } else if (pct > 0.3) {
            healthBar.style.background = 'linear-gradient(90deg,#f39c12,#e67e22)';
        } else {
            healthBar.style.background = 'linear-gradient(90deg,#e74c3c,#c0392b)';
        }

        scoreValue.textContent  = score;
        enemyCountEl.textContent = bots.filter(b => b.alive).length;
    }

    // ── Message flash ─────────────────────────────────────────────
    let messageTimeout = null;
    function flashMessage(text, duration = 1800) {
        messageBanner.textContent = text;
        messageBanner.style.opacity = '1';
        clearTimeout(messageTimeout);
        messageTimeout = setTimeout(() => {
            messageBanner.style.opacity = '0';
        }, duration);
    }

    // ── Camera ────────────────────────────────────────────────────
    const CAM_OFFSET_Y = 12;
    const CAM_OFFSET_Z = 10;
    const CAM_LAG      = 6;    // lerp speed

    function updateCamera(dt) {
        if (!player) return;

        // Follow player from above-behind
        const behindDir = new THREE.Vector3(0, 0, 1);
        behindDir.applyQuaternion(player.mesh.quaternion);

        const targetPos = player.mesh.position.clone()
            .addScaledVector(behindDir, CAM_OFFSET_Z)
            .add(new THREE.Vector3(0, CAM_OFFSET_Y, 0));

        camera.position.lerp(targetPos, Math.min(1, CAM_LAG * dt));
        camera.lookAt(player.mesh.position);
    }

    // ── Player input ──────────────────────────────────────────────

    function handleInput(dt) {
        if (!player || !player.alive) return;

        const spd = player.speed;
        let moved  = false;

        const fwd = player.forward;

        if (keys['KeyW'] || keys['ArrowUp']) {
            player.move(-fwd.x * spd * dt, -fwd.z * spd * dt);
            moved = true;
        }
        if (keys['KeyS'] || keys['ArrowDown']) {
            player.move(fwd.x * spd * dt, fwd.z * spd * dt);
            moved = true;
        }
        if (keys['KeyA'] || keys['ArrowLeft']) {
            player.rotate(2.2 * dt);
        }
        if (keys['KeyD'] || keys['ArrowRight']) {
            player.rotate(-2.2 * dt);
        }

        // Turret always faces same direction as body for player
        player.aimForward();

        if (moved) resolveWallCollision(player);

        // Shoot
        shootTimer -= dt;
        if ((keys['Space'] || keys['KeyF']) && shootTimer <= 0) {
            player.shoot();
            shootTimer = shootCooldown;
            flashMessage('💥', 400);
        }
    }

    // ── Bullet collision ──────────────────────────────────────────

    function processBullets() {
        // Player bullets vs bots and walls
        for (let i = player.bullets.length - 1; i >= 0; i--) {
            const b = player.bullets[i];
            let hit = false;

            if (bulletHitsWall(b)) {
                hit = true;
            } else {
                for (const bot of bots) {
                    if (bot.alive && bulletHitsTank(b, bot)) {
                        bot.takeDamage(player.bulletDamage);
                        if (!bot.alive) {
                            score += 100;
                            flashMessage('+100');
                        }
                        hit = true;
                        break;
                    }
                }
            }

            if (hit) player.removeBullet(b);
        }

        // Bot bullets vs player and walls
        for (const bot of bots) {
            for (let i = bot.bullets.length - 1; i >= 0; i--) {
                const b = bot.bullets[i];
                let hit = false;

                if (bulletHitsWall(b)) {
                    hit = true;
                } else if (player.alive && bulletHitsTank(b, player)) {
                    player.takeDamage(bot.bulletDamage);
                    hit = true;
                }

                if (hit) bot.removeBullet(b);
            }
        }
    }

    // ── Win / lose check ─────────────────────────────────────────

    function checkWinLose() {
        if (!player.alive) {
            transitionTo(GS.GAME_OVER);
            return;
        }

        const aliveCount = bots.filter(b => b.alive).length;
        if (aliveCount === 0) {
            score += 200 * (currentLevel + 1);   // level bonus
            if (currentLevel + 1 >= LEVELS.length) {
                transitionTo(GS.WIN);
            } else {
                transitionTo(GS.LEVEL_COMPLETE);
            }
        }
    }

    // ── State transitions ─────────────────────────────────────────

    function transitionTo(newState) {
        gameState = newState;

        menuEl.style.display         = 'none';
        hudEl.style.display          = 'none';
        levelCompleteEl.style.display = 'none';
        gameOverEl.style.display     = 'none';
        winScreenEl.style.display    = 'none';

        if (newState === GS.MENU) {
            menuEl.style.display = 'flex';
        } else if (newState === GS.PLAYING) {
            hudEl.style.display = 'block';
            updateHUD();
        } else if (newState === GS.LEVEL_COMPLETE) {
            lcScoreEl.textContent  = score;
            lcLevelEl.textContent  = LEVELS[currentLevel].name;
            levelCompleteEl.style.display = 'flex';
        } else if (newState === GS.GAME_OVER) {
            goScoreEl.textContent  = score;
            gameOverEl.style.display = 'flex';
        } else if (newState === GS.WIN) {
            winScoreEl.textContent = score;
            winScreenEl.style.display = 'flex';
        }
    }

    // ── Button handlers ───────────────────────────────────────────

    document.getElementById('btn-play').addEventListener('click', () => {
        currentLevel = 0;
        score        = 0;
        scoreValue.textContent = 0;
        loadLevel(currentLevel);
        transitionTo(GS.PLAYING);
    });

    document.getElementById('btn-next-level').addEventListener('click', () => {
        currentLevel++;
        loadLevel(currentLevel);
        transitionTo(GS.PLAYING);
    });

    document.getElementById('btn-restart').addEventListener('click', () => {
        currentLevel = 0;
        score        = 0;
        scoreValue.textContent = 0;
        loadLevel(currentLevel);
        transitionTo(GS.PLAYING);
    });

    document.getElementById('btn-play-again').addEventListener('click', () => {
        currentLevel = 0;
        score        = 0;
        scoreValue.textContent = 0;
        loadLevel(currentLevel);
        transitionTo(GS.PLAYING);
    });

    // ── Game loop ─────────────────────────────────────────────────

    function gameLoop(timestamp) {
        requestAnimationFrame(gameLoop);

        const dt = lastTime === null ? 0.016 : Math.min((timestamp - lastTime) / 1000, 0.1);
        lastTime = timestamp;

        if (gameState === GS.PLAYING) {
            // Input
            handleInput(dt);

            // Update bots
            for (const bot of bots) {
                bot.update(dt, player, botPushMove, () => {});
                bot.updateBullets(dt, null);
            }

            // Update player bullets
            player.updateBullets(dt, null);

            // Bullet collisions
            processBullets();

            // Win / lose
            checkWinLose();

            // HUD
            updateHUD();

            // Camera
            updateCamera(dt);
        }

        renderer.render(scene, camera);
    }

    // ── Kick off ──────────────────────────────────────────────────
    transitionTo(GS.MENU);
    requestAnimationFrame(gameLoop);

})();

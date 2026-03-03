/**
 * Bot – AI-controlled enemy tank.
 *
 * State machine:
 *  PATROL  → wanders along random waypoints
 *  CHASE   → moves toward the player
 *  ATTACK  → stops, aims and fires at the player
 *
 * Transitions:
 *  PATROL  → CHASE   when player enters DETECT_RANGE
 *  CHASE   → ATTACK  when player enters ATTACK_RANGE
 *  ATTACK  → CHASE   when player moves outside ATTACK_RANGE
 *  CHASE   → PATROL  when player moves outside LOSE_RANGE
 */

const BOT_STATE = {
    PATROL: 'PATROL',
    CHASE:  'CHASE',
    ATTACK: 'ATTACK'
};

const DETECT_RANGE = 22;   // start chasing
const ATTACK_RANGE = 12;   // start shooting
const LOSE_RANGE   = 30;   // give up chase

class Bot extends Tank {
    /**
     * @param {object}      opts         – forwarded to Tank
     * @param {number}      opts.fireInterval  – seconds between shots
     * @param {number[][]}  opts.walkable      – list of [x,z] open positions
     */
    constructor(opts) {
        super({ ...opts, color: 0xe53935 });

        this.fireInterval    = opts.fireInterval ?? 2.5;
        this._fireCooldown   = this.fireInterval * Math.random();   // stagger start
        this._walkable       = opts.walkable ?? [];

        this.state       = BOT_STATE.PATROL;
        this._waypoint   = null;
        this._waypointTimer = 0;

        this._pickWaypoint();
    }

    // ── helpers ───────────────────────────────────────────────────

    _pickWaypoint() {
        if (this._walkable.length === 0) {
            // Fallback: wander in-place
            this._waypoint = {
                x: this.mesh.position.x + (Math.random() - 0.5) * 20,
                z: this.mesh.position.z + (Math.random() - 0.5) * 20
            };
            return;
        }
        const pos = this._walkable[Math.floor(Math.random() * this._walkable.length)];
        this._waypoint = { x: pos[0], z: pos[1] };
        this._waypointTimer = 4 + Math.random() * 4;
    }

    _distToPlayer(player) {
        const dx = player.position.x - this.mesh.position.x;
        const dz = player.position.z - this.mesh.position.z;
        return Math.sqrt(dx * dx + dz * dz);
    }

    // ── main update ───────────────────────────────────────────────

    /**
     * @param {number}  dt      delta-time in seconds
     * @param {Tank}    player  the player tank
     * @param {Function} pushMove  callback(bot, dx, dz) to apply collision-safe move
     * @param {Function} onShoot   callback(bullet) when the bot fires
     */
    update(dt, player, pushMove, onShoot) {
        if (!this.alive) return;

        const dist = this._distToPlayer(player);

        // ── state transitions ──
        if (this.state === BOT_STATE.PATROL) {
            if (dist < DETECT_RANGE) this.state = BOT_STATE.CHASE;
        } else if (this.state === BOT_STATE.CHASE) {
            if (dist < ATTACK_RANGE)  this.state = BOT_STATE.ATTACK;
            else if (dist > LOSE_RANGE) this.state = BOT_STATE.PATROL;
        } else if (this.state === BOT_STATE.ATTACK) {
            if (dist > ATTACK_RANGE) this.state = BOT_STATE.CHASE;
        }

        // ── behaviour ──
        if (this.state === BOT_STATE.PATROL) {
            this._doPatrol(dt, pushMove);
        } else if (this.state === BOT_STATE.CHASE) {
            this._doChase(dt, player, pushMove);
        } else if (this.state === BOT_STATE.ATTACK) {
            this._doAttack(dt, player, pushMove, onShoot);
        }

        // ── fire cooldown (all non-patrol states can shoot) ──
        if (this.state !== BOT_STATE.PATROL) {
            this._fireCooldown -= dt;
        }
    }

    // ── patrol ───────────────────────────────────────────────────

    _doPatrol(dt, pushMove) {
        this._waypointTimer -= dt;

        if (!this._waypoint || this._waypointTimer <= 0) {
            this._pickWaypoint();
        }

        this._moveToward(this._waypoint.x, this._waypoint.z, dt, pushMove, this.speed * 0.55);

        // If we reached the waypoint, pick a new one
        const dx = this._waypoint.x - this.mesh.position.x;
        const dz = this._waypoint.z - this.mesh.position.z;
        if (dx * dx + dz * dz < 1.5) this._pickWaypoint();

        this.aimForward();
    }

    // ── chase ────────────────────────────────────────────────────

    _doChase(dt, player, pushMove) {
        this._moveToward(player.position.x, player.position.z, dt, pushMove, this.speed);
        this.aimAt(player.position);
    }

    // ── attack ───────────────────────────────────────────────────

    _doAttack(dt, player, pushMove, onShoot) {
        // Strafe sideways slightly to be harder to hit
        const angle = this.mesh.rotation.y + Math.PI / 2;
        const strafe = Math.sin(Date.now() * 0.001) * this.speed * 0.35;
        pushMove(this, Math.cos(angle) * strafe * dt, Math.sin(angle) * strafe * dt);

        this.aimAt(player.position);

        if (this._fireCooldown <= 0) {
            const bullet = this.shoot();
            if (bullet && onShoot) onShoot(bullet);
            this._fireCooldown = this.fireInterval;
        }
    }

    // ── movement helper ───────────────────────────────────────────

    _moveToward(tx, tz, dt, pushMove, spd) {
        const dx = tx - this.mesh.position.x;
        const dz = tz - this.mesh.position.z;
        const len = Math.sqrt(dx * dx + dz * dz);
        if (len < 0.5) return;

        const nx = dx / len;
        const nz = dz / len;

        // Rotate body to face movement direction
        const targetAngle = Math.atan2(nx, nz);
        let diff = targetAngle - this.mesh.rotation.y;
        // Normalise diff to [-π, π]
        while (diff >  Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.mesh.rotation.y += diff * Math.min(1, 5 * dt);

        pushMove(this, nx * spd * dt, nz * spd * dt);
    }
}

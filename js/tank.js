/**
 * Tank – base class for both the player and bot tanks.
 *
 * Responsibilities:
 *  - 3D mesh (body, turret, cannon, tracks)
 *  - Movement & rotation helpers
 *  - Shooting (bullet pool management)
 *  - Health / damage / death
 */

class Tank {
    /**
     * @param {object} opts
     * @param {THREE.Scene}  opts.scene
     * @param {number}  opts.x       world x
     * @param {number}  opts.z       world z
     * @param {number}  opts.angle   initial heading (radians, Y axis)
     * @param {number}  opts.color   hex body color
     * @param {number}  opts.health  starting HP
     * @param {number}  opts.speed   movement speed (units / second)
     */
    constructor({ scene, x, z, angle = 0, color = 0x4caf50, health = 100, speed = 6 }) {
        this.scene  = scene;
        this.health = health;
        this.maxHealth = health;
        this.speed  = speed;
        this.alive  = true;

        this.bullets       = [];
        this.bulletSpeed   = 28;
        this.bulletDamage  = 25;
        this.bulletLifetime = 3.0;   // seconds before auto-removal

        this._buildMesh(color);

        this.mesh.position.set(x, 0.6, z);
        this.mesh.rotation.y = angle;

        scene.add(this.mesh);
    }

    // ── mesh ──────────────────────────────────────────────────────

    _buildMesh(color) {
        this.mesh = new THREE.Group();

        const bodyMat = new THREE.MeshLambertMaterial({ color });
        const darkMat = new THREE.MeshLambertMaterial({ color: 0x263238 });
        const cannonMat = new THREE.MeshLambertMaterial({ color: 0x37474f });

        // Body
        const body = new THREE.Mesh(
            new THREE.BoxGeometry(2.0, 0.8, 2.8),
            bodyMat
        );
        body.castShadow    = true;
        body.receiveShadow = true;
        this.mesh.add(body);

        // Left track
        const trackGeo = new THREE.BoxGeometry(0.4, 0.65, 3.0);
        const lTrack = new THREE.Mesh(trackGeo, darkMat);
        lTrack.position.set(-1.15, -0.08, 0);
        lTrack.castShadow = true;
        this.mesh.add(lTrack);

        // Right track
        const rTrack = new THREE.Mesh(trackGeo, darkMat);
        rTrack.position.set(1.15, -0.08, 0);
        rTrack.castShadow = true;
        this.mesh.add(rTrack);

        // Turret group (rotates independently)
        this.turret = new THREE.Group();
        this.turret.position.set(0, 0.55, 0);

        const turretBody = new THREE.Mesh(
            new THREE.BoxGeometry(1.2, 0.65, 1.2),
            bodyMat
        );
        turretBody.castShadow = true;
        this.turret.add(turretBody);

        // Cannon
        const cannon = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 1.8, 8),
            cannonMat
        );
        cannon.rotation.x = Math.PI / 2;
        cannon.position.set(0, 0, -1.1);
        cannon.castShadow = true;
        this.turret.add(cannon);

        this.mesh.add(this.turret);

        // Store cannon tip offset in turret-local space (for bullet spawn)
        this._cannonOffset = new THREE.Vector3(0, 0, -2.1);
    }

    // ── getters ───────────────────────────────────────────────────

    get position() { return this.mesh.position; }

    /** Cannon-tip world position */
    get cannonTip() {
        const tip = this._cannonOffset.clone();
        tip.applyQuaternion(this.turret.getWorldQuaternion(new THREE.Quaternion()));
        tip.add(this.mesh.getWorldPosition(new THREE.Vector3()));
        tip.y = 0.9;
        return tip;
    }

    /** Current heading direction (unit vector on XZ plane) */
    get forward() {
        const dir = new THREE.Vector3(0, 0, -1);
        dir.applyQuaternion(this.mesh.quaternion);
        return dir;
    }

    // ── movement ──────────────────────────────────────────────────

    /**
     * Attempt to move the tank by (dx, dz).
     * Returns the clamped position so the caller can do wall-collision.
     */
    move(dx, dz) {
        this.mesh.position.x += dx;
        this.mesh.position.z += dz;
    }

    rotate(angle) {
        this.mesh.rotation.y += angle;
    }

    /** Aim turret toward a world-space target point. */
    aimAt(targetPos) {
        const dir = new THREE.Vector3()
            .subVectors(targetPos, this.mesh.position);
        dir.y = 0;
        if (dir.lengthSq() < 0.001) return;
        dir.normalize();

        const bodyAngle  = this.mesh.rotation.y;
        const targetAngle = Math.atan2(dir.x, dir.z);
        this.turret.rotation.y = targetAngle - bodyAngle;
    }

    /** Aim turret in same direction as body (used for bots). */
    aimForward() {
        this.turret.rotation.y = 0;
    }

    // ── shooting ──────────────────────────────────────────────────

    /**
     * Fire a bullet from the cannon tip.
     * @returns {THREE.Mesh|null} the bullet mesh, or null if couldn't fire
     */
    shoot() {
        const origin = this.cannonTip;

        // Direction = turret world forward
        const dir = new THREE.Vector3(0, 0, -1);
        const q = new THREE.Quaternion();
        this.turret.getWorldQuaternion(q);
        dir.applyQuaternion(q);
        dir.y = 0;
        dir.normalize();

        const bullet = new THREE.Mesh(
            Tank._bulletGeo(),
            Tank._bulletMat()
        );
        bullet.position.copy(origin);
        bullet.castShadow = false;

        bullet.userData = {
            velocity: dir.multiplyScalar(this.bulletSpeed),
            life:     this.bulletLifetime,
            owner:    this
        };

        this.scene.add(bullet);
        this.bullets.push(bullet);
        return bullet;
    }

    static _bulletGeo() {
        if (!Tank.__bulletGeo) {
            Tank.__bulletGeo = new THREE.SphereGeometry(0.18, 6, 6);
        }
        return Tank.__bulletGeo;
    }

    static _bulletMat() {
        if (!Tank.__bulletMat) {
            Tank.__bulletMat = new THREE.MeshBasicMaterial({ color: 0xffeb3b });
        }
        return Tank.__bulletMat;
    }

    // ── damage / death ────────────────────────────────────────────

    takeDamage(amount) {
        if (!this.alive) return;
        this.health = Math.max(0, this.health - amount);
        if (this.health <= 0) this._die();
    }

    _die() {
        this.alive = false;
        this.scene.remove(this.mesh);
    }

    // ── update ────────────────────────────────────────────────────

    /**
     * Update bullet positions; remove expired/hit bullets.
     * @param {number} dt  delta-time in seconds
     * @param {Function} onHit  callback(bullet) when bullet should be removed
     */
    updateBullets(dt, onHit) {
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            const b = this.bullets[i];
            b.userData.life -= dt;
            b.position.addScaledVector(b.userData.velocity, dt);

            if (b.userData.life <= 0) {
                this.scene.remove(b);
                this.bullets.splice(i, 1);
                if (onHit) onHit(b, false);
            }
        }
    }

    /** Remove a specific bullet from scene and pool. */
    removeBullet(bullet) {
        const idx = this.bullets.indexOf(bullet);
        if (idx !== -1) {
            this.scene.remove(bullet);
            this.bullets.splice(idx, 1);
        }
    }

    /** Clean up everything from the scene. */
    destroy() {
        this.scene.remove(this.mesh);
        for (const b of this.bullets) this.scene.remove(b);
        this.bullets = [];
    }
}

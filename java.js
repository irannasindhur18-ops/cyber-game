// Sound Synthesizer using Web Audio API
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.bgmOsc = null;
        this.bgmGain = null;
        this.isPlayingBGM = false;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playJump() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.ctx.currentTime + 0.15);
        
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.15);
    }

    playCoin() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(987.77, this.ctx.currentTime); // B5
        osc.frequency.setValueAtTime(1318.51, this.ctx.currentTime + 0.08); // E6
        
        gain.gain.setValueAtTime(0.25, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.25);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.25);
    }

    playPowerup() {
        if (!this.ctx) return;
        const notes = [330, 392, 493, 587, 659];
        notes.forEach((freq, index) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.type = 'sine';
            osc.frequency.value = freq;
            
            const startTime = this.ctx.currentTime + index * 0.05;
            gain.gain.setValueAtTime(0.2, startTime);
            gain.gain.linearRampToValueAtTime(0.01, startTime + 0.1);
            
            osc.start(startTime);
            osc.stop(startTime + 0.1);
        });
    }

    playCrash() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.4);
        
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
        
        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
    }

    startBGM() {
        if (this.isPlayingBGM || !this.ctx) return;
        this.isPlayingBGM = true;
        this.step = 0;
        this.bgmInterval = setInterval(() => {
            if (!this.isPlayingBGM) return;
            const notes = [110, 110, 146.83, 130.81, 110, 110, 164.81, 146.83];
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.type = 'square';
            osc.frequency.value = notes[this.step % notes.length];
            
            gain.gain.setValueAtTime(0.05, this.ctx.currentTime);
            gain.gain.linearRampToValueAtTime(0.001, this.ctx.currentTime + 0.12);
            
            osc.start();
            osc.stop(this.ctx.currentTime + 0.12);
            this.step++;
        }, 150);
    }

    stopBGM() {
        this.isPlayingBGM = false;
        if (this.bgmInterval) clearInterval(this.bgmInterval);
    }
}

// Main Game Logic
class Game {
    constructor() {
        this.container = document.getElementById('game-container');
        this.lanes = [-3, 0, 3];
        this.currentLane = 1; // 0: Left, 1: Middle, 2: Right
        
        this.score = 0;
        this.coins = 0;
        this.highScore = localStorage.getItem('runner_high_score') || 0;
        
        this.baseSpeed = 0.45;
        this.speed = this.baseSpeed;
        this.gameState = 'MENU'; // MENU, PLAYING, GAMEOVER
        
        // Physics & Jump
        this.playerY = 0;
        this.velocityY = 0;
        this.gravity = -0.018;
        this.jumpStrength = 0.42;
        this.isJumping = false;

        // Camera Shake
        this.shakeDuration = 0;

        // Power-ups state
        this.powerups = {
            speed: 0,
            shield: false,
            magnet: 0
        };

        // Entities
        this.obstacles = [];
        this.coinsList = [];
        this.powerupItems = [];
        this.scenery = [];
        this.roadStripes = [];

        this.spawnTimer = 0;
        this.coinSpawnTimer = 0;
        this.powerupSpawnTimer = 0;

        this.sound = new SoundSystem();

        this.initThree();
        this.buildScene();
        this.bindEvents();
        this.updateUI();
        this.animate();
    }

    initThree() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e17);
        this.scene.fog = new THREE.FogExp2(0x0a0e17, 0.012);

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 200);
        this.camera.position.set(0, 4.5, 9);
        this.camera.lookAt(0, 1.5, -5);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.container.appendChild(this.renderer.domElement);

        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(20, 40, 20);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 1024;
        dirLight.shadow.mapSize.height = 1024;
        dirLight.shadow.camera.near = 0.5;
        dirLight.shadow.camera.far = 150;
        dirLight.shadow.camera.left = -20;
        dirLight.shadow.camera.right = 20;
        dirLight.shadow.camera.top = 20;
        dirLight.shadow.camera.bottom = -20;
        this.scene.add(dirLight);
    }

    buildScene() {
        // Road Ground
        const roadGeo = new THREE.PlaneGeometry(12, 300);
        const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
        this.road = new THREE.Mesh(roadGeo, roadMat);
        this.road.rotation.x = -Math.PI / 2;
        this.road.position.z = -100;
        this.road.receiveShadow = true;
        this.scene.add(this.road);

        // Sidewalks
        [-7, 7].forEach(x => {
            const sidewalkGeo = new THREE.BoxGeometry(2, 0.4, 300);
            const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x475569 });
            const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
            sidewalk.position.set(x, 0.2, -100);
            sidewalk.receiveShadow = true;
            this.scene.add(sidewalk);
        });

        // Road Lines (Dashed)
        const stripeGeo = new THREE.PlaneGeometry(0.2, 3);
        const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
        for (let z = 20; z > -200; z -= 8) {
            [-1.5, 1.5].forEach(x => {
                const stripe = new THREE.Mesh(stripeGeo, stripeMat);
                stripe.rotation.x = -Math.PI / 2;
                stripe.position.set(x, 0.01, z);
                this.scene.add(stripe);
                this.roadStripes.push(stripe);
            });
        }

        // Create Player
        this.playerGroup = new THREE.Group();
        
        // Body (Box placeholder styling for boy runner)
        const bodyGeo = new THREE.BoxGeometry(0.8, 1.2, 0.5);
        const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2563eb });
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.position.y = 0.9;
        body.castShadow = true;
        this.playerGroup.add(body);

        // Head
        const headGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
        const headMat = new THREE.MeshStandardMaterial({ color: 0xfcb386 });
        const head = new THREE.Mesh(headGeo, headMat);
        head.position.y = 1.75;
        head.castShadow = true;
        this.playerGroup.add(head);

        // Shield Mesh (Hidden by default)
        const shieldGeo = new THREE.SphereGeometry(1.2, 16, 16);
        const shieldMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.6 });
        this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
        this.shieldMesh.position.y = 1;
        this.shieldMesh.visible = false;
        this.playerGroup.add(this.shieldMesh);

        this.playerGroup.position.set(0, 0, 0);
        this.scene.add(this.playerGroup);

        // Generate Buildings along sides
        for (let z = 20; z > -200; z -= 15) {
            this.spawnBuilding(-12, z);
            this.spawnBuilding(12, z);
        }
    }

    spawnBuilding(x, z) {
        const height = 15 + Math.random() * 25;
        const geo = new THREE.BoxGeometry(6, height, 8);
        const colors = [0x0f172a, 0x1e1b4b, 0x172554, 0x111827];
        const mat = new THREE.MeshStandardMaterial({ 
            color: colors[Math.floor(Math.random() * colors.length)],
            roughness: 0.5 
        });
        const building = new THREE.Mesh(geo, mat);
        building.position.set(x, height / 2, z);
        building.castShadow = true;
        building.receiveShadow = true;
        this.scene.add(building);
        this.scenery.push(building);
    }

    bindEvents() {
        window.addEventListener('resize', () => this.onWindowResize());

        // Keyboard Controls
        window.addEventListener('keydown', (e) => {
            if (this.gameState !== 'PLAYING') return;
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.moveLane(-1);
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.moveLane(1);
            if ((e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w' || e.key === 'W') && !this.isJumping) this.jump();
        });

        // Mobile Touch / Swipe Controls
        let touchStartX = 0;
        let touchStartY = 0;
        window.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
        }, { passive: true });

        window.addEventListener('touchend', (e) => {
            if (this.gameState !== 'PLAYING') return;
            const diffX = e.changedTouches[0].clientX - touchStartX;
            const diffY = e.changedTouches[0].clientY - touchStartY;

            if (Math.abs(diffX) > Math.abs(diffY)) {
                if (Math.abs(diffX) > 30) {
                    if (diffX > 0) this.moveLane(1);
                    else this.moveLane(-1);
                }
            } else {
                if (diffY < -30 && !this.isJumping) this.jump();
            }
        }, { passive: true });

        // Screen Buttons
        document.getElementById('start-btn').addEventListener('click', () => this.startGame());
        document.getElementById('restart-btn').addEventListener('click', () => this.startGame());
    }

    moveLane(dir) {
        this.currentLane = THREE.MathUtils.clamp(this.currentLane + dir, 0, 2);
    }

    jump() {
        this.isJumping = true;
        this.velocityY = this.jumpStrength;
        this.sound.playJump();
    }

    startGame() {
        this.sound.init();
        this.sound.startBGM();

        // Reset state
        this.score = 0;
        this.coins = 0;
        this.speed = this.baseSpeed;
        this.currentLane = 1;
        this.playerGroup.position.set(0, 0, 0);
        this.playerY = 0;
        this.velocityY = 0;
        this.isJumping = false;
        this.powerups = { speed: 0, shield: false, magnet: 0 };

        // Clear existing objects
        this.obstacles.forEach(o => this.scene.remove(o.mesh));
        this.coinsList.forEach(c => this.scene.remove(c.mesh));
        this.powerupItems.forEach(p => this.scene.remove(p.mesh));
        this.obstacles = [];
        this.coinsList = [];
        this.powerupItems = [];

        this.gameState = 'PLAYING';
        document.getElementById('start-screen').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        this.updateUI();
    }

    gameOver() {
        this.gameState = 'GAMEOVER';
        this.sound.stopBGM();
        this.sound.playCrash();
        this.shakeDuration = 20;

        if (this.score > this.highScore) {
            this.highScore = Math.floor(this.score);
            localStorage.setItem('runner_high_score', this.highScore);
        }

        document.getElementById('final-score').innerText = Math.floor(this.score);
        document.getElementById('final-coins').innerText = this.coins;
        document.getElementById('game-over-screen').classList.remove('hidden');
    }

    spawnObstacle() {
        const lane = Math.floor(Math.random() * 3);
        const type = Math.random();
        let mesh;

        if (type < 0.35) {
            // Car
            mesh = new THREE.Group();
            const body = new THREE.Mesh(
                new THREE.BoxGeometry(1.6, 0.8, 3),
                new THREE.MeshStandardMaterial({ color: 0xef4444 })
            );
            body.position.y = 0.5;
            body.castShadow = true;
            mesh.add(body);
        } else if (type < 0.65) {
            // Bus
            mesh = new THREE.Group();
            const body = new THREE.Mesh(
                new THREE.BoxGeometry(1.8, 1.8, 5.5),
                new THREE.MeshStandardMaterial({ color: 0xeab308 })
            );
            body.position.y = 1;
            body.castShadow = true;
            mesh.add(body);
        } else if (type < 0.85) {
            // Police Car
            mesh = new THREE.Group();
            const body = new THREE.Mesh(
                new THREE.BoxGeometry(1.6, 0.8, 3),
                new THREE.MeshStandardMaterial({ color: 0x0f172a })
            );
            body.position.y = 0.5;
            body.castShadow = true;
            mesh.add(body);
            
            const lights = new THREE.Mesh(
                new THREE.BoxGeometry(0.8, 0.2, 0.3),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
            );
            lights.position.set(0, 1, 0);
            mesh.add(lights);
        } else {
            // Roadblock
            mesh = new THREE.Mesh(
                new THREE.BoxGeometry(2.2, 0.8, 0.4),
                new THREE.MeshStandardMaterial({ color: 0xf97316 })
            );
            mesh.position.y = 0.4;
            mesh.castShadow = true;
        }

        mesh.position.set(this.lanes[lane], 0, -120);
        this.scene.add(mesh);
        this.obstacles.push({ mesh, lane, z: -120, box: new THREE.Box3() });
    }

    spawnCoin() {
        const lane = Math.floor(Math.random() * 3);
        const count = 3 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
            const geo = new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16);
            const mat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.8, roughness: 0.2 });
            const coin = new THREE.Mesh(geo, mat);
            coin.rotation.x = Math.PI / 2;
            coin.position.set(this.lanes[lane], 0.8, -100 - (i * 2.5));
            coin.castShadow = true;
            this.scene.add(coin);
            this.coinsList.push({ mesh: coin });
        }
    }

    spawnPowerup() {
        const lane = Math.floor(Math.random() * 3);
        const types = ['speed', 'shield', 'magnet'];
        const type = types[Math.floor(Math.random() * types.length)];

        const colors = { speed: 0x22c55e, shield: 0x38bdf8, magnet: 0xa855f7 };
        const geo = new THREE.OctahedronGeometry(0.5);
        const mat = new THREE.MeshStandardMaterial({ color: colors[type], emissive: colors[type], emissiveIntensity: 0.5 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(this.lanes[lane], 1, -110);

        this.scene.add(mesh);
        this.powerupItems.push({ mesh, type });
    }

    updateUI() {
        document.getElementById('score').innerText = Math.floor(this.score);
        document.getElementById('coins').innerText = `?? ${this.coins}`;
        document.getElementById('high-score').innerText = this.highScore;

        const pContainer = document.getElementById('powerup-status');
        pContainer.innerHTML = '';
        if (this.powerups.speed > 0) pContainer.innerHTML += `<div class="powerup-badge">? SPEED BOOST</div>`;
        if (this.powerups.shield) pContainer.innerHTML += `<div class="powerup-badge">??? SHIELD ACTIVE</div>`;
        if (this.powerups.magnet > 0) pContainer.innerHTML += `<div class="powerup-badge">?? MAGNET</div>`;

        this.shieldMesh.visible = this.powerups.shield;
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (this.gameState === 'PLAYING') {
            this.updateGame();
        }

        // Camera Shake effect
        if (this.shakeDuration > 0) {
            this.camera.position.x = (Math.random() - 0.5) * 0.4;
            this.camera.position.y = 4.5 + (Math.random() - 0.5) * 0.4;
            this.shakeDuration--;
        } else {
            this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, 0, 0.1);
            this.camera.position.y = 4.5;
        }

        this.renderer.render(this.scene, this.camera);
    }

    updateGame() {
        // Difficulty and Speed scaling
        const activeSpeed = (this.baseSpeed + (this.score * 0.00005)) * (this.powerups.speed > 0 ? 1.5 : 1.0);
        this.score += activeSpeed * 0.5;

        // Decrement Power-ups duration
        if (this.powerups.speed > 0) this.powerups.speed--;
        if (this.powerups.magnet > 0) this.powerups.magnet--;

        // Player Smooth Lane Interpolation
        const targetX = this.lanes[this.currentLane];
        this.playerGroup.position.x = THREE.MathUtils.lerp(this.playerGroup.position.x, targetX, 0.2);

        // Player Jump Physics
        if (this.isJumping) {
            this.playerY += this.velocityY;
            this.velocityY += this.gravity;
            if (this.playerY <= 0) {
                this.playerY = 0;
                this.isJumping = false;
                this.velocityY = 0;
            }
        }
        this.playerGroup.position.y = this.playerY;

        // Move Road Stripes
        this.roadStripes.forEach(stripe => {
            stripe.position.z += activeSpeed;
            if (stripe.position.z > 20) stripe.position.z -= 220;
        });

        // Move Scenery
        this.scenery.forEach(b => {
            b.position.z += activeSpeed;
            if (b.position.z > 20) b.position.z -= 220;
        });

        // Spawn Timers
        this.spawnTimer += activeSpeed;
        if (this.spawnTimer > 12) {
            this.spawnObstacle();
            this.spawnTimer = 0;
        }

        this.coinSpawnTimer += activeSpeed;
        if (this.coinSpawnTimer > 25) {
            this.spawnCoin();
            this.coinSpawnTimer = 0;
        }

        this.powerupSpawnTimer += activeSpeed;
        if (this.powerupSpawnTimer > 80) {
            this.spawnPowerup();
            this.powerupSpawnTimer = 0;
        }

        // Bounding box for player
        const playerBox = new THREE.Box3().setFromObject(this.playerGroup);

        // Update & Check Obstacles
        for (let i = this.obstacles.length - 1; i >= 0; i--) {
            const obs = this.obstacles[i];
            obs.mesh.position.z += activeSpeed;
            obs.box.setFromObject(obs.mesh);

            // Collision check
            if (playerBox.intersectsBox(obs.box)) {
                if (this.powerups.shield) {
                    this.powerups.shield = false;
                    this.scene.remove(obs.mesh);
                    this.obstacles.splice(i, 1);
                    this.sound.playCrash();
                    this.shakeDuration = 10;
                    continue;
                } else {
                    this.gameOver();
                    return;
                }
            }

            // Remove out of bounds
            if (obs.mesh.position.z > 10) {
                this.scene.remove(obs.mesh);
                this.obstacles.splice(i, 1);
            }
        }

        // Update & Check Coins
        for (let i = this.coinsList.length - 1; i >= 0; i--) {
            const coin = this.coinsList[i];
            coin.mesh.rotation.z += 0.05;

            // Magnet effect
            if (this.powerups.magnet > 0 && coin.mesh.position.z > -30) {
                coin.mesh.position.x = THREE.MathUtils.lerp(coin.mesh.position.x, this.playerGroup.position.x, 0.15);
                coin.mesh.position.y = THREE.MathUtils.lerp(coin.mesh.position.y, this.playerGroup.position.y + 0.8, 0.15);
            }

            coin.mesh.position.z += activeSpeed;

            const coinBox = new THREE.Box3().setFromObject(coin.mesh);
            if (playerBox.intersectsBox(coinBox)) {
                this.coins += 1;
                this.score += 50;
                this.sound.playCoin();
                this.scene.remove(coin.mesh);
                this.coinsList.splice(i, 1);
                continue;
            }

            if (coin.mesh.position.z > 10) {
                this.scene.remove(coin.mesh);
                this.coinsList.splice(i, 1);
            }
        }

        // Update & Check Power-ups
        for (let i = this.powerupItems.length - 1; i >= 0; i--) {
            const item = this.powerupItems[i];
            item.mesh.rotation.y += 0.04;
            item.mesh.position.z += activeSpeed;

            const itemBox = new THREE.Box3().setFromObject(item.mesh);
            if (playerBox.intersectsBox(itemBox)) {
                this.sound.playPowerup();
                if (item.type === 'speed') this.powerups.speed = 300;
                if (item.type === 'shield') this.powerups.shield = true;
                if (item.type === 'magnet') this.powerups.magnet = 400;

                this.scene.remove(item.mesh);
                this.powerupItems.splice(i, 1);
                continue;
            }

            if (item.mesh.position.z > 10) {
                this.scene.remove(item.mesh);
                this.powerupItems.splice(i, 1);
            }
        }

        this.updateUI();
    }
}

// Start Game Instance on Load
window.addEventListener('DOMContentLoaded', () => {
    new Game();
});
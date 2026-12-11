// === НАСТРОЙКИ И ГЛОБАЛЬНЫЕ ПЕРЕМЕННЫЕ ===
let scene, camera, renderer;
let player = {
    hp: 100,
    money: 800,
    velocity: new THREE.Vector3(),
    canJump: false,
    height: 1.7,
    speed: 10
};

let controls = { forward: false, backward: false, left: false, right: false };
let isLocked = false;
let isShopOpen = false;
let yaw = 0, pitch = 0;

// Оружие
const WEAPONS = {
    usp: { name: 'USP-S', damage: 25, rate: 250, clip: 12, maxClip: 12, reserve: 36, auto: false, price: 0, color: 0x333333 },
    glock: { name: 'Glock-18', damage: 22, rate: 180, clip: 20, maxClip: 20, reserve: 60, auto: false, price: 200, color: 0x222222 },
    deagle: { name: 'Desert Eagle', damage: 65, rate: 450, clip: 7, maxClip: 7, reserve: 28, auto: false, price: 700, color: 0xc0c0c0 },
    mp5: { name: 'MP5-SD', damage: 24, rate: 100, clip: 30, maxClip: 30, reserve: 90, auto: true, price: 1500, color: 0x1e293b },
    ak47: { name: 'AKR (AK-47)', damage: 45, rate: 120, clip: 30, maxClip: 30, reserve: 90, auto: true, price: 2700, color: 0x854d0e },
    awp: { name: 'AWM', damage: 120, rate: 1100, clip: 5, maxClip: 5, reserve: 15, auto: false, price: 4750, color: 0x166534 }
};

let inventory = [JSON.parse(JSON.stringify(WEAPONS.usp)), null];
let currentSlot = 0;
let lastShotTime = 0;
let isMouseDown = false;
let isReloading = false;
let gunMesh;

// Объекты мира
let walls = [];
let bots = [];
let tracers = [];

// === ИНИЦИАЛИЗАЦИЯ 3D СЦЕНЫ ===
function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87ceeb);
    scene.fog = new THREE.FogExp2(0x87ceeb, 0.012);

    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, player.height, 25);

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(renderer.domElement);

    // Освещение (Реалистичное солнце + заполняющий свет)
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.6);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff5e4, 1.1);
    dirLight.position.set(30, 60, 30);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 150;
    const d = 45;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    buildMap();
    createGunModel();
    
    // Спавним 5 ботов
    for (let i = 0; i < 5; i++) {
        spawnBot();
    }

    setupEvents();
    updateHUD();
    animate();
}

// === ПОСТРОЕНИЕ КАРТЫ В СТИЛЕ SANDSTONE ===
function buildMap() {
    const floorGeo = new THREE.PlaneGeometry(100, 100);
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0xd6b88d, 
        roughness: 0.85,
        metalness: 0.05
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.8 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.6 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.3, metalness: 0.7 });

    function addBox(x, y, z, w, h, d, mat) {
        const geo = new THREE.BoxGeometry(w, h, d);
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        scene.add(mesh);
        walls.push(new THREE.Box3().setFromObject(mesh));
    }

    // Периметр карты
    addBox(0, 4, -45, 90, 8, 2, wallMat);
    addBox(0, 4, 45, 90, 8, 2, wallMat);
    addBox(-45, 4, 0, 2, 8, 90, wallMat);
    addBox(45, 4, 0, 2, 8, 90, wallMat);

    // Тактические укрытия (ящики, стены, плент)
    addBox(0, 1.5, 0, 6, 3, 6, wallMat);
    addBox(-12, 1.2, -10, 2.4, 2.4, 2.4, crateMat);
    addBox(-12, 3.6, -10, 2.2, 2.4, 2.2, crateMat);
    addBox(14, 1.2, 8, 3, 2.4, 3, crateMat);
    addBox(15, 1.5, -18, 10, 3, 1.5, wallMat);
    addBox(-18, 1.5, 15, 1.5, 3, 12, wallMat);
    addBox(0, 1.2, -25, 4, 2.4, 2, metalMat);
    addBox(25, 1.2, -5, 2.5, 2.4, 2.5, crateMat);
}

// === 3D МОДЕЛЬ ОРУЖИЯ В РУКАХ ===
function createGunModel() {
    if (gunMesh) camera.remove(gunMesh);
    
    const w = inventory[currentSlot];
    gunMesh = new THREE.Group();

    const bodyGeo = new THREE.BoxGeometry(0.08, 0.12, 0.45);
    const bodyMat = new THREE.MeshStandardMaterial({ color: w.color, metalness: 0.7, roughness: 0.25 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    gunMesh.add(body);

    const barrelGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.3, 12);
    const barrelMat = new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.2 });
    const barrel = new THREE.Mesh(barrelGeo, barrelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.3);
    gunMesh.add(barrel);

    gunMesh.position.set(0.28, -0.24, -0.5);
    camera.add(gunMesh);
    scene.add(camera);
}

// === СОЗДАНИЕ 3D БОТА (ГЛАДКИЕ МОДЕЛИ) ===
function spawnBot() {
    const botGroup = new THREE.Group();

    // Тело (Бронежилет)
    const torsoGeo = new THREE.CylinderGeometry(0.32, 0.28, 1.0, 16);
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 });
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.y = 0.9;
    torso.castShadow = true;
    botGroup.add(torso);

    // Голова (Сфера — никакой пиксельности)
    const headGeo = new THREE.SphereGeometry(0.22, 20, 20);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.6 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.62;
    head.castShadow = true;
    botGroup.add(head);

    // Оружие бота
    const botGun = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x111111 })
    );
    botGun.position.set(0.3, 1.1, 0.25);
    botGroup.add(botGun);

    // Случайная позиция спавна
    let x, z;
    do {
        x = (Math.random() - 0.5) * 70;
        z = (Math.random() - 0.5) * 70;
    } while (Math.hypot(x - camera.position.x, z - camera.position.z) < 15);

    botGroup.position.set(x, 0, z);
    scene.add(botGroup);

    bots.push({
        mesh: botGroup,
        head: head,
        torso: torso,
        hp: 100,
        speed: 4.5 + Math.random() * 1.5,
        dir: new THREE.Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).normalize(),
        changeDirTimer: 0,
        lastShot: 0
    });
}

// === СТРЕЛЬБА И ТРАССЕРЫ ===
function shoot() {
    const now = performance.now();
    const weapon = inventory[currentSlot];

    if (isReloading || now - lastShotTime < weapon.rate) return;
    if (weapon.clip <= 0) {
        reload();
        return;
    }

    lastShotTime = now;
    weapon.clip--;
    updateHUD();

    // Анимация отдачи
    gunMesh.position.z += 0.08;
    gunMesh.rotation.x += 0.08;

    // Raycast из центра экрана
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // Собираем хитбоксы ботов
    let targets = [];
    bots.forEach((b, idx) => {
        b.head.userData = { botIndex: idx, isHead: true };
        b.torso.userData = { botIndex: idx, isHead: false };
        targets.push(b.head, b.torso);
    });

    const intersects = raycaster.intersectObjects(targets);
    let endPoint = raycaster.ray.origin.clone().add(raycaster.ray.direction.clone().multiplyScalar(80));

    if (intersects.length > 0) {
        const hit = intersects[0];
        endPoint = hit.point;
        const { botIndex, isHead } = hit.object.userData;
        const bot = bots[botIndex];

        if (bot) {
            const dmg = isHead ? weapon.damage * 2.5 : weapon.damage;
            bot.hp -= dmg;
            showHitmarker(isHead);

            if (bot.hp <= 0) {
                killBot(botIndex, isHead);
            }
        }
    }

    // Визуальный трассер пули
    createTracer(gunMesh.getWorldPosition(new THREE.Vector3()), endPoint, 0xffd700);
}

function createTracer(start, end, color) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({ color: color, transparent: true, opacity: 0.8 });
    const line = new THREE.Line(geo, mat);
    scene.add(line);
    tracers.push({ line, life: 0.08 });
}

function showHitmarker(isHead) {
    const hm = document.getElementById('hitmarker');
    hm.style.color = isHead ? '#ff9d00' : '#ff2a2a';
    hm.style.opacity = 1;
    setTimeout(() => hm.style.opacity = 0, 120);
}

function killBot(index, isHead) {
    const bot = bots[index];
    scene.remove(bot.mesh);
    bots.splice(index, 1);

    // Награда за убийство
    const reward = isHead ? 450 : 300;
    player.money += reward;
    updateHUD();

    // Киллфид
    const feed = document.getElementById('killfeed');
    const msg = document.createElement('div');
    msg.className = 'kill-msg';
    msg.innerHTML = `Вы [${inventory[currentSlot].name}] ${isHead ? '🎯 В ГОЛОВУ' : ''} <b>Бот</b> (+$${reward})`;
    feed.appendChild(msg);
    setTimeout(() => msg.remove(), 3500);

    // Спавн нового бота через 2 сек
    setTimeout(spawnBot, 2000);
}

function reload() {
    const w = inventory[currentSlot];
    if (isReloading || w.clip === w.maxClip || w.reserve <= 0) return;
    isReloading = true;
    document.getElementById('weapon-name').innerText = 'ПЕРЕЗАРЯДКА...';

    setTimeout(() => {
        const needed = w.maxClip - w.clip;
        const load = Math.min(needed, w.reserve);
        w.clip += load;
        w.reserve -= load;
        isReloading = false;
        updateHUD();
    }, 1200);
}

// === МАГАЗИН (КЛАВИША B) ===
function toggleBuyMenu() {
    if (!isLocked && !isShopOpen) return;
    isShopOpen = !isShopOpen;
    const menu = document.getElementById('buy-menu');

    if (isShopOpen) {
        document.exitPointerLock();
        document.getElementById('shop-money').innerText = player.money;
        menu.classList.remove('hidden');
    } else {
        menu.classList.add('hidden');
        document.body.requestPointerLock();
    }
}

window.buyWeapon = function(key) {
    if (key === 'armor') {
        if (player.money >= 650 && player.hp < 150) {
            player.money -= 650;
            player.hp = Math.min(150, player.hp + 50);
            updateHUD();
            document.getElementById('shop-money').innerText = player.money;
        }
        return;
    }

    const item = WEAPONS[key];
    if (player.money >= item.price) {
        player.money -= item.price;
        const newGun = JSON.parse(JSON.stringify(item));
        
        if (key === 'glock' || key === 'deagle') {
            inventory[0] = newGun;
            currentSlot = 0;
        } else {
            inventory[1] = newGun;
            currentSlot = 1;
        }

        createGunModel();
        updateHUD();
        toggleBuyMenu();
    }
};

// === ОБНОВЛЕНИЕ ЛОГИКИ И ИИ БОТОВ ===
function updateBots(dt) {
    const now = performance.now();

    bots.forEach(bot => {
        const distToPlayer = bot.mesh.position.distanceTo(camera.position);
        bot.mesh.lookAt(camera.position.x, 0, camera.position.z);

        // Движение бота
        bot.changeDirTimer -= dt;
        if (bot.changeDirTimer <= 0) {
            bot.dir.set(Math.random() - 0.5, 0, Math.random() - 0.5).normalize();
            bot.changeDirTimer = 1.5 + Math.random() * 2;
        }

        const nextPos = bot.mesh.position.clone().addScaledVector(bot.dir, bot.speed * dt);
        if (Math.abs(nextPos.x) < 42 && Math.abs(nextPos.z) < 42) {
            bot.mesh.position.copy(nextPos);
        } else {
            bot.dir.negate();
        }

        // Стрельба бота по игроку
        if (distToPlayer < 35 && now - bot.lastShot > 1400) {
            bot.lastShot = now;
            const botPos = bot.mesh.position.clone().add(new THREE.Vector3(0, 1.3, 0));
            const targetPos = camera.position.clone().add(new THREE.Vector3(
                (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 1.5,
                (Math.random() - 0.5) * 1.5
            ));

            createTracer(botPos, targetPos, 0xff3333);

            // Шанс попадания бота
            if (Math.random() < 0.35) {
                player.hp -= 12;
                updateHUD();
                if (player.hp <= 0) {
                    alert('Вы погибли! Нажмите ОК для возрождения.');
                    player.hp = 100;
                    player.money = 800;
                    camera.position.set(0, player.height, 25);
                    updateHUD();
                }
            }
        }
    });
}

function updateHUD() {
    const w = inventory[currentSlot];
    document.getElementById('hp-val').innerText = player.hp;
    document.getElementById('money-val').innerText = player.money;
    document.getElementById('weapon-name').innerText = w.name;
    document.getElementById('ammo-clip').innerText = w.clip;
    document.getElementById('ammo-reserve').innerText = w.reserve;
}

// === УПРАВЛЕНИЕ И СОБЫТИЯ ===
function setupEvents() {
    const blocker = document.getElementById('blocker');

    blocker.addEventListener('click', () => {
        document.body.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
        isLocked = document.pointerLockElement === document.body;
        if (!isShopOpen) {
            blocker.style.display = isLocked ? 'none' : 'flex';
        }
    });

    document.addEventListener('mousemove', (e) => {
        if (!isLocked) return;
        yaw -= e.movementX * 0.0022;
        pitch -= e.movementY * 0.0022;
        pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, pitch));
        camera.rotation.order = 'YXZ';
        camera.rotation.y = yaw;
        camera.rotation.x = pitch;
    });

    document.addEventListener('mousedown', (e) => {
        if (!isLocked || e.button !== 0) return;
        isMouseDown = true;
        shoot();
    });

    document.addEventListener('mouseup', () => isMouseDown = false);

    document.addEventListener('keydown', (e) => {
        switch (e.code) {
            case 'KeyW': controls.forward = true; break;
            case 'KeyS': controls.backward = true; break;
            case 'KeyA': controls.left = true; break;
            case 'KeyD': controls.right = true; break;
            case 'Space':
                if (player.canJump) {
                    player.velocity.y = 7.5;
                    player.canJump = false;
                }
                break;
            case 'KeyR': reload(); break;
            case 'KeyB': toggleBuyMenu(); break;
            case 'Digit1':
                if (inventory[1]) { currentSlot = 1; createGunModel(); updateHUD(); }
                break;
            case 'Digit2':
                currentSlot = 0; createGunModel(); updateHUD();
                break;
        }
    });

    document.addEventListener('keyup', (e) => {
        switch (e.code) {
            case 'KeyW': controls.forward = false; break;
            case 'KeyS': controls.backward = false; break;
            case 'KeyA': controls.left = false; break;
            case 'KeyD': controls.right = false; break;
        }
    });

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

// === ГЛАВНЫЙ ИГРОВОЙ ЦИКЛ ===
let prevTime = performance.now();

function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const dt = Math.min((time - prevTime) / 1000, 0.1);
    prevTime = time;

    if (isLocked) {
        if (isMouseDown && inventory[currentSlot].auto) {
            shoot();
        }

        gunMesh.position.z += (-0.5 - gunMesh.position.z) * 15 * dt;
        gunMesh.rotation.x += (0 - gunMesh.rotation.x) * 15 * dt;

        const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const moveDir = new THREE.Vector3();

        if (controls.forward) moveDir.add(forward);
        if (controls.backward) moveDir.sub(forward);
        if (controls.right) moveDir.add(right);
        if (controls.left) moveDir.sub(right);
        moveDir.normalize();

        camera.position.addScaledVector(moveDir, player.speed * dt);

        camera.position.x = Math.max(-42, Math.min(42, camera.position.x));
        camera.position.z = Math.max(-42, Math.min(42, camera.position.z));

        player.velocity.y -= 20 * dt;
        camera.position.y += player.velocity.y * dt;

        if (camera.position.y <= player.height) {
            camera.position.y = player.height;
            player.velocity.y = 0;
            player.canJump = true;
        }

        updateBots(dt);
    }

    for (let i = tracers.length - 1; i >= 0; i--) {
        tracers[i].life -= dt;
        if (tracers[i].life <= 0) {
            scene.remove(tracers[i].line);
            tracers.splice(i, 1);
        }
    }

    renderer.render(scene, camera);
}

init();

/**
 * Edify 3D Spatial Computing Simulation & Cognitive AI Mentor
 * Implements WebGL / Three.js 3D Digital Twin, Diegetic UI, Sockets & Interactors,
 * Procedural DAG validation, and 3D Holographic Ghost Hints.
 * 
 * Based on Project Report by Uday Aggarwal, CGC COE Landran
 */

class EdifySimulation {
    constructor() {
        this.container = document.getElementById('canvas-container');
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        
        // Active Machine & Session State
        this.currentModuleId = 'cnc_machining';
        this.sessionData = null;
        this.activeNode = null;
        this.selectedTool = 'PPE_KIT';
        this.ghostActive = false;
        this.ghostModel = null;
        this.clock = new THREE.Clock();
        this.audioEnabled = true;
        this.speechSynth = window.speechSynthesis;
        
        // Machine Components References
        this.machineGroup = new THREE.Group();
        this.animatedParts = {};
        this.socketMarkers = [];
        this.particles = [];
        
        // Sockets coordinate definitions for raycasting / interaction
        this.sockets = {};
        
        // Inactivity Timer for Table 7.2 (Assistance > 15 seconds)
        this.inactivitySeconds = 0;
        this.inactivityInterval = null;

        this.init();
    }

    async init() {
        this.initAudioContext();
        this.setupThreeScene();
        this.setupLights();
        this.setupEnvironment();
        this.setupEventListeners();
        
        // Start simulation session with backend
        await this.loadModule(this.currentModuleId);
        
        // Render Loop
        this.animate = this.animate.bind(this);
        requestAnimationFrame(this.animate);

        // Start 15s Inactivity Watcher (Table 7.2: Inactivity > 15s triggers Ghost Hint)
        this.startInactivityWatcher();
    }

    initAudioContext() {
        try {
            const AudioContext = window.AudioContext || window.webkitAudioContext;
            this.audioCtx = new AudioContext();
        } catch (e) {
            console.warn("Web Audio not supported", e);
        }
    }

    playTone(frequency, type = 'sine', duration = 0.2) {
        if (!this.audioEnabled || !this.audioCtx) return;
        try {
            if (this.audioCtx.state === 'suspended') {
                this.audioCtx.resume();
            }
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(frequency, this.audioCtx.currentTime);
            gain.gain.setValueAtTime(0.15, this.audioCtx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);
            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start();
            osc.stop(this.audioCtx.currentTime + duration);
        } catch (e) {
            // Ignore audio interruptions
        }
    }

    playSuccessSound() {
        this.playTone(523.25, 'sine', 0.15); // C5
        setTimeout(() => this.playTone(659.25, 'sine', 0.15), 120); // E5
        setTimeout(() => this.playTone(783.99, 'sine', 0.3), 240); // G5
    }

    playWarningSound() {
        this.playTone(220, 'sawtooth', 0.25);
        setTimeout(() => this.playTone(196, 'sawtooth', 0.35), 200);
    }

    speakMentor(text) {
        if (!this.audioEnabled || !this.speechSynth) return;
        try {
            this.speechSynth.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.rate = 1.05;
            utterance.pitch = 1.0;
            // Pick an English voice if available
            const voices = this.speechSynth.getVoices();
            const preferred = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha')));
            if (preferred) utterance.voice = preferred;
            this.speechSynth.speak(utterance);
        } catch (e) {
            console.log("Speech synthesis error", e);
        }
    }

    setupThreeScene() {
        const width = this.container.clientWidth;
        const height = this.container.clientHeight;

        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0e17);
        this.scene.fog = new THREE.FogExp2(0x0a0e17, 0.08);

        this.camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
        this.camera.position.set(0, 1.8, 3.2);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
        this.renderer.setSize(width, height);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;

        this.container.appendChild(this.renderer.domElement);

        this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2 + 0.05; // Don't go below floor
        this.controls.minDistance = 0.8;
        this.controls.maxDistance = 6.0;
        this.controls.target.set(0, 1.3, 0);

        this.scene.add(this.machineGroup);
    }

    setupLights() {
        const ambientLight = new THREE.AmbientLight(0x405070, 1.2);
        this.scene.add(ambientLight);

        // Main industrial key light
        const mainLight = new THREE.DirectionalLight(0xffffff, 2.0);
        mainLight.position.set(3, 5, 4);
        mainLight.castShadow = true;
        mainLight.shadow.mapSize.width = 2048;
        mainLight.shadow.mapSize.height = 2048;
        mainLight.shadow.bias = -0.0005;
        this.scene.add(mainLight);

        // Fill cyan backlight for sci-fi / diegetic XR atmosphere
        const rimCyan = new THREE.DirectionalLight(0x00f0ff, 1.0);
        rimCyan.position.set(-3, 3, -3);
        this.scene.add(rimCyan);

        // Overhead workstation spotlight
        const spot = new THREE.SpotLight(0xffffff, 2.5, 8, Math.PI / 4, 0.3);
        spot.position.set(0, 4, 0.5);
        spot.target.position.set(0, 1.2, 0);
        this.scene.add(spot);
        this.scene.add(spot.target);
    }

    setupEnvironment() {
        // High-tech industrial floor grid
        const gridHelper = new THREE.GridHelper(12, 24, 0x00f0ff, 0x1e293b);
        gridHelper.position.y = 0.001;
        this.scene.add(gridHelper);

        const floorGeo = new THREE.PlaneGeometry(16, 16);
        const floorMat = new THREE.MeshStandardMaterial({
            color: 0x070b14,
            roughness: 0.8,
            metalness: 0.2
        });
        const floor = new THREE.Mesh(floorGeo, floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // Laboratory back wall with hazard stripes
        const wallGeo = new THREE.PlaneGeometry(16, 6);
        const wallMat = new THREE.MeshStandardMaterial({
            color: 0x0f172a,
            roughness: 0.9,
            metalness: 0.1
        });
        const backWall = new THREE.Mesh(wallGeo, wallMat);
        backWall.position.set(0, 3, -4);
        backWall.receiveShadow = true;
        this.scene.add(backWall);
    }

    setupEventListeners() {
        window.addEventListener('resize', () => {
            const width = this.container.clientWidth;
            const height = this.container.clientHeight;
            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(width, height);
        });

        // Raycasting for interactive 3D Sockets
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.renderer.domElement.addEventListener('click', (e) => {
            this.resetInactivity();
            const rect = this.renderer.domElement.getBoundingClientRect();
            this.mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            this.mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

            this.raycaster.setFromCamera(this.mouse, this.camera);
            const intersects = this.raycaster.intersectObjects(this.socketMarkers, true);

            if (intersects.length > 0) {
                const hit = intersects[0].object;
                const socketData = hit.userData;
                this.performSocketInteraction(socketData);
            }
        });
    }

    // --- Module Loading & 3D Digital Twin Creation ---

    async loadModule(moduleId) {
        this.currentModuleId = moduleId;
        
        // Reset scene machine group
        while (this.machineGroup.children.length > 0) {
            this.machineGroup.remove(this.machineGroup.children[0]);
        }
        this.socketMarkers = [];
        this.animatedParts = {};
        this.destroyGhostModel();

        // Start backend session
        try {
            const resp = await fetch('/api/session/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ module_id: moduleId })
            });
            const data = await resp.json();
            this.sessionData = data.session;
            this.moduleData = data.module;
            this.activeNode = this.moduleData.dag[this.sessionData.current_node_id];
        } catch (e) {
            console.error("Session start error", e);
        }

        // Build 3D Machinery Models
        if (moduleId === 'cnc_machining') {
            this.buildCNCMachine();
        } else if (moduleId === 'electrical_substation') {
            this.buildHighVoltageSwitchgear();
        } else if (moduleId === 'chemical_reactor') {
            this.buildChemicalReactor();
        }

        this.updateHUD();
        this.updatePulsingTool();

        if (this.activeNode) {
            this.speakMentor(`Module loaded: ${this.moduleData.title}. Current step: ${this.activeNode.title}`);
        }
    }

    // --- 1. Industrial CNC Machine 3D Digital Twin ---
    buildCNCMachine() {
        const metalDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
        const metalChrome = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.95 });
        const metalGold = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 });
        const industrialTeal = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5, metalness: 0.5 });
        const glassShield = new THREE.MeshPhysicalMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.35,
            roughness: 0.1,
            metalness: 0.1,
            transmission: 0.8,
            thickness: 0.05
        });

        // Heavy Base Cabinet
        const baseGeo = new THREE.BoxGeometry(2.0, 1.0, 1.4);
        const base = new THREE.Mesh(baseGeo, metalDark);
        base.position.set(0, 0.5, 0);
        base.castShadow = true;
        base.receiveShadow = true;
        this.machineGroup.add(base);

        // Machining Enclosure Upper Frame
        const frameGeo = new THREE.BoxGeometry(1.8, 1.2, 1.2);
        const frame = new THREE.Mesh(frameGeo, industrialTeal);
        frame.position.set(0, 1.5, 0);
        frame.castShadow = true;
        this.machineGroup.add(frame);

        // Interior Work Cavity
        const cavityGeo = new THREE.BoxGeometry(1.5, 0.9, 0.9);
        const cavityMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7, metalness: 0.5 });
        const cavity = new THREE.Mesh(cavityGeo, cavityMat);
        cavity.position.set(0, 1.45, 0.15);
        this.machineGroup.add(cavity);

        // Spindle Head Housing
        const spindleHousingGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.5, 32);
        const spindleHousing = new THREE.Mesh(spindleHousingGeo, metalDark);
        spindleHousing.position.set(-0.35, 1.5, 0.05);
        this.machineGroup.add(spindleHousing);

        // 3-Jaw Chuck (Rotatable)
        const chuckGroup = new THREE.Group();
        chuckGroup.position.set(-0.35, 1.25, 0.05);

        const chuckBody = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 32), metalChrome);
        chuckGroup.add(chuckBody);

        // 3 Jaws
        for (let i = 0; i < 3; i++) {
            const angle = (i * Math.PI * 2) / 3;
            const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 0.08), metalDark);
            jaw.position.set(Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.12);
            chuckGroup.add(jaw);
        }

        // Raw Workpiece Billet (50.00mm stock)
        const billet = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 32), metalGold);
        billet.position.y = -0.15;
        chuckGroup.add(billet);

        this.machineGroup.add(chuckGroup);
        this.animatedParts.spindleChuck = chuckGroup;

        // Tool Turret with Lathe Tool
        const turretGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.15, 8);
        const turret = new THREE.Mesh(turretGeo, metalDark);
        turret.position.set(0.25, 1.25, 0.05);
        this.machineGroup.add(turret);

        // Lathe Carbide Insert Tool Tip
        const toolTip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), metalGold);
        toolTip.position.set(0.14, 1.25, 0.05);
        this.machineGroup.add(toolTip);

        // Coolant Pipe & Nozzle
        const pipeCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(-0.1, 1.7, -0.2),
            new THREE.Vector3(-0.1, 1.45, -0.1),
            new THREE.Vector3(-0.25, 1.35, 0.0)
        ]);
        const pipeGeo = new THREE.TubeGeometry(pipeCurve, 20, 0.015, 8, false);
        const pipe = new THREE.Mesh(pipeGeo, metalChrome);
        this.machineGroup.add(pipe);

        // Sliding Safety Shield (Interlocked Door)
        const doorGroup = new THREE.Group();
        doorGroup.position.set(0.0, 1.30, 0.55);

        const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.02), glassShield);
        const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.89, 0.89, 0.04), metalDark);
        doorGlass.position.z = 0.01;
        doorGroup.add(doorFrame);
        doorGroup.add(doorGlass);

        // Door Handle
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.2, 16), metalChrome);
        handle.position.set(0.35, 0, 0.05);
        doorGroup.add(handle);

        this.machineGroup.add(doorGroup);
        this.animatedParts.safetyShield = doorGroup;

        // Digital DRO Console & E-Stop Panel
        const consoleArm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 16), metalChrome);
        consoleArm.position.set(0.85, 1.6, 0.3);
        this.machineGroup.add(consoleArm);

        const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.35, 0.15), metalDark);
        consoleBox.position.set(0.85, 1.85, 0.3);
        this.machineGroup.add(consoleBox);

        // Green Cycle Start Button
        const startBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0x00e676, emissive: 0x00e676, emissiveIntensity: 0.6 }));
        startBtn.rotation.x = Math.PI / 2;
        startBtn.position.set(0.75, 1.8, 0.38);
        this.machineGroup.add(startBtn);

        // Red Mushroom Emergency Stop (E-Stop)
        const estop = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.02, 0.04, 16), new THREE.MeshStandardMaterial({ color: 0xff1744, emissive: 0xff1744, emissiveIntensity: 0.4 }));
        estop.rotation.x = Math.PI / 2;
        estop.position.set(0.95, 1.8, 0.38);
        this.machineGroup.add(estop);

        // Create Interactive 3D Sockets with Glowing Reticles
        this.createSocketMarker('CNC_02_INSPECT_CHUCK', -0.35, 1.25, 0.05, 'Workpiece Billet Socket (Caliper)');
        this.createSocketMarker('CNC_03_TORQUE_CLAMP', -0.35, 1.35, 0.15, '3-Jaw Chuck Clamp Socket (Torque Wrench)');
        this.createSocketMarker('CNC_04_CLOSE_SHIELD', 0.0, 1.30, 0.55, 'Safety Shield Interlock Socket');
        this.createSocketMarker('CNC_05_SPINDLE_RUN', 0.75, 1.80, 0.38, 'Cycle Start Console Socket');
    }

    // --- 2. High-Voltage 11kV Switchgear 3D Digital Twin ---
    buildHighVoltageSwitchgear() {
        const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.7 });
        const copperBusMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.25, metalness: 0.9 });
        const insulatorMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.3, metalness: 0.2 });
        const warningYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.2 });

        // Heavy-duty switchgear steel cabinet
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.9), cabinetMat);
        cabinet.position.set(0, 1.1, 0);
        cabinet.castShadow = true;
        this.machineGroup.add(cabinet);

        // Switchgear Open Compartment
        const interior = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.7), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }));
        interior.position.set(0, 1.1, 0.15);
        this.machineGroup.add(interior);

        // High Voltage Warning Plate
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), warningYellowMat);
        plate.position.set(0, 2.05, 0.46);
        this.machineGroup.add(plate);

        // Main Circuit Breaker Disconnect Lever
        const leverBase = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.1), cabinetMat);
        leverBase.position.set(-0.20, 1.40, 0.25);
        this.machineGroup.add(leverBase);

        const leverHandleGroup = new THREE.Group();
        leverHandleGroup.position.set(-0.20, 1.45, 0.28);
        const handleBar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3 }));
        handleBar.rotation.z = Math.PI / 4;
        leverHandleGroup.add(handleBar);
        this.machineGroup.add(leverHandleGroup);
        this.animatedParts.disconnectLever = leverHandleGroup;

        // OSHA LOTO Hasp & Padlock (Initially hidden or unlocked)
        const lotoPadlock = new THREE.Group();
        lotoPadlock.position.set(-0.20, 1.30, 0.32);
        const lockBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.04), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 8, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.9 }));
        shackle.position.y = 0.06;
        shackle.rotation.z = Math.PI;
        lotoPadlock.add(lockBody);
        lotoPadlock.add(shackle);
        lotoPadlock.visible = false;
        this.machineGroup.add(lotoPadlock);
        this.animatedParts.lotoPadlock = lotoPadlock;

        // 3-Phase Copper Busbars (Phase A, B, C) with standoff insulators
        for (let i = 0; i < 3; i++) {
            const x = 0.15 + (i * 0.18);
            // Red Standoff Insulator
            const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 16), insulatorMat);
            ins.position.set(x, 1.35, -0.05);
            this.machineGroup.add(ins);

            // Copper Busbar Strip
            const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.015), copperBusMat);
            bar.position.set(x, 1.15, 0.10);
            this.machineGroup.add(bar);

            // Multimeter test socket lug
            const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 16), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9 }));
            lug.rotation.x = Math.PI / 2;
            lug.position.set(x, 1.15, 0.12);
            this.machineGroup.add(lug);
        }

        // Earth Ground Bar (Bottom)
        const earthBar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.04), copperBusMat);
        earthBar.position.set(0.30, 0.85, 0.10);
        this.machineGroup.add(earthBar);

        // Grounding Cluster Cable (Initially hidden)
        const groundClampGroup = new THREE.Group();
        groundClampGroup.position.set(0.25, 0.85, 0.15);
        const clampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), warningYellowMat);
        groundClampGroup.add(clampMesh);
        groundClampGroup.visible = false;
        this.machineGroup.add(groundClampGroup);
        this.animatedParts.groundClamp = groundClampGroup;

        // Sockets
        this.createSocketMarker('HV_02_TRIP_BREAKER', -0.20, 1.40, 0.25, 'Main ACB Disconnect Lever Socket');
        this.createSocketMarker('HV_03_LOTO_LOCK', -0.20, 1.30, 0.28, 'Breaker Lockout/Tagout Hasp Socket');
        this.createSocketMarker('HV_04_VOLTAGE_TEST', 0.25, 1.15, 0.15, 'Phase A-B-C Test Probes (CAT IV Multimeter)');
        this.createSocketMarker('HV_05_GROUNDING', 0.25, 0.85, 0.15, 'Portable Earth Grounding Terminal Socket');
    }

    // --- 3. Chemical Reactor Pressure Vessel 3D Digital Twin ---
    buildChemicalReactor() {
        const steelVesselMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.2, metalness: 0.9 });
        const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.3, metalness: 0.85 });
        const blueValveMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.6 });
        const pipeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 });

        // Main Cylindrical Reaction Vessel Body
        const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 32), steelVesselMat);
        vessel.position.set(0, 1.1, 0);
        vessel.castShadow = true;
        this.machineGroup.add(vessel);

        // Top Dished Hemispherical Head
        const topDome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), steelVesselMat);
        topDome.position.set(0, 1.8, 0);
        this.machineGroup.add(topDome);

        // Agitator Top Electric Drive Motor
        const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.45, 24), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }));
        motor.position.set(0, 2.3, 0);
        this.machineGroup.add(motor);

        // Pressure Relief Valve (PRV) on Top Dome
        const prvGroup = new THREE.Group();
        prvGroup.position.set(0.0, 1.85, 0.0);
        const prvBase = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.2, 16), brassMat);
        const prvLever = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.02), brassMat);
        prvLever.position.set(0.04, 0.08, 0);
        prvGroup.add(prvBase);
        prvGroup.add(prvLever);
        this.machineGroup.add(prvGroup);
        this.animatedParts.prvValve = prvGroup;

        // Cooling Water Inlet Jacket Pipe & Handwheel Valve
        const coolPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 16), pipeMat);
        coolPipe.rotation.z = Math.PI / 2;
        coolPipe.position.set(-0.65, 1.10, 0.25);
        this.machineGroup.add(coolPipe);

        // Valve Handwheel
        const handwheelGroup = new THREE.Group();
        handwheelGroup.position.set(-0.45, 1.10, 0.25);
        const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.02, 16, 24), blueValveMat);
        wheelRim.rotation.y = Math.PI / 2;
        handwheelGroup.add(wheelRim);
        this.machineGroup.add(handwheelGroup);
        this.animatedParts.coolingHandwheel = handwheelGroup;

        // Reactant Inflow Precision Needle Valve
        const feedGroup = new THREE.Group();
        feedGroup.position.set(0.35, 1.65, 0.15);
        const needleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.15, 16), brassMat);
        feedGroup.add(needleBody);
        this.machineGroup.add(feedGroup);
        this.animatedParts.feedNeedle = feedGroup;

        // Analog Temperature & Pressure Dial on Vessel
        const gaugeBox = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 24), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
        gaugeBox.rotation.x = Math.PI / 2;
        gaugeBox.position.set(0.0, 1.3, 0.56);
        this.machineGroup.add(gaugeBox);

        const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        dialFace.position.set(0.0, 1.3, 0.582);
        this.machineGroup.add(dialFace);

        const needle = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.06, 0.005), new THREE.MeshBasicMaterial({ color: 0xff1744 }));
        needle.position.set(0.0, 1.32, 0.585);
        this.machineGroup.add(needle);
        this.animatedParts.gaugeNeedle = needle;

        // Sockets
        this.createSocketMarker('CSTR_02_INSPECT_PRV', 0.0, 1.85, 0.0, 'Pressure Relief Valve (PRV) Socket');
        this.createSocketMarker('CSTR_03_COOLING_JACKET', -0.45, 1.10, 0.25, 'Cooling Jacket Valve Handwheel Socket');
        this.createSocketMarker('CSTR_04_AGITATOR_START', 0.50, 1.40, 0.30, 'Agitator Drive Console Socket');
        this.createSocketMarker('CSTR_05_FEED_VALVE', 0.35, 1.65, 0.15, 'Reactant Feed Flowmeter Socket');
    }

    // --- Sockets & Visual Reticles ---
    createSocketMarker(nodeId, x, y, z, label) {
        const markerGroup = new THREE.Group();
        markerGroup.position.set(x, y, z);

        // Pulsing Reticle Ring
        const ringGeo = new THREE.RingGeometry(0.04, 0.065, 32);
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        markerGroup.add(ring);

        // Invisible raycast hit sphere
        const hitGeo = new THREE.SphereGeometry(0.12, 16, 16);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitMesh = new THREE.Mesh(hitGeo, hitMat);
        hitMesh.userData = { nodeId, x, y, z, label, markerGroup, ringMat };
        markerGroup.add(hitMesh);

        this.machineGroup.add(markerGroup);
        this.socketMarkers.push(hitMesh);
        this.sockets[nodeId] = { x, y, z, markerGroup, ringMat };
    }

    // --- Table 7.2 AI Ghost-Hint State Transition Logic & 3D Holographic Ghost Model ---

    triggerGhostHint(userInitiated = true) {
        if (!this.activeNode) return;
        this.ghostActive = true;
        this.destroyGhostModel();

        // Create Translucent Glowing Holographic Clone
        const ghostGroup = new THREE.Group();
        const holoMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            emissive: 0x00f0ff,
            emissiveIntensity: 0.8,
            transparent: true,
            opacity: 0.45,
            wireframe: false,
            roughness: 0.2
        });

        const target = this.activeNode.target_transform;
        const tool = this.activeNode.required_tool;

        // Create representative ghost tool model based on required_tool
        let toolMesh;
        if (tool === 'CALIPER') {
            toolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.25, 0.02), holoMat);
        } else if (tool === 'TORQUE_WRENCH') {
            toolMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 16), holoMat);
        } else if (tool === 'MULTIMETER') {
            toolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.04), holoMat);
        } else if (tool === 'LOTO_LOCK') {
            toolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.03), holoMat);
        } else if (tool === 'SAFETY_SHIELD') {
            toolMesh = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.02), holoMat);
        } else {
            toolMesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 16), holoMat);
        }

        ghostGroup.add(toolMesh);
        ghostGroup.position.set(target.x, target.y + 0.2, target.z + 0.15);
        this.scene.add(ghostGroup);
        this.ghostModel = ghostGroup;

        // UI & Audio update
        this.updateAIStatePill('Assistance');
        const hintBtn = document.getElementById('btn-ghost-hint');
        if (hintBtn) hintBtn.classList.add('active');

        this.speakMentor(`AI Ghost Hint active. Observe the holographic tool trajectory for ${this.activeNode.title}`);
        this.playTone(440, 'triangle', 0.25);
    }

    destroyGhostModel() {
        if (this.ghostModel) {
            this.scene.remove(this.ghostModel);
            this.ghostModel = null;
        }
        this.ghostActive = false;
        const hintBtn = document.getElementById('btn-ghost-hint');
        if (hintBtn) hintBtn.classList.remove('active');
    }

    // --- Socket Interaction Handling ---

    async performSocketInteraction(socketData) {
        if (!this.sessionData || !this.activeNode) return;

        const coords = { x: socketData.x, y: socketData.y, z: socketData.z };
        const tool = this.selectedTool;

        try {
            const resp = await fetch('/api/dag/validate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session_id: this.sessionData.session_id,
                    tool: tool,
                    coordinates: coords
                })
            });

            const result = await resp.json();
            this.handleValidationResult(result, socketData);
        } catch (e) {
            console.error("Validation error", e);
        }
    }

    handleValidationResult(result, socketData) {
        const aiState = result.ai_state; // Idle, Warning, Assistance, Resolved
        this.updateAIStatePill(aiState);

        // Update Mentor Speech / Message
        const mentorMsg = document.getElementById('mentor-message-text');
        if (mentorMsg) mentorMsg.textContent = result.feedback;

        if (result.voice_prompt) {
            this.speakMentor(result.voice_prompt);
        }

        if (result.action_valid) {
            // STEP RESOLVED!
            this.playSuccessSound();
            this.spawnAffirmationParticles(socketData.x, socketData.y, socketData.z);
            this.destroyGhostModel();
            this.executeComponentAnimation(this.activeNode.node_id);

            // Update session data
            if (result.session) {
                this.sessionData = result.session;
                this.updateTPSDisplay(result.session.tps);
            }

            // Advance node
            this.activeNode = result.current_node;
            this.updateHUD();
            this.updatePulsingTool();

            if (result.status === 'COMPLETED') {
                this.showCompletionModal(result);
            }
        } else {
            // WARNING OR ASSISTANCE
            this.playWarningSound();
            if (socketData && socketData.ringMat) {
                socketData.ringMat.color.setHex(0xff1744); // Flash red
                setTimeout(() => socketData.ringMat.color.setHex(0x00f0ff), 600);
            }
            if (result.session && result.session.tps) {
                this.updateTPSDisplay(result.session.tps);
            }
            if (result.ghost_active) {
                this.triggerGhostHint(false);
            }
        }
    }

    executeComponentAnimation(nodeId) {
        // Trigger realistic mechanical motions
        if (nodeId === 'CNC_03_TORQUE_CLAMP' && this.animatedParts.spindleChuck) {
            // Clamping rotation
            let angle = 0;
            const rotateChuck = () => {
                angle += 0.1;
                this.animatedParts.spindleChuck.rotation.y += 0.1;
                if (angle < Math.PI * 2) requestAnimationFrame(rotateChuck);
            };
            rotateChuck();
        } else if (nodeId === 'CNC_04_CLOSE_SHIELD' && this.animatedParts.safetyShield) {
            // Smooth door slide
            this.animatedParts.safetyShield.position.x = 0.0;
        } else if (nodeId === 'CNC_05_SPINDLE_RUN') {
            this.isSpindleRunning = true;
        } else if (nodeId === 'HV_02_TRIP_BREAKER' && this.animatedParts.disconnectLever) {
            this.animatedParts.disconnectLever.rotation.z = -Math.PI / 4;
        } else if (nodeId === 'HV_03_LOTO_LOCK' && this.animatedParts.lotoPadlock) {
            this.animatedParts.lotoPadlock.visible = true;
        } else if (nodeId === 'HV_05_GROUNDING' && this.animatedParts.groundClamp) {
            this.animatedParts.groundClamp.visible = true;
        } else if (nodeId === 'CSTR_03_COOLING_JACKET' && this.animatedParts.coolingHandwheel) {
            this.animatedParts.coolingHandwheel.rotation.x += Math.PI * 2;
        }
    }

    spawnAffirmationParticles(x, y, z) {
        for (let i = 0; i < 20; i++) {
            const pMat = new THREE.MeshBasicMaterial({ color: 0x00e676, transparent: true, opacity: 1 });
            const pMesh = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), pMat);
            pMesh.position.set(x, y, z);
            const vel = new THREE.Vector3(
                (Math.random() - 0.5) * 0.4,
                Math.random() * 0.5 + 0.2,
                (Math.random() - 0.5) * 0.4
            );
            this.scene.add(pMesh);
            this.particles.push({ mesh: pMesh, vel, life: 1.0 });
        }
    }

    // --- HUD & UI Updates ---

    updateHUD() {
        if (!this.activeNode) return;

        const titleEl = document.getElementById('step-title-text');
        const descEl = document.getElementById('step-desc-text');
        const badgeEl = document.getElementById('step-badge-text');
        const safetyEl = document.getElementById('safety-alert-text');
        const telemTool = document.getElementById('telem-req-tool');
        const telemTol = document.getElementById('telem-tolerance');
        const telemCoords = document.getElementById('telem-coords');

        if (titleEl) titleEl.textContent = this.activeNode.title;
        if (descEl) descEl.textContent = this.activeNode.description;
        if (badgeEl) badgeEl.textContent = `DAG NODE: ${this.activeNode.node_id}`;
        if (safetyEl) safetyEl.textContent = this.activeNode.safety_rule;
        if (telemTool) telemTool.textContent = this.activeNode.required_tool.replace('_', ' ');
        if (telemTol) telemTol.textContent = `±${this.activeNode.tolerance_radius}m`;
        if (telemCoords) {
            const t = this.activeNode.target_transform;
            telemCoords.textContent = `(${t.x}, ${t.y}, ${t.z})`;
        }

        // Highlight matching socket ring
        Object.entries(this.sockets).forEach(([id, s]) => {
            if (id === this.activeNode.node_id) {
                s.ringMat.color.setHex(0x00f0ff);
                s.markerGroup.scale.set(1.2, 1.2, 1.2);
            } else {
                s.ringMat.color.setHex(0x334155);
                s.markerGroup.scale.set(0.9, 0.9, 0.9);
            }
        });
    }

    updatePulsingTool() {
        if (!this.activeNode) return;
        const required = this.activeNode.required_tool;
        document.querySelectorAll('.tool-slot').forEach(slot => {
            const toolId = slot.dataset.tool;
            if (toolId === required) {
                slot.classList.add('required-pulsing');
            } else {
                slot.classList.remove('required-pulsing');
            }
        });
    }

    updateTPSDisplay(tps) {
        if (!tps) return;
        const tpsVal = document.getElementById('tps-score-num');
        const accVal = document.getElementById('tps-acc-num');
        const safeVal = document.getElementById('tps-safe-num');
        const effVal = document.getElementById('tps-eff-num');

        if (tpsVal) tpsVal.textContent = tps.tps_score;
        if (accVal) accVal.textContent = `${tps.accuracy}%`;
        if (safeVal) safeVal.textContent = `${tps.safety}%`;
        if (effVal) effVal.textContent = `${tps.efficiency}%`;
    }

    updateAIStatePill(state) {
        const pill = document.getElementById('ai-state-indicator');
        if (!pill) return;
        pill.textContent = state;
        pill.className = 'ai-state-pill ' + (
            state === 'Warning' ? 'state-warning' :
            state === 'Assistance' ? 'state-assistance' :
            state === 'Resolved' ? 'state-resolved' : 'state-idle'
        );
    }

    selectTool(toolId) {
        this.selectedTool = toolId;
        this.resetInactivity();
        document.querySelectorAll('.tool-slot').forEach(s => s.classList.remove('selected'));
        const el = document.querySelector(`.tool-slot[data-tool="${toolId}"]`);
        if (el) el.classList.add('selected');
        this.playTone(350, 'sine', 0.08);

        // If PPE Kit was equipped on Step 1, auto-trigger step validation!
        if (this.activeNode && this.activeNode.required_tool === 'PPE_KIT' && toolId === 'PPE_KIT') {
            this.performSocketInteraction({ x: 0, y: 1.6, z: 0.8 });
        }
    }

    // --- Table 7.2 Inactivity Watcher (15 seconds stall -> Assistance) ---
    startInactivityWatcher() {
        if (this.inactivityInterval) clearInterval(this.inactivityInterval);
        this.inactivityInterval = setInterval(() => {
            this.inactivitySeconds += 1;
            if (this.inactivitySeconds >= 15 && !this.ghostActive && this.activeNode && !this.activeNode.node_id.endsWith('_COMPLETE')) {
                // Inactivity > 15s triggers Ghost Hint
                this.triggerGhostHint(false);
            }
        }, 1000);
    }

    resetInactivity() {
        this.inactivitySeconds = 0;
    }

    showCompletionModal(result) {
        const modal = document.getElementById('completion-modal');
        if (modal) {
            modal.style.display = 'flex';
            const finalScore = document.getElementById('final-tps-score');
            if (finalScore && result.tps) finalScore.textContent = result.tps.tps_score;
        }
    }

    // --- Render Loop ---
    animate() {
        requestAnimationFrame(this.animate);
        const delta = this.clock.getDelta();
        const elapsed = this.clock.getElapsedTime();

        // Rotate running spindle if active
        if (this.isSpindleRunning && this.animatedParts.spindleChuck) {
            this.animatedParts.spindleChuck.rotation.y += delta * 25.0;
        }

        // Animate Holographic Ghost Model
        if (this.ghostModel) {
            this.ghostModel.position.y += Math.sin(elapsed * 4) * 0.001;
            this.ghostModel.rotation.y += delta * 1.5;
        }

        // Animate socket markers pulsation
        this.socketMarkers.forEach(marker => {
            const ring = marker.parent.children[0];
            if (ring) {
                ring.rotation.z += delta * 0.8;
            }
        });

        // Update affirmation particles
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.mesh.position.addScaledVector(p.vel, delta);
            p.life -= delta * 1.5;
            p.mesh.material.opacity = p.life;
            if (p.life <= 0) {
                this.scene.remove(p.mesh);
                this.particles.splice(i, 1);
            }
        }

        if (this.controls) this.controls.update();
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
}

// Global instance initialized on DOM load
window.addEventListener('DOMContentLoaded', () => {
    window.edifyApp = new EdifySimulation();
});


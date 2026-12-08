"""
Edify AI Mentor Engine & Procedural DAG Middleware
Based on: "E-Learning Reinvented: Exploring Innovative Strategies for Digital Education"
Author: Uday Aggarwal, CGC College of Engineering, Landran
"""

import time
import math
import uuid
from typing import Dict, Any, List, Optional

# --- Module & DAG Definitions (Table 7.1) ---

MODULES_DATA = {
    "cnc_machining": {
        "id": "cnc_machining",
        "title": "Industrial CNC Milling & Turning Center",
        "category": "Mechanical & Manufacturing",
        "benchmark_time_seconds": 180,
        "description": "High-precision computer numerical control machining simulation featuring spindle chuck alignment, digital caliper tolerance verification, workpiece torque clamping, and OSHA machine guarding safety interlocks.",
        "hazard_level": "High (Rotating machinery, flying debris, pinch points)",
        "standards": ["OSHA 1910.212 (Machine Guarding)", "ISO 45001 (Occupational Safety)"],
        "initial_node": "CNC_01_PPE",
        "dag": {
            "CNC_01_PPE": {
                "node_id": "CNC_01_PPE",
                "title": "Equip Personal Protective Equipment (PPE)",
                "description": "Don ANSI-certified safety glasses, nitrile cut-resistant gloves, and hearing protection before approaching the CNC envelope.",
                "target_transform": {"x": 0.0, "y": 1.6, "z": 0.8},
                "tolerance_radius": 0.20,
                "required_tool": "PPE_KIT",
                "safety_rule": "OSHA 1910.133 - Eye and face protection mandatory within 3 meters of active spindles.",
                "hint_text": "Select the PPE Kit from the tool belt and confirm operator readiness.",
                "ghost_motion": {"type": "equip", "duration": 2.0},
                "next_nodes": ["CNC_02_INSPECT_CHUCK"]
            },
            "CNC_02_INSPECT_CHUCK": {
                "node_id": "CNC_02_INSPECT_CHUCK",
                "title": "Inspect & Measure Raw Billet with Caliper",
                "description": "Take the digital caliper to measure cylindrical billet outer diameter (OD) to ensure raw stock meets 50.00mm ± 0.05mm blueprint tolerance.",
                "target_transform": {"x": -0.35, "y": 1.25, "z": 0.05},
                "tolerance_radius": 0.08,
                "required_tool": "CALIPER",
                "safety_rule": "Confirm machine spindle is in E-Stop state before placing measuring instrument in chuck jaws.",
                "hint_text": "Grab the Digital Caliper and place jaws over the workpiece in the 3-jaw chuck.",
                "ghost_motion": {"type": "measure", "from": [-0.8, 1.2, 0.5], "to": [-0.35, 1.25, 0.05]},
                "next_nodes": ["CNC_03_TORQUE_CLAMP"]
            },
            "CNC_03_TORQUE_CLAMP": {
                "node_id": "CNC_03_TORQUE_CLAMP",
                "title": "Torque Clamp Workpiece in 3-Jaw Chuck",
                "description": "Apply calibrated digital torque wrench to the chuck key socket. Torque to specified 65 N·m to prevent billet throw-out during high-speed rotation.",
                "target_transform": {"x": -0.35, "y": 1.35, "z": 0.15},
                "tolerance_radius": 0.06,
                "required_tool": "TORQUE_WRENCH",
                "safety_rule": "Inadequate clamping torque causes severe projectile hazards at 3,000 RPM.",
                "hint_text": "Select the Digital Torque Wrench and align with the chuck clamping bolt socket.",
                "ghost_motion": {"type": "rotate", "from": [-0.35, 1.55, 0.15], "to": [-0.35, 1.35, 0.15]},
                "next_nodes": ["CNC_04_CLOSE_SHIELD"]
            },
            "CNC_04_CLOSE_SHIELD": {
                "node_id": "CNC_04_CLOSE_SHIELD",
                "title": "Engage Interlocked Safety Enclosure Door",
                "description": "Slide the heavy polycarbonate safety shield to the fully closed position to activate the interlock safety limit switch.",
                "target_transform": {"x": 0.0, "y": 1.30, "z": 0.55},
                "tolerance_radius": 0.10,
                "required_tool": "SAFETY_SHIELD",
                "safety_rule": "OSHA 1910.212 - Interlocked guards must prevent machine cycle initiation when open.",
                "hint_text": "Slide the enclosure shield forward until the safety interlock clicks green.",
                "ghost_motion": {"type": "slide", "from": [0.6, 1.30, 0.55], "to": [0.0, 1.30, 0.55]},
                "next_nodes": ["CNC_05_SPINDLE_RUN"]
            },
            "CNC_05_SPINDLE_RUN": {
                "node_id": "CNC_05_SPINDLE_RUN",
                "title": "Initiate Coolant & Spindle Machining Cycle",
                "description": "Press the cycle start button on the CNC digital control console to engage flood coolant and spin the spindle to 2,400 RPM.",
                "target_transform": {"x": 0.65, "y": 1.45, "z": 0.35},
                "tolerance_radius": 0.08,
                "required_tool": "CONSOLE_BUTTON",
                "safety_rule": "Monitor coolant flow and acoustic feedback. Keep hand within reaching distance of E-Stop.",
                "hint_text": "Interact with the green Cycle Start button on the digital control panel.",
                "ghost_motion": {"type": "press", "from": [0.65, 1.45, 0.55], "to": [0.65, 1.45, 0.35]},
                "next_nodes": ["CNC_COMPLETE"]
            },
            "CNC_COMPLETE": {
                "node_id": "CNC_COMPLETE",
                "title": "Machining Operation Successfully Executed",
                "description": "Cycle finished with zero safety infractions. Finished component within tolerance.",
                "target_transform": {"x": 0.0, "y": 1.3, "z": 0.0},
                "tolerance_radius": 0.50,
                "required_tool": "NONE",
                "safety_rule": "Wait for spindle full standstill before opening enclosure.",
                "hint_text": "Procedure complete! Review your Technical Performance Score (TPS).",
                "ghost_motion": None,
                "next_nodes": []
            }
        }
    },

    "electrical_substation": {
        "id": "electrical_substation",
        "title": "11kV High-Voltage Switchgear & LOTO Station",
        "category": "Electrical & Power Systems",
        "benchmark_time_seconds": 210,
        "description": "Critical electrical safety procedure covering Lockout/Tagout (LOTO) isolation, absence-of-voltage multimeter verification (NFPA 70E), and earth grounding.",
        "hazard_level": "Extreme (Arc flash, 11kV electrocution, blast pressure)",
        "standards": ["OSHA 1910.147 (Control of Hazardous Energy)", "NFPA 70E (Standard for Electrical Safety)"],
        "initial_node": "HV_01_ARC_PPE",
        "dag": {
            "HV_01_ARC_PPE": {
                "node_id": "HV_01_ARC_PPE",
                "title": "Don 40-Cal Arc Flash Suit & Insulated Gloves",
                "description": "Put on category 4 arc-rated face shield, balaclava, 40 cal/cm² suit, and ASTM D120 Class 2 dielectric rubber insulated gloves (tested to 17,000V).",
                "target_transform": {"x": 0.0, "y": 1.6, "z": 0.8},
                "tolerance_radius": 0.20,
                "required_tool": "PPE_KIT",
                "safety_rule": "NFPA 70E Article 130 - Flash protection boundary requires 40-cal PPE rating.",
                "hint_text": "Select high-voltage dielectric PPE from your tool belt.",
                "ghost_motion": {"type": "equip", "duration": 2.0},
                "next_nodes": ["HV_02_TRIP_BREAKER"]
            },
            "HV_02_TRIP_BREAKER": {
                "node_id": "HV_02_TRIP_BREAKER",
                "title": "Trip & Disconnect Main Air Circuit Breaker (ACB)",
                "description": "Grasp the heavy-duty rack-out disconnect lever and pull downward to trip open the main vacuum circuit breaker contacts.",
                "target_transform": {"x": -0.20, "y": 1.40, "z": 0.25},
                "tolerance_radius": 0.08,
                "required_tool": "DISCONNECT_LEVER",
                "safety_rule": "Never work on energized busbars. Breaker must show green 'DISCONNECTED' flag.",
                "hint_text": "Pull down the red main disconnect lever on the switchgear cabinet.",
                "ghost_motion": {"type": "pull", "from": [-0.20, 1.60, 0.25], "to": [-0.20, 1.40, 0.25]},
                "next_nodes": ["HV_03_LOTO_LOCK"]
            },
            "HV_03_LOTO_LOCK": {
                "node_id": "HV_03_LOTO_LOCK",
                "title": "Apply OSHA Safety Padlock & Danger Tag (LOTO)",
                "description": "Insert steel lockout hasp through the breaker interlock aperture, snap your safety padlock, and attach personal danger tag with date and worker ID.",
                "target_transform": {"x": -0.20, "y": 1.30, "z": 0.28},
                "tolerance_radius": 0.06,
                "required_tool": "LOTO_LOCK",
                "safety_rule": "OSHA 1910.147 - One key per worker. Zero chance of inadvertent re-energization.",
                "hint_text": "Select the OSHA Lockout/Tagout Padlock and attach to the breaker lockout hasp.",
                "ghost_motion": {"type": "insert", "from": [-0.20, 1.30, 0.50], "to": [-0.20, 1.30, 0.28]},
                "next_nodes": ["HV_04_VOLTAGE_TEST"]
            },
            "HV_04_VOLTAGE_TEST": {
                "node_id": "HV_04_VOLTAGE_TEST",
                "title": "Perform Live-Dead-Live Test with CAT IV Multimeter",
                "description": "Use Fluke 1,000V CAT IV multimeter high-voltage probes to test between Phase A, B, C and Earth busbars. Verify 0.00V dead state.",
                "target_transform": {"x": 0.25, "y": 1.15, "z": 0.15},
                "tolerance_radius": 0.07,
                "required_tool": "MULTIMETER",
                "safety_rule": "Always test on known live source first, test target bus, then re-test on known source.",
                "hint_text": "Select the Digital Multimeter probes and touch Phase-A to Ground bus terminals.",
                "ghost_motion": {"type": "probe", "from": [0.25, 1.40, 0.35], "to": [0.25, 1.15, 0.15]},
                "next_nodes": ["HV_05_GROUNDING"]
            },
            "HV_05_GROUNDING": {
                "node_id": "HV_05_GROUNDING",
                "title": "Attach Portable Safety Grounding Cluster Cable",
                "description": "Fasten the heavy serrated copper grounding clamp to the station earth bar, then attach clamps to phases with an insulated hot stick.",
                "target_transform": {"x": 0.25, "y": 0.85, "z": 0.15},
                "tolerance_radius": 0.09,
                "required_tool": "GROUND_CLAMP",
                "safety_rule": "Protective grounding prevents induction voltages and accidental backfeed.",
                "hint_text": "Attach the grounding cluster clamp to the earthing terminal.",
                "ghost_motion": {"type": "clamp", "from": [0.25, 0.60, 0.35], "to": [0.25, 0.85, 0.15]},
                "next_nodes": ["HV_COMPLETE"]
            },
            "HV_COMPLETE": {
                "node_id": "HV_COMPLETE",
                "title": "Electrically Safe Work Condition Established",
                "description": "Zero voltage verified, LOTO locked, busbar grounded. Safe for physical maintenance.",
                "target_transform": {"x": 0.0, "y": 1.3, "z": 0.0},
                "tolerance_radius": 0.50,
                "required_tool": "NONE",
                "safety_rule": "Work can now safely commence inside the enclosure.",
                "hint_text": "Protocol certified! Review your TPS Safety and Precision score.",
                "ghost_motion": None,
                "next_nodes": []
            }
        }
    },

    "chemical_reactor": {
        "id": "chemical_reactor",
        "title": "Continuous Stirred Tank Chemical Reactor (CSTR)",
        "category": "Chemical & Process Engineering",
        "benchmark_time_seconds": 195,
        "description": "Simulation of industrial exothermic pressure reactor startup involving pressure relief valve inspection, reactant valve calibration, agitator cooling check, and emergency thermal runaway protocol.",
        "hazard_level": "High (Thermal runaway, toxic vapor release, explosive overpressure)",
        "standards": ["OSHA 1910.119 (Process Safety Management)", "ASME Section VIII (Pressure Vessels)"],
        "initial_node": "CSTR_01_PPE",
        "dag": {
            "CSTR_01_PPE": {
                "node_id": "CSTR_01_PPE",
                "title": "Equip Chemical Splash Suit & Respirator",
                "description": "Don Level B chemical protective suit, full-face organic vapor respirator, butyl rubber gloves, and steel-toe chemical boots.",
                "target_transform": {"x": 0.0, "y": 1.6, "z": 0.8},
                "tolerance_radius": 0.20,
                "required_tool": "PPE_KIT",
                "safety_rule": "OSHA 1910.120 - Full chemical barrier protection required in synthesis containment zones.",
                "hint_text": "Equip the chemical hazardous environment PPE gear.",
                "ghost_motion": {"type": "equip", "duration": 2.0},
                "next_nodes": ["CSTR_02_INSPECT_PRV"]
            },
            "CSTR_02_INSPECT_PRV": {
                "node_id": "CSTR_02_INSPECT_PRV",
                "title": "Inspect & Test Spring-Loaded Pressure Relief Valve (PRV)",
                "description": "Examine PRV burst disc indicator and lift the manual test lever slightly to confirm unseating without stickiness at 45.0 PSI design rating.",
                "target_transform": {"x": 0.0, "y": 1.85, "z": 0.0},
                "tolerance_radius": 0.08,
                "required_tool": "TORQUE_WRENCH",
                "safety_rule": "A stuck PRV is the primary cause of vessel catastrophic rupture during exotherms.",
                "hint_text": "Inspect the brass safety relief valve on the top dome of the reactor vessel.",
                "ghost_motion": {"type": "lift", "from": [0.0, 2.05, 0.20], "to": [0.0, 1.85, 0.0]},
                "next_nodes": ["CSTR_03_COOLING_JACKET"]
            },
            "CSTR_03_COOLING_JACKET": {
                "node_id": "CSTR_03_COOLING_JACKET",
                "title": "Open Chilled Water Jacket Cooling Handwheel",
                "description": "Rotate the blue cooling water valve handwheel 3 full turns counter-clockwise to establish 120 L/min jacket flow before reagent addition.",
                "target_transform": {"x": -0.45, "y": 1.10, "z": 0.25},
                "tolerance_radius": 0.07,
                "required_tool": "VALVE_KEY",
                "safety_rule": "Never introduce reactants without verified active jacket coolant circulation.",
                "hint_text": "Turn the blue cooling valve handwheel on the left vessel manifold.",
                "ghost_motion": {"type": "turn_wheel", "from": [-0.45, 1.30, 0.40], "to": [-0.45, 1.10, 0.25]},
                "next_nodes": ["CSTR_04_AGITATOR_START"]
            },
            "CSTR_04_AGITATOR_START": {
                "node_id": "CSTR_04_AGITATOR_START",
                "title": "Energize Magnetic Drive Impeller Agitator",
                "description": "Engage the explosion-proof motor drive at 350 RPM to ensure uniform mixing and heat dissipation across the internal helical baffles.",
                "target_transform": {"x": 0.50, "y": 1.40, "z": 0.30},
                "tolerance_radius": 0.08,
                "required_tool": "CONSOLE_BUTTON",
                "safety_rule": "Inadequate agitation causes local hot spots and explosive runaway reaction.",
                "hint_text": "Press the Agitator Drive button on the process instrumentation panel.",
                "ghost_motion": {"type": "press", "from": [0.50, 1.40, 0.50], "to": [0.50, 1.40, 0.30]},
                "next_nodes": ["CSTR_05_FEED_VALVE"]
            },
            "CSTR_05_FEED_VALVE": {
                "node_id": "CSTR_05_FEED_VALVE",
                "title": "Meter Reactant Inflow with Precision Flowmeter Valve",
                "description": "Adjust reactant inlet needle valve to 2.50 L/min while observing the internal temperature gauge to ensure reaction stabilizes at 68°C.",
                "target_transform": {"x": 0.35, "y": 1.65, "z": 0.15},
                "tolerance_radius": 0.06,
                "required_tool": "SCREWDRIVER",
                "safety_rule": "Monitor reactor temperature gauge. Exceeding 85°C requires emergency quenching.",
                "hint_text": "Fine-tune the reactant needle valve on the top-right inlet port.",
                "ghost_motion": {"type": "tune", "from": [0.35, 1.80, 0.30], "to": [0.35, 1.65, 0.15]},
                "next_nodes": ["CSTR_COMPLETE"]
            },
            "CSTR_COMPLETE": {
                "node_id": "CSTR_COMPLETE",
                "title": "Steady-State Chemical Reaction Achieved",
                "description": "Reactor is operating safely within nominal 68°C / 28 PSI equilibrium. Zero emissions.",
                "target_transform": {"x": 0.0, "y": 1.3, "z": 0.0},
                "tolerance_radius": 0.50,
                "required_tool": "NONE",
                "safety_rule": "Continuous automated monitoring active.",
                "hint_text": "Process complete! Check your TPS efficiency and chemical safety index.",
                "ghost_motion": None,
                "next_nodes": []
            }
        }
    }
}


# --- In-Memory Persistence Store (Table 3.2 Data Entity Schema) ---

class PersistenceStore:
    def __init__(self):
        # User_Profile: User_ID, Level_Progress, Skill_Badges
        self.user_profiles: Dict[str, Dict[str, Any]] = {
            "student_uday_2320211": {
                "user_id": "student_uday_2320211",
                "name": "Uday Aggarwal",
                "roll_no": "2320211",
                "institution": "CGC College of Engineering, Landran",
                "semester": "6th",
                "level_progress": {
                    "cnc_machining": {"status": "Mastered", "best_tps": 94.6, "completed_sessions": 4},
                    "electrical_substation": {"status": "Certified", "best_tps": 91.2, "completed_sessions": 3},
                    "chemical_reactor": {"status": "In Progress", "best_tps": 87.5, "completed_sessions": 2}
                },
                "skill_badges": [
                    {"id": "camil_master", "title": "CAMIL Spatial Master", "icon": "trophy", "date": "2026-03-15"},
                    {"id": "zero_hazard", "title": "Zero Safety Infraction (OSHA)", "icon": "shield-check", "date": "2026-03-18"},
                    {"id": "micron_precision", "title": "Sub-0.05mm Precision", "icon": "target", "date": "2026-03-22"},
                    {"id": "ghost_free", "title": "Independent XR Operator", "icon": "zap", "date": "2026-03-25"}
                ],
                "avg_tps": 91.1
            }
        }

        # Session_Log: Session_ID, Time_Start, Node_Sequence, Actions
        self.session_logs: List[Dict[str, Any]] = []

        # Error_Store: Error_Type, Timestamp, Correction, Step
        self.error_store: List[Dict[str, Any]] = [
            {
                "id": str(uuid.uuid4())[:8],
                "session_id": "demo_seed_01",
                "module_id": "cnc_machining",
                "step_id": "CNC_02_INSPECT_CHUCK",
                "error_type": "Wrong_Tool_Attempt",
                "user_tool": "TORQUE_WRENCH",
                "expected_tool": "CALIPER",
                "timestamp": time.time() - 3600,
                "correction": "Used torque wrench before measuring diameter with digital caliper."
            },
            {
                "id": str(uuid.uuid4())[:8],
                "session_id": "demo_seed_01",
                "module_id": "electrical_substation",
                "step_id": "HV_04_VOLTAGE_TEST",
                "error_type": "Safety_Boundary_Violation",
                "user_tool": "MULTIMETER",
                "expected_tool": "LOTO_LOCK",
                "timestamp": time.time() - 2400,
                "correction": "Attempted to probe 11kV busbar prior to verifying physical LOTO lock installation."
            },
            {
                "id": str(uuid.uuid4())[:8],
                "session_id": "demo_seed_02",
                "module_id": "chemical_reactor",
                "step_id": "CSTR_03_COOLING_JACKET",
                "error_type": "Sequence_Violation",
                "user_tool": "CONSOLE_BUTTON",
                "expected_tool": "VALVE_KEY",
                "timestamp": time.time() - 1200,
                "correction": "Attempted reagent feed valve opening before starting cooling jacket circulation."
            }
        ]

        # Active Live Sessions
        self.active_sessions: Dict[str, Dict[str, Any]] = {}

    def get_or_create_user(self, user_id: str) -> Dict[str, Any]:
        if user_id not in self.user_profiles:
            self.user_profiles[user_id] = {
                "user_id": user_id,
                "name": "Operator " + user_id[-6:],
                "roll_no": "2320" + str(len(self.user_profiles) + 1).zfill(3),
                "institution": "CGC College of Engineering, Landran",
                "semester": "6th",
                "level_progress": {},
                "skill_badges": [],
                "avg_tps": 0.0
            }
        return self.user_profiles[user_id]


db = PersistenceStore()


# --- AI Mentor Engine (Table 7.2 State Transition Logic & 7.3 Mathematical Model) ---

class AIMentorEngine:
    """
    Implements:
    - Directed Acyclic Graph (DAG) state traversal
    - Table 7.2 AI Ghost-Hint State Transition Logic:
      [Idle -> Warning -> Assistance (Ghost Hint) -> Resolved]
    - Section 7.3 Mathematical Evaluation Model:
      TPS = [(A * 0.5) + (S * 0.3)] / (T_factor * 0.2)
    """

    def __init__(self):
        pass

    def start_session(self, user_id: str, module_id: str) -> Dict[str, Any]:
        if module_id not in MODULES_DATA:
            module_id = "cnc_machining"

        module = MODULES_DATA[module_id]
        session_id = "sess_" + str(uuid.uuid4())[:8]

        session = {
            "session_id": session_id,
            "user_id": user_id,
            "module_id": module_id,
            "time_start": time.time(),
            "time_last_action": time.time(),
            "current_node_id": module["initial_node"],
            "state": "Idle",  # Idle, Warning, Assistance, Resolved
            "node_sequence": [module["initial_node"]],
            "actions_log": [],
            "inactivity_timer": 0.0,
            "ghost_hint_active": False,
            "accuracy_score": 100.0,
            "safety_score": 100.0,
            "total_deviations": 0,
            "safety_violations": 0,
            "completed": False,
            "benchmark_time": module["benchmark_time_seconds"],
            "elapsed_time": 0.0,
            "tps": 0.0
        }

        db.active_sessions[session_id] = session
        return session

    def validate_action(
        self,
        session_id: str,
        user_tool: str,
        user_coords: Dict[str, float],
        request_hint: bool = False
    ) -> Dict[str, Any]:
        if session_id not in db.active_sessions:
            # Fallback to demo session
            session = self.start_session("student_uday_2320211", "cnc_machining")
            session_id = session["session_id"]
        else:
            session = db.active_sessions[session_id]

        module = MODULES_DATA[session["module_id"]]
        current_node_id = session["current_node_id"]
        current_node = module["dag"].get(current_node_id)

        now = time.time()
        inactivity = now - session["time_last_action"]
        session["elapsed_time"] = now - session["time_start"]

        if not current_node or current_node_id.endswith("_COMPLETE"):
            session["completed"] = True
            tps_result = self.calculate_tps(session)
            return {
                "status": "COMPLETED",
                "session": session,
                "current_node": current_node,
                "ai_state": "Resolved",
                "feedback": "All procedural steps in DAG successfully executed!",
                "ghost_active": False,
                "tps": tps_result
            }

        # Calculate Euclidean distance between user coordinates and target socket
        target = current_node["target_transform"]
        tol = current_node["tolerance_radius"]

        dx = user_coords.get("x", 0.0) - target["x"]
        dy = user_coords.get("y", 0.0) - target["y"]
        dz = user_coords.get("z", 0.0) - target["z"]
        distance = math.sqrt(dx*dx + dy*dy + dz*dz)

        expected_tool = current_node["required_tool"]
        tool_matches = (user_tool.upper() == expected_tool.upper()) or (expected_tool == "NONE")

        # --- Table 7.2 State Transition Logic ---
        # State: Assistance trigger condition: Inactivity > 15 seconds OR user explicitly requested hint OR 3+ failures
        ghost_trigger = request_hint or (inactivity > 15.0 and session["state"] == "Warning")

        ai_state = "Idle"
        feedback = ""
        action_valid = False
        voice_prompt = ""

        # Check safety violations first (e.g. attempting to touch busbar without LOTO)
        if expected_tool == "PPE_KIT" and user_tool != "PPE_KIT":
            ai_state = "Warning"
            session["safety_violations"] += 1
            session["safety_score"] = max(10.0, session["safety_score"] - 15.0)
            feedback = f"CRITICAL SAFETY WARNING: Mandatory PPE requirement violated! ({current_node['safety_rule']})"
            voice_prompt = "Caution! Personal protective equipment must be equipped before approaching machinery."
            self._log_error(session, "Safety_Violation", user_tool, expected_tool, feedback)

        elif not tool_matches:
            ai_state = "Warning"
            session["total_deviations"] += 1
            session["accuracy_score"] = max(15.0, session["accuracy_score"] - 10.0)
            feedback = f"Incorrect tool selected. Expected {expected_tool}, received {user_tool}."
            voice_prompt = f"Attention: Expected {expected_tool.replace('_', ' ').lower()}. Please select the correct tool."
            self._log_error(session, "Wrong_Tool_Attempt", user_tool, expected_tool, feedback)

        elif distance > tol:
            ai_state = "Warning"
            session["total_deviations"] += 1
            session["accuracy_score"] = max(20.0, session["accuracy_score"] - 5.0)
            feedback = f"Coordinate alignment out of bounds: Δd = {distance:.3f}m exceeds tolerance of {tol:.3f}m."
            voice_prompt = f"Alignment warning. Tool is {distance:.2f} meters away from target socket."

        else:
            # Sockets aligned within tolerance and correct tool applied -> Resolved!
            ai_state = "Resolved"
            action_valid = True
            session["time_last_action"] = now
            session["ghost_hint_active"] = False

            # Advance to next DAG node
            next_candidates = current_node.get("next_nodes", [])
            if next_candidates:
                next_node_id = next_candidates[0]
                session["current_node_id"] = next_node_id
                session["node_sequence"].append(next_node_id)
                feedback = f"Step verified! Advanced to: {module['dag'][next_node_id]['title']}"
                voice_prompt = f"Correct. Proceeding to {module['dag'][next_node_id]['title']}."
            else:
                session["completed"] = True
                feedback = "Procedure completed with full DAG verification!"
                voice_prompt = "Congratulations! Procedure completed successfully."

        # If user is stuck or assistance triggered, set Assistance state and activate Ghost Hint
        if ghost_trigger and not action_valid:
            ai_state = "Assistance"
            session["ghost_hint_active"] = True
            feedback = f"AI Mentor Ghost Hint Activated: Visualizing 3D trajectory for {current_node['title']}."
            voice_prompt = f"Displaying 3D ghost trajectory for {current_node['title']}. Follow the holographic guide."

        session["state"] = ai_state
        tps_calc = self.calculate_tps(session)

        # Log action telemetry
        session["actions_log"].append({
            "timestamp": now,
            "node_id": current_node_id,
            "tool": user_tool,
            "coords": user_coords,
            "distance": round(distance, 4),
            "state": ai_state,
            "valid": action_valid
        })

        return {
            "status": "SUCCESS",
            "action_valid": action_valid,
            "ai_state": ai_state,
            "feedback": feedback,
            "voice_prompt": voice_prompt,
            "distance": round(distance, 4),
            "tolerance": tol,
            "ghost_active": session["ghost_hint_active"],
            "ghost_motion": current_node.get("ghost_motion"),
            "current_node": module["dag"].get(session["current_node_id"]),
            "session": {
                "session_id": session["session_id"],
                "module_id": session["module_id"],
                "current_node_id": session["current_node_id"],
                "accuracy": round(session["accuracy_score"], 1),
                "safety": round(session["safety_score"], 1),
                "elapsed_time": round(session["elapsed_time"], 1),
                "completed": session["completed"],
                "node_sequence": session["node_sequence"],
                "tps": tps_calc
            }
        }

    def calculate_tps(self, session: Dict[str, Any]) -> Dict[str, Any]:
        """
        Mathematical Evaluation Model (Chapter 7.3):
        TPS = [(A * 0.5) + (S * 0.3)] / (T * 0.2)

        Parameters (Table 7.3):
        A: Accuracy (50%) - Precision of tool alignment
        S: Safety (30%) - Adherence to procedural safety
        T: Efficiency (20%) - Completion time relative to expert benchmark
        """
        accuracy = max(0.0, min(100.0, session["accuracy_score"]))
        safety = max(0.0, min(100.0, session["safety_score"]))

        benchmark_time = session.get("benchmark_time", 180.0)
        elapsed = max(5.0, session.get("elapsed_time", 10.0))

        # Normalized time factor: 1.0 means equal to benchmark.
        # Faster is higher efficiency (e.g. 0.8), slower is lower efficiency (e.g. 1.4).
        # We normalize time efficiency ratio T_factor so that:
        # If student time == benchmark time, T_factor = 1.0 -> denominator is (1.0 * 0.2) = 0.2
        # Then [(100*0.5) + (100*0.3)] = 80 -> 80 / (1.0 * 0.2) = 400.
        # To map cleanly to a standardized 0-100 scale:
        # We compute: Weighted Base = (A * 0.5) + (S * 0.3)  [range 0 to 80]
        # Efficiency Score E = clamp(benchmark_time / elapsed, 0.4, 1.6)
        # Denominator factor T_param = max(0.6, min(1.8, elapsed / benchmark_time))
        # Raw TPS = [(A * 0.5) + (S * 0.3)] / (T_param * 0.2)
        # Scaled TPS = (Raw TPS / 400.0) * 100.0
        t_param = max(0.5, min(2.0, elapsed / benchmark_time))
        raw_tps = ((accuracy * 0.5) + (safety * 0.3)) / (t_param * 0.2)
        scaled_tps = round(min(100.0, max(0.0, (raw_tps / 400.0) * 100.0)), 1)

        efficiency_percentage = round(min(100.0, max(10.0, (benchmark_time / elapsed) * 100.0)), 1)

        return {
            "tps_score": scaled_tps,
            "raw_formula_value": round(raw_tps, 2),
            "accuracy": round(accuracy, 1),
            "safety": round(safety, 1),
            "efficiency": efficiency_percentage,
            "weightage": {"accuracy": 50, "safety": 30, "efficiency": 20},
            "formula_repr": f"[({accuracy:.1f} × 0.5) + ({safety:.1f} × 0.3)] / ({t_param:.2f} × 0.2)"
        }

    def _log_error(self, session: Dict[str, Any], error_type: str, user_tool: str, expected_tool: str, correction: str):
        error_record = {
            "id": str(uuid.uuid4())[:8],
            "session_id": session["session_id"],
            "module_id": session["module_id"],
            "step_id": session["current_node_id"],
            "error_type": error_type,
            "user_tool": user_tool,
            "expected_tool": expected_tool,
            "timestamp": time.time(),
            "correction": correction
        }
        db.error_store.append(error_record)


ai_mentor = AIMentorEngine()


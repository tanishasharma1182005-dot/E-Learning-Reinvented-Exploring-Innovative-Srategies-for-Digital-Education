"""
Edify - E-Learning Reinvented: Exploring Innovative Strategies for Digital Education
Flask Application & AI Middleware
Project by: Uday Aggarwal (Roll No: 2320211), CGC College of Engineering, Landran
Supervised by: Mr. Pankaj Palta
"""

from flask import Flask, render_template, jsonify, request
from ai_mentor_engine import MODULES_DATA, db, ai_mentor
import time

app = Flask(__name__)
app.config['SECRET_KEY'] = 'edify-camil-xr-ai-secret-2026'

# --- HTML Page Routes ---

@app.route('/')
def index():
    user = db.get_or_create_user("student_uday_2320211")
    return render_template('index.html', modules=MODULES_DATA, user=user)

@app.route('/dag')
def dag_view():
    user = db.get_or_create_user("student_uday_2320211")
    return render_template('dag.html', modules=MODULES_DATA, user=user)

@app.route('/analytics')
def analytics_view():
    user = db.get_or_create_user("student_uday_2320211")
    return render_template('analytics.html', modules=MODULES_DATA, user=user)

@app.route('/report')
def report_view():
    user = db.get_or_create_user("student_uday_2320211")
    return render_template('report.html', user=user)


# --- REST API Endpoints ---

@app.route('/api/modules', methods=['GET'])
def get_modules():
    return jsonify({
        "status": "success",
        "modules": MODULES_DATA
    })

@app.route('/api/session/start', methods=['POST'])
def session_start():
    data = request.get_json() or {}
    user_id = data.get('user_id', 'student_uday_2320211')
    module_id = data.get('module_id', 'cnc_machining')
    session = ai_mentor.start_session(user_id, module_id)
    return jsonify({
        "status": "success",
        "session": session,
        "module": MODULES_DATA.get(module_id)
    })

@app.route('/api/dag/validate', methods=['POST'])
def dag_validate():
    data = request.get_json() or {}
    session_id = data.get('session_id')
    user_tool = data.get('tool', 'NONE')
    coords = data.get('coordinates', {'x': 0.0, 'y': 0.0, 'z': 0.0})
    request_hint = data.get('request_hint', False)

    result = ai_mentor.validate_action(
        session_id=session_id,
        user_tool=user_tool,
        user_coords=coords,
        request_hint=request_hint
    )
    return jsonify(result)

@app.route('/api/ai/ghost_hint', methods=['POST'])
def trigger_ghost_hint():
    data = request.get_json() or {}
    session_id = data.get('session_id')
    result = ai_mentor.validate_action(
        session_id=session_id,
        user_tool='REQUEST_HINT',
        user_coords={'x': 999.0, 'y': 999.0, 'z': 999.0},
        request_hint=True
    )
    return jsonify(result)

@app.route('/api/analytics/summary', methods=['GET'])
def get_analytics_summary():
    """
    Returns empirical evaluation data matching Chapter 9 of Project Report:
    - 50 engineering students pilot study at CGC Landran
    - Table 9.1: Evaluation Metrics Comparison (Traditional vs Edify)
    - Learning Retention Pyramid (CAMIL model)
    - Error Store distribution
    """
    pilot_metrics = {
        "study_participants": 50,
        "institution": "CGC College of Engineering, Landran",
        "comparison_table_9_1": [
            {
                "metric": "Completion Time (minutes)",
                "traditional": 42.0,
                "edify": 25.0,
                "improvement": "+40.5% faster"
            },
            {
                "metric": "Error Frequency (avg errors/student)",
                "traditional": 14.0,
                "edify": 3.0,
                "improvement": "78.5% reduction"
            },
            {
                "metric": "Knowledge Retention (7-day post test)",
                "traditional": 35.0,
                "edify": 88.0,
                "improvement": "+151% retention"
            }
        ],
        "qualitative_survey": {
            "confidence_operating_machinery": 92.0,
            "ghost_hints_usefulness": 88.0,
            "preferred_over_textbook": 95.0
        },
        "retention_pyramid": [
            {"level": "Lecture", "rate": 5, "type": "Passive"},
            {"level": "Reading", "rate": 10, "type": "Passive"},
            {"level": "Audio-Visual", "rate": 20, "type": "Passive"},
            {"level": "Demonstration", "rate": 30, "type": "Demonstrative"},
            {"level": "Group Discussion", "rate": 50, "type": "Interactive"},
            {"level": "Learning by Doing (Edify VR/AR)", "rate": 75, "type": "Active Immersive"},
            {"level": "Teaching Others / Mastering", "rate": 90, "type": "Mastery"}
        ]
    }

    # Error analysis by module & step from Error_Store
    error_counts = {}
    for err in db.error_store:
        key = f"{err['module_id']}: {err['error_type']}"
        error_counts[key] = error_counts.get(key, 0) + 1

    return jsonify({
        "status": "success",
        "pilot_metrics": pilot_metrics,
        "error_distribution": error_counts,
        "recent_errors": db.error_store[-10:],
        "user_profiles": list(db.user_profiles.values())
    })

@app.route('/api/user/profile', methods=['GET'])
def get_user_profile():
    user = db.get_or_create_user("student_uday_2320211")
    return jsonify({"status": "success", "profile": user})

if __name__ == '__main__':
    import os
    port = int(os.environ.get('PORT', 5050))
    print(f"Starting Edify Web Application on http://127.0.0.1:{port} ...")
    app.run(host='0.0.0.0', port=port, debug=False)

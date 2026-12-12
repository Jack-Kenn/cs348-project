from flask import Flask, request, jsonify
from flask_cors import CORS
import mysql.connector

import os
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app)

DB_CONFIG = {
    "host": os.getenv("DB_HOST"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD"),
    "database": os.getenv("DB_NAME"),
}

def get_db():
    return mysql.connector.connect(**DB_CONFIG)

@app.route("/api/games", methods=["GET"])
def get_games():
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT game_id, name, is_cooperative FROM Games ORDER BY name")
    games = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(games)

@app.route("/api/players", methods=["GET"])
def get_players():
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT player_id, name FROM Players ORDER BY name")
    players = cursor.fetchall()
    cursor.close()
    conn.close()
    return jsonify(players)

@app.route("/api/sessions", methods=["GET"])
def list_sessions():
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute("""
        SELECT s.session_id, s.play_date, s.game_id, g.name AS game_name, s.result, s.duration, s.notes
        FROM PlaySessions s
        JOIN Games g ON s.game_id = g.game_id
        ORDER BY s.play_date DESC, s.session_id DESC
    """)
    sessions = cursor.fetchall()

    for s in sessions:
        cursor.execute("""
            SELECT sp.player_id, p.name, sp.score, sp.placement
            FROM SessionPlayers sp
            JOIN Players p ON sp.player_id = p.player_id
            WHERE sp.session_id = %s
            ORDER BY sp.placement
        """, (s["session_id"],))
        s["players"] = cursor.fetchall()

    cursor.close()
    conn.close()
    return jsonify(sessions)

@app.route("/api/sessions", methods=["POST"])
def create_session():
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            INSERT INTO PlaySessions(play_date, game_id, result, duration, notes)
            VALUES (%s, %s, %s, %s, %s)
        """, (data["play_date"], data["game_id"], data.get("result"), data.get("duration"), data.get("notes")))

        new_id = cursor.lastrowid

        for pl in data.get("players", []):
            cursor.execute("""
                INSERT INTO SessionPlayers(session_id, player_id, score, placement)
                VALUES (%s, %s, %s, %s)
            """, (new_id, pl["player_id"], pl.get("score"), pl.get("placement")))

        conn.commit()
        return jsonify({"session_id": new_id}), 200
    
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        cursor.close()
        conn.close()

@app.route("/api/sessions/<int:session_id>", methods=["PUT"])
def update_session(session_id):
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("""
            UPDATE PlaySessions
            SET play_date = %s, game_id = %s, result = %s, duration = %s, notes = %s
            WHERE session_id = %s
        """, (data["play_date"], data["game_id"], data.get("result"), data.get("duration"), data.get("notes"), session_id))

        cursor.execute("DELETE FROM SessionPlayers WHERE session_id = %s", (session_id,))

        for pl in data.get("players", []):
            cursor.execute("""
                INSERT INTO SessionPlayers(session_id, player_id, score, placement)
                VALUES (%s, %s, %s, %s)
            """, (session_id, pl["player_id"], pl.get("score"), pl.get("placement")))

        conn.commit()
        return jsonify({"updated": session_id})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        cursor.close()
        conn.close()

@app.route("/api/sessions/<int:session_id>", methods=["DELETE"])
def delete_session(session_id):

    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM PlaySessions WHERE session_id = %s", (session_id,))

        conn.commit()
        return jsonify({"deleted": session_id})
    except Exception as e:
        conn.rollback()
        return jsonify({"error": str(e)}), 400
    finally:
        cursor.close()
        conn.close()

@app.route("/api/report", methods=["GET"])
def report():
    start = request.args.get("start")
    end = request.args.get("end")
    game_id = request.args.get("game_id")
    player_id = request.args.get("player_id")

    conditions = []
    params = []

    if start:
        conditions.append("s.play_date >= %s")
        params.append(start)
    if end:
        conditions.append("s.play_date <= %s")
        params.append(end)
    if game_id:
        conditions.append("s.game_id = %s")
        params.append(game_id)
    if player_id:
        conditions.append("s.session_id IN (SELECT session_id FROM SessionPlayers WHERE player_id = %s)")
        params.append(player_id)

    where_sql = " AND ".join(conditions) if conditions else "1=1"

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    cursor.execute(f"""
        SELECT s.session_id, s.play_date, g.name AS game_name, s.result, s.duration, s.notes
        FROM PlaySessions s
        JOIN Games g ON s.game_id = g.game_id
        WHERE {where_sql}
        ORDER BY s.play_date DESC
    """, params)
    sessions = cursor.fetchall()

    cursor.execute(f"""
        SELECT COUNT(*) AS session_count, AVG(s.duration) AS avg_duration, AVG(g.complexity) AS avg_complexity
        FROM PlaySessions s
        JOIN Games g ON s.game_id = g.game_id
        WHERE {where_sql}
    """, params)
    stats = cursor.fetchone()

    cursor.execute(f"""
        SELECT AVG(sp.score) AS avg_score
        FROM SessionPlayers sp
        WHERE sp.session_id IN (
            SELECT s.session_id
            FROM PlaySessions s
            JOIN Games g ON s.game_id = g.game_id
            WHERE {where_sql}
        )
    """, params)
    stats["avg_score"] = cursor.fetchone()["avg_score"]

    cursor.execute(f"""
        SELECT p.name, COUNT(*) AS wins
        FROM SessionPlayers sp
        JOIN Players p ON sp.player_id = p.player_id
        WHERE sp.placement = 1 AND sp.session_id IN (
                SELECT s.session_id
                FROM PlaySessions s
                JOIN Games g ON s.game_id = g.game_id
                WHERE {where_sql}
            )
        GROUP BY p.player_id, p.name
        ORDER BY wins DESC
    """, params)
    wins_per_player = cursor.fetchall()

    cursor.close()
    conn.close()

    return jsonify({
        "sessions": sessions,
        "stats": stats,
        "wins_per_player": wins_per_player,
    })

if __name__ == "__main__":
    app.run(debug=True, port=5000)
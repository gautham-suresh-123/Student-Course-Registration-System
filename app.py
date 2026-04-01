from flask import Flask, request, jsonify
from flask_cors import CORS
from db import get_db

app = Flask(__name__)
CORS(app)


# ================= HOME =================
@app.route('/')
def home():
    return jsonify({"message": "🚀 Student Course Registration API Running"})


# ================= REGISTER =================
@app.route('/register', methods=['POST'])
def register():
    data = request.json
    if not data:
        return jsonify({"success": False, "message": "No data provided"}), 400

    db = get_db()
    cursor = db.cursor()
    try:
        cursor.execute(
            "INSERT INTO student (name, email, password, dept_id) VALUES (%s, %s, %s, %s)",
            (
                data.get('name'),
                data.get('email'),
                data.get('password'),
                int(data.get('dept_id', 1))
            )
        )
        db.commit()
        return jsonify({"success": True, "message": "User registered successfully"})

    except Exception as e:
        db.rollback()
        print("REGISTER ERROR:", e)
        if "Duplicate entry" in str(e):
            return jsonify({"success": False, "message": "Email already registered"}), 409
        return jsonify({"success": False, "message": "Registration failed"}), 500

    finally:
        cursor.close()
        db.close()


# ================= LOGIN =================
@app.route('/login', methods=['POST'])
def login():
    data = request.json
    if not data:
        return jsonify({"success": False}), 400

    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        # Also fetch dept_name via JOIN for richer dashboard info
        cursor.execute("""
            SELECT s.student_id, s.name, s.email, d.dept_name
            FROM student s
            LEFT JOIN department d ON s.dept_id = d.dept_id
            WHERE s.email = %s AND s.password = %s
        """, (data.get('email'), data.get('password')))

        user = cursor.fetchone()

        if user:
            return jsonify({
                "success": True,
                "student_id": user['student_id'],
                "name":       user['name'] or "Student",
                "dept_name":  user['dept_name'] or ""
            })
        else:
            return jsonify({"success": False, "message": "Invalid email or password"})

    except Exception as e:
        print("LOGIN ERROR:", e)
        return jsonify({"success": False, "message": "Server error"}), 500

    finally:
        cursor.close()
        db.close()


# ================= GET COURSES =================
@app.route('/courses', methods=['GET'])
def courses():
    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        # FIX: reg_id (not registration_id), lowercase table names
        # Also pull faculty name via teaches JOIN for display
        cursor.execute("""
            SELECT
                c.course_id,
                c.course_name,
                c.credits,
                c.max_seats,
                COUNT(DISTINCT r.reg_id)   AS registered,
                GROUP_CONCAT(f.name SEPARATOR ', ') AS faculty
            FROM course c
            LEFT JOIN registration r  ON c.course_id  = r.course_id
            LEFT JOIN teaches      t  ON c.course_id  = t.course_id
            LEFT JOIN faculty      f  ON t.faculty_id = f.faculty_id
            GROUP BY c.course_id, c.course_name, c.credits, c.max_seats
            ORDER BY c.course_id
        """)
        return jsonify(cursor.fetchall())

    except Exception as e:
        print("COURSE ERROR:", e)
        return jsonify([]), 500

    finally:
        cursor.close()
        db.close()


# ================= VERIFY + REGISTER =================
@app.route('/verify_and_register', methods=['POST'])
def verify_and_register():
    data = request.json
    if not data:
        return jsonify({"success": False, "message": "No data provided"}), 400

    student_id = data.get('student_id')
    course_id  = data.get('course_id')
    rollno     = data.get('rollno')
    year       = data.get('year')
    cls        = data.get('class')

    # Guard against missing session values
    if not student_id or not course_id:
        return jsonify({
            "success": False,
            "message": "Session expired. Please log in again."
        }), 401

    # Validate rollno
    if not rollno or len(str(rollno).strip()) < 3:
        return jsonify({"success": False, "message": "Invalid Roll No"}), 400

    # Validate year
    try:
        year_int = int(year)
        if year_int not in [1, 2, 3, 4]:
            raise ValueError
    except (ValueError, TypeError):
        return jsonify({"success": False, "message": "Invalid Year (must be 1–4)"}), 400

    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        # Already enrolled check (lowercase table)
        cursor.execute(
            "SELECT 1 FROM verification WHERE student_id=%s AND course_id=%s",
            (student_id, course_id)
        )
        if cursor.fetchone():
            return jsonify({"success": False, "message": "Already enrolled in this course"})

        # Seat availability (FIX: reg_id, lowercase table)
        cursor.execute(
            "SELECT COUNT(reg_id) AS cnt FROM registration WHERE course_id=%s",
            (course_id,)
        )
        count = cursor.fetchone()['cnt']

        cursor.execute(
            "SELECT max_seats FROM course WHERE course_id=%s",
            (course_id,)
        )
        row = cursor.fetchone()
        if not row:
            return jsonify({"success": False, "message": "Course not found"}), 404

        if count >= row['max_seats']:
            return jsonify({"success": False, "message": "No seats available — course is full"})

        cursor.execute(
            "INSERT INTO verification (student_id, course_id, rollno, year, `class`) VALUES (%s,%s,%s,%s,%s)",
            (student_id, course_id, rollno.strip(), year_int, cls)
        )
        cursor.execute(
            "INSERT INTO registration (student_id, course_id, status) VALUES (%s,%s,'Verified')",
            (student_id, course_id)
        )
        db.commit()

        return jsonify({"success": True, "message": "Enrollment successful!"})

    except Exception as e:
        print("VERIFY ERROR:", e)          # <-- check Flask terminal too
        try:
            db.rollback()
        except Exception:
            pass
        print("VERIFY ERROR:", e)
        return jsonify({"success": False, "message": f"DB Error: {str(e)}"}), 500

    finally:
        cursor.close()
        db.close()


# ================= GET DEPARTMENTS (for register dropdown) =================
@app.route('/departments', methods=['GET'])
def departments():
    db = get_db()
    cursor = db.cursor(dictionary=True)
    try:
        cursor.execute("SELECT dept_id, dept_name FROM department ORDER BY dept_id")
        return jsonify(cursor.fetchall())
    except Exception as e:
        print("DEPT ERROR:", e)
        return jsonify([]), 500
    finally:
        cursor.close()
        db.close()


# ================= RUN =================
if __name__ == '__main__':
    app.run(debug=True)
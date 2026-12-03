from prometheus_flask_exporter import PrometheusMetrics
from flask import Flask, request, jsonify
from flask_cors import CORS
from database import db, init_db
from datetime import datetime, date

app = Flask(__name__)

CORS(app)
# Prometheus Monitoring
metrics = PrometheusMetrics(app)

init_db(app)


# Student Model
class Student(db.Model):
    __tablename__ = "students"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    phone = db.Column(db.String(10), nullable=False)
    course = db.Column(db.String(100), nullable=False)
    enrollment_date = db.Column(db.Date, nullable=False)
    status = db.Column(db.String(20), default="Active")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "phone": self.phone,
            "course": self.course,
            "enrollmentDate": self.enrollment_date.isoformat(),
            "status": self.status
        }


# Create database tables
with app.app_context():
    db.create_all()


# Home API
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "message": "Student Management API is running",
        "status": "success"
    })


# Get all students
@app.route("/api/students", methods=["GET"])
def get_students():
    students = Student.query.order_by(Student.id.desc()).all()

    return jsonify([student.to_dict() for student in students]), 200


# Get single student
@app.route("/api/students/<int:id>", methods=["GET"])
def get_student(id):
    student = db.session.get(Student, id)

    if not student:
        return jsonify({"error": "Student not found"}), 404

    return jsonify(student.to_dict()), 200


# Add student
@app.route("/api/students", methods=["POST"])
def add_student():
    data = request.get_json(silent=True) or {}

    required = [
        "name", "email", "phone",
        "course", "enrollmentDate"
    ]

    for field in required:
        if not data.get(field):
            return jsonify({
                "error": f"{field} is required"
            }), 400

    if Student.query.filter_by(email=data["email"].strip()).first():
        return jsonify({
            "error": "Email already registered"
        }), 409

    try:
        student = Student(
            name=data["name"].strip(),
            email=data["email"].strip(),
            phone=data["phone"].strip(),
            course=data["course"].strip(),
            enrollment_date=date.fromisoformat(data["enrollmentDate"]),
            status=data.get("status", "Active")
        )

        db.session.add(student)
        db.session.commit()

        return jsonify({
            "message": "Student added successfully",
            "student": student.to_dict()
        }), 201

    except ValueError:
        db.session.rollback()
        return jsonify({"error": "Invalid enrollment date"}), 400

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Unable to add student"}), 500


# Update student
@app.route("/api/students/<int:id>", methods=["PUT"])
def update_student(id):
    student = db.session.get(Student, id)

    if not student:
        return jsonify({"error": "Student not found"}), 404

    data = request.get_json(silent=True) or {}

    try:
        if "name" in data:
            student.name = data["name"].strip()

        if "email" in data:
            email = data["email"].strip()

            existing = Student.query.filter(
                Student.email == email,
                Student.id != id
            ).first()

            if existing:
                return jsonify({"error": "Email already registered"}), 409

            student.email = email

        if "phone" in data:
            student.phone = data["phone"].strip()

        if "course" in data:
            student.course = data["course"].strip()

        if "enrollmentDate" in data:
            student.enrollment_date = date.fromisoformat(
                data["enrollmentDate"]
            )

        if "status" in data:
            student.status = data["status"]

        db.session.commit()

        return jsonify({
            "message": "Student updated successfully",
            "student": student.to_dict()
        }), 200

    except ValueError:
        db.session.rollback()
        return jsonify({"error": "Invalid enrollment date"}), 400

    except Exception:
        db.session.rollback()
        return jsonify({"error": "Unable to update student"}), 500


# Delete student
@app.route("/api/students/<int:id>", methods=["DELETE"])
def delete_student(id):
    student = db.session.get(Student, id)

    if not student:
        return jsonify({"error": "Student not found"}), 404

    db.session.delete(student)
    db.session.commit()

    return jsonify({
        "message": "Student deleted successfully"
    }), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
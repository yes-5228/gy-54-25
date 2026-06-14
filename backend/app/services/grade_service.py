from ..extensions import db
from ..models import Grade, Student
from .gpa import calculate_summary, score_to_point


def list_grades():
    return Grade.query.order_by(Grade.updated_at.desc()).all()


def get_or_create_student(student_no, name, major="", class_name=""):
    student = Student.query.filter_by(student_no=student_no).first()
    if student:
        student.name = name or student.name
        student.major = major if major is not None else student.major
        student.class_name = class_name if class_name is not None else student.class_name
        return student

    student = Student(
        student_no=student_no,
        name=name,
        major=major or "",
        class_name=class_name or "",
    )
    db.session.add(student)
    return student


def create_grade(payload):
    student = get_or_create_student(
        payload["studentNo"],
        payload["studentName"],
        payload.get("major", ""),
        payload.get("className", ""),
    )
    grade = Grade(
        student=student,
        course_code=payload["courseCode"],
        course_name=payload["courseName"],
        credit=float(payload["credit"]),
        score=float(payload["score"]),
        semester=payload["semester"],
        teacher=payload["teacher"],
    )
    db.session.add(grade)
    db.session.commit()
    return grade


def update_grade(grade, payload):
    if "courseCode" in payload:
        grade.course_code = payload["courseCode"]
    if "courseName" in payload:
        grade.course_name = payload["courseName"]
    if "credit" in payload:
        grade.credit = float(payload["credit"])
    if "score" in payload:
        grade.score = float(payload["score"])
    if "semester" in payload:
        grade.semester = payload["semester"]
    if "teacher" in payload:
        grade.teacher = payload["teacher"]
    db.session.commit()
    return grade


def get_transcript(student_no):
    student = Student.query.filter_by(student_no=student_no).first()
    if not student:
        return None
    grades = Grade.query.filter_by(student_id=student.id).order_by(Grade.semester.desc(), Grade.course_code).all()
    return {
        "student": student.to_dict(),
        "summary": calculate_summary(grades),
        "grades": [grade.to_dict() for grade in grades],
    }


def list_majors():
    rows = (
        db.session.query(Student.major)
        .filter(Student.major != "")
        .distinct()
        .order_by(Student.major.asc())
        .all()
    )
    return [row[0] for row in rows]


def list_classes(major=None):
    query = db.session.query(Student.class_name).filter(Student.class_name != "").distinct()
    if major:
        query = query.filter(Student.major == major)
    rows = query.order_by(Student.class_name.asc()).all()
    return [row[0] for row in rows]


def list_courses():
    rows = (
        db.session.query(Grade.course_code, Grade.course_name)
        .distinct()
        .order_by(Grade.course_code.asc())
        .all()
    )
    return [{"courseCode": row[0], "courseName": row[1]} for row in rows]


def _build_overview(grades):
    if not grades:
        return {
            "studentCount": 0,
            "courseCount": 0,
            "recordCount": 0,
            "passedCount": 0,
            "passedRate": 0,
            "averageScore": 0,
            "averageGpa": 0,
            "scoreDistribution": {"excellent": 0, "good": 0, "medium": 0, "pass": 0, "fail": 0},
        }

    student_ids = {g.student_id for g in grades}
    course_codes = {g.course_code for g in grades}
    passed = [g for g in grades if g.score >= 60]

    total_score = sum(g.score for g in grades)
    total_gpa_points = sum(g.credit * score_to_point(g.score) for g in grades)
    total_credit = sum(g.credit for g in grades)

    dist = {"excellent": 0, "good": 0, "medium": 0, "pass": 0, "fail": 0}
    for g in grades:
        if g.score >= 90:
            dist["excellent"] += 1
        elif g.score >= 80:
            dist["good"] += 1
        elif g.score >= 70:
            dist["medium"] += 1
        elif g.score >= 60:
            dist["pass"] += 1
        else:
            dist["fail"] += 1

    return {
        "studentCount": len(student_ids),
        "courseCount": len(course_codes),
        "recordCount": len(grades),
        "passedCount": len(passed),
        "passedRate": round(len(passed) / len(grades) * 100, 2),
        "averageScore": round(total_score / len(grades), 2),
        "averageGpa": round(total_gpa_points / total_credit, 2) if total_credit else 0,
        "scoreDistribution": dist,
    }


def get_admin_overview(major=None, class_name=None, course_code=None):
    query = Grade.query.join(Student, Grade.student_id == Student.id)
    if major:
        query = query.filter(Student.major == major)
    if class_name:
        query = query.filter(Student.class_name == class_name)
    if course_code:
        query = query.filter(Grade.course_code == course_code)

    grades = query.order_by(Grade.updated_at.desc()).all()
    overview = _build_overview(grades)

    return {
        "filters": {"major": major, "className": class_name, "courseCode": course_code},
        "overview": overview,
        "grades": [grade.to_dict() for grade in grades],
    }

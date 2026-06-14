from flask import Blueprint, jsonify, request

from ..services.grade_service import (
    get_admin_overview,
    list_classes,
    list_courses,
    list_majors,
)

admin_bp = Blueprint("admin", __name__)


@admin_bp.get("/majors")
def majors():
    return jsonify(list_majors())


@admin_bp.get("/classes")
def classes():
    major = request.args.get("major")
    return jsonify(list_classes(major=major))


@admin_bp.get("/courses")
def courses():
    return jsonify(list_courses())


@admin_bp.get("/overview")
def overview():
    major = request.args.get("major") or None
    class_name = request.args.get("className") or None
    course_code = request.args.get("courseCode") or None
    return jsonify(get_admin_overview(major=major, class_name=class_name, course_code=course_code))

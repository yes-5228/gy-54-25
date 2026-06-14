import { BarChart3, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../api/client";
import GradeTable from "../components/GradeTable";
import Notice from "../components/Notice";

const distLabels = {
  excellent: "优秀 (≥90)",
  good: "良好 (80-89)",
  medium: "中等 (70-79)",
  pass: "及格 (60-69)",
  fail: "不及格 (<60)",
};

const distColors = {
  excellent: "#1f7a6d",
  good: "#2d7dd2",
  medium: "#f4b860",
  pass: "#8b5cf6",
  fail: "#ef4444",
};

export default function AdminPage() {
  const [majors, setMajors] = useState([]);
  const [classes, setClasses] = useState([]);
  const [courses, setCourses] = useState([]);
  const [filters, setFilters] = useState({ major: "", className: "", courseCode: "" });
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadMeta = async () => {
    try {
      const [m, c] = await Promise.all([api.listMajors(), api.listCourses()]);
      setMajors(m);
      setCourses(c);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    }
  };

  const loadClasses = async (major) => {
    try {
      const list = await api.listClasses(major || undefined);
      setClasses(list);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    }
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const result = await api.getAdminOverview({
        major: filters.major || undefined,
        className: filters.className || undefined,
        courseCode: filters.courseCode || undefined,
      });
      setData(result);
    } catch (error) {
      setNotice({ type: "error", message: error.message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadClasses(filters.major);
  }, [filters.major]);

  useEffect(() => {
    loadOverview();
  }, [filters]);

  const updateFilter = (field, value) => {
    setFilters((current) => {
      const next = { ...current, [field]: value };
      if (field === "major" && value !== current.major) {
        next.className = "";
      }
      return next;
    });
  };

  const resetFilters = () => {
    setFilters({ major: "", className: "", courseCode: "" });
  };

  const maxDist = data ? Math.max(...Object.values(data.overview.scoreDistribution), 1) : 1;

  return (
    <section className="page">
      <header className="page-header">
        <div>
          <h1>院系管理员视图</h1>
          <p>按专业、班级和课程查看整体成绩情况与统计数据。</p>
        </div>
      </header>

      <Notice notice={notice} />

      <div className="panel">
        <div className="panel-head">
          <h2>筛选条件</h2>
          <button className="text-button" onClick={resetFilters} type="button">
            <RefreshCw size={16} />
            重置
          </button>
        </div>
        <div className="filter-grid">
          <label>
            专业
            <select value={filters.major} onChange={(event) => updateFilter("major", event.target.value)}>
              <option value="">全部专业</option>
              {majors.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label>
            班级
            <select
              value={filters.className}
              onChange={(event) => updateFilter("className", event.target.value)}
              disabled={!filters.major && classes.length === 0}
            >
              <option value="">全部班级</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            课程
            <select value={filters.courseCode} onChange={(event) => updateFilter("courseCode", event.target.value)}>
              <option value="">全部课程</option>
              {courses.map((c) => (
                <option key={c.courseCode} value={c.courseCode}>
                  {c.courseName} ({c.courseCode})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {data && (
        <>
          <div className="metric-grid admin-metrics">
            <div className="metric">
              <span>学生人数</span>
              <strong>{data.overview.studentCount}</strong>
            </div>
            <div className="metric">
              <span>课程门数</span>
              <strong>{data.overview.courseCount}</strong>
            </div>
            <div className="metric">
              <span>成绩记录</span>
              <strong>{data.overview.recordCount}</strong>
            </div>
            <div className="metric">
              <span>及格率</span>
              <strong>{data.overview.passedRate}%</strong>
            </div>
            <div className="metric">
              <span>平均分</span>
              <strong>{data.overview.averageScore}</strong>
            </div>
            <div className="metric">
              <span>平均 GPA</span>
              <strong>{data.overview.averageGpa}</strong>
            </div>
          </div>

          <div className="split-grid narrow">
            <div className="panel">
              <div className="panel-head">
                <h2>
                  <BarChart3 size={18} />
                  成绩分布
                </h2>
              </div>
              <div className="dist-chart">
                {Object.entries(data.overview.scoreDistribution).map(([key, count]) => {
                  const pct = (count / maxDist) * 100;
                  return (
                    <div className="dist-row" key={key}>
                      <div className="dist-label">{distLabels[key]}</div>
                      <div className="dist-bar-wrap">
                        <div className="dist-bar" style={{ width: `${pct}%`, background: distColors[key] }} />
                      </div>
                      <div className="dist-count">{count}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="panel">
              <div className="panel-head">
                <h2>当前筛选</h2>
              </div>
              <div className="filter-summary">
                <div className="filter-item">
                  <span>专业</span>
                  <strong>{data.filters.major || "全部"}</strong>
                </div>
                <div className="filter-item">
                  <span>班级</span>
                  <strong>{data.filters.className || "全部"}</strong>
                </div>
                <div className="filter-item">
                  <span>课程</span>
                  <strong>
                    {data.filters.courseCode
                      ? courses.find((c) => c.courseCode === data.filters.courseCode)?.courseName ||
                        data.filters.courseCode
                      : "全部"}
                  </strong>
                </div>
                <div className="filter-item">
                  <span>及格人数</span>
                  <strong>
                    {data.overview.passedCount} / {data.overview.recordCount}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2>成绩明细</h2>
              {loading && <span className="muted">加载中...</span>}
            </div>
            <GradeTable grades={data.grades} />
          </div>
        </>
      )}
    </section>
  );
}

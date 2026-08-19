/* =========================================================
   یار دانش‌آموز - Reports Module
   فایل: js/reports.js

   مسئول:
   - گزارش روزانه
   - گزارش هفتگی
   - گزارش ماهانه
   - محاسبه زمان مطالعه
   - محاسبه وضعیت کارها
   - درس‌های مطالعه‌شده
   - آزمون‌های پیش‌رو
   - پیشرفت واقعی
   - امتیازها
   - خروجی CSV
   - خروجی Excel-compatible CSV
   - چاپ / ذخیره PDF
   ========================================================= */

(function () {
    "use strict";

    const Reports = {
        initialized: false,
        currentPeriod: "daily",

        cache: {
            subjects: [],
            tasks: [],
            exams: [],
            sessions: []
        }
    };


    /* =========================================================
       ابزارهای عمومی
       ========================================================= */

    function getApp() {
        return window.StudentYarApp || null;
    }

    function getDB() {
        return window.StudentYarDB || null;
    }

    function qs(selector, parent) {
        return (parent || document).querySelector(selector);
    }

    function qsa(selector, parent) {
        return Array.from(
            (parent || document).querySelectorAll(selector)
        );
    }

    function escapeHTML(value) {
        const div = document.createElement("div");
        div.textContent =
            value === null || value === undefined
                ? ""
                : String(value);

        return div.innerHTML;
    }

    function showToast(message, type) {
        const app = getApp();

        if (
            app &&
            typeof app.showToast === "function"
        ) {
            app.showToast(
                message,
                type || "info"
            );
        }
    }


    /* =========================================================
       تاریخ محلی
       ========================================================= */

    function parseISODate(dateString) {
        if (!dateString) {
            return null;
        }

        const parts =
            String(dateString).split("-");

        if (parts.length !== 3) {
            return null;
        }

        const year = Number(parts[0]);
        const month = Number(parts[1]);
        const day = Number(parts[2]);

        if (
            !Number.isFinite(year) ||
            !Number.isFinite(month) ||
            !Number.isFinite(day)
        ) {
            return null;
        }

        return new Date(
            year,
            month - 1,
            day
        );
    }


    function toISODate(date) {
        const year =
            date.getFullYear();

        const month =
            String(
                date.getMonth() + 1
            ).padStart(2, "0");

        const day =
            String(
                date.getDate()
            ).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


    function getTodayISODate() {
        const app = getApp();

        if (
            app &&
            typeof app.getTodayISODate === "function"
        ) {
            return app.getTodayISODate();
        }

        return toISODate(
            new Date()
        );
    }


    function getStartOfWeek(date) {
        const result =
            new Date(date);

        const day =
            result.getDay();

        result.setDate(
            result.getDate() - day
        );

        result.setHours(
            0,
            0,
            0,
            0
        );

        return result;
    }


    function getEndOfWeek(date) {
        const result =
            getStartOfWeek(date);

        result.setDate(
            result.getDate() + 6
        );

        result.setHours(
            23,
            59,
            59,
            999
        );

        return result;
    }


    function getStartOfMonth(date) {
        return new Date(
            date.getFullYear(),
            date.getMonth(),
            1,
            0,
            0,
            0,
            0
        );
    }


    function getEndOfMonth(date) {
        return new Date(
            date.getFullYear(),
            date.getMonth() + 1,
            0,
            23,
            59,
            59,
            999
        );
    }


    /* =========================================================
       بازه گزارش
       ========================================================= */

    function getPeriodRange(period) {
        const today =
            parseISODate(
                getTodayISODate()
            ) || new Date();

        today.setHours(
            0,
            0,
            0,
            0
        );

        let start;
        let end;

        if (period === "weekly") {
            start =
                getStartOfWeek(today);

            end =
                getEndOfWeek(today);

        } else if (period === "monthly") {
            start =
                getStartOfMonth(today);

            end =
                getEndOfMonth(today);

        } else {
            start =
                new Date(today);

            end =
                new Date(today);

            end.setHours(
                23,
                59,
                59,
                999
            );
        }

        return {
            start,
            end,
            startISO: toISODate(start),
            endISO: toISODate(end)
        };
    }


    function isDateInRange(
        dateString,
        range
    ) {
        const date =
            parseISODate(dateString);

        if (!date) {
            return false;
        }

        return (
            date >= range.start &&
            date <= range.end
        );
    }


    /* =========================================================
       بارگذاری داده‌ها
       ========================================================= */

    async function loadData() {
        const db = getDB();

        if (!db) {
            throw new Error(
                "پایگاه داده در دسترس نیست."
            );
        }

        const [
            subjects,
            tasks,
            exams,
            sessions
        ] = await Promise.all([
            db.subjects.getAll(),
            db.tasks.getAll(),
            db.exams.getAll(),
            db.studySessions.getAll()
        ]);

        Reports.cache.subjects =
            Array.isArray(subjects)
                ? subjects
                : [];

        Reports.cache.tasks =
            Array.isArray(tasks)
                ? tasks
                : [];

        Reports.cache.exams =
            Array.isArray(exams)
                ? exams
                : [];

        Reports.cache.sessions =
            Array.isArray(sessions)
                ? sessions
                : [];

        return Reports.cache;
    }


    /* =========================================================
       محاسبات کارها
       ========================================================= */

    function calculateTaskStats(range) {
        const tasks =
            Reports.cache.tasks;

        const periodTasks =
            tasks.filter(task => {
                if (task.isSample) {
                    return true;
                }

                const relevantDate =
                    task.completedAt
                        ? toISODate(
                            new Date(
                                task.completedAt
                            )
                        )
                        : task.dueDate;

                return relevantDate
                    ? isDateInRange(
                        relevantDate,
                        range
                    )
                    : false;
            });

        const total =
            periodTasks.length;

        const completed =
            periodTasks.filter(
                task =>
                    task.status === "completed" ||
                    task.completed === true
            ).length;

        const remaining =
            Math.max(
                0,
                total - completed
            );

        const completionPercent =
            total > 0
                ? Math.round(
                    (completed / total) * 100
                )
                : 0;

        return {
            total,
            completed,
            remaining,
            completionPercent
        };
    }


    /* =========================================================
       محاسبه زمان مطالعه
       ========================================================= */

    function calculateStudyStats(range) {
        const sessions =
            Reports.cache.sessions;

        const periodSessions =
            sessions.filter(session =>
                isDateInRange(
                    session.date,
                    range
                )
            );

        let totalSeconds = 0;

        periodSessions.forEach(
            session => {
                const seconds =
                    Number(
                        session.durationSeconds
                    );

                const minutes =
                    Number(
                        session.durationMinutes
                    );

                if (
                    Number.isFinite(seconds) &&
                    seconds > 0
                ) {
                    totalSeconds += seconds;

                } else if (
                    Number.isFinite(minutes) &&
                    minutes > 0
                ) {
                    totalSeconds +=
                        minutes * 60;
                }
            }
        );

        const totalMinutes =
            Math.floor(
                totalSeconds / 60
            );

        const subjectIds =
            new Set(
                periodSessions
                    .map(
                        session =>
                            session.subjectId
                    )
                    .filter(Boolean)
            );

        return {
            sessions:
                periodSessions.length,

            totalSeconds,

            totalMinutes,

            subjectCount:
                subjectIds.size
        };
    }


    /* =========================================================
       درس‌های مطالعه‌شده
       ========================================================= */

    function calculateSubjectStudyStats(range) {
        const sessions =
            Reports.cache.sessions
                .filter(session =>
                    isDateInRange(
                        session.date,
                        range
                    )
                );

        const map = new Map();

        sessions.forEach(session => {
            const id =
                session.subjectId ||
                "unknown";

            const name =
                session.subjectName ||
                "درس نامشخص";

            if (!map.has(id)) {
                map.set(id, {
                    id,
                    name,
                    minutes: 0,
                    seconds: 0,
                    sessions: 0
                });
            }

            const item =
                map.get(id);

            const seconds =
                Number(
                    session.durationSeconds
                );

            const minutes =
                Number(
                    session.durationMinutes
                );

            if (
                Number.isFinite(seconds) &&
                seconds > 0
            ) {
                item.seconds += seconds;

            } else if (
                Number.isFinite(minutes) &&
                minutes > 0
            ) {
                item.seconds +=
                    minutes * 60;
            }

            item.sessions += 1;
        });

        return Array.from(
            map.values()
        )
            .map(item => ({
                ...item,
                minutes:
                    Math.floor(
                        item.seconds / 60
                    )
            }))
            .sort(
                (a, b) =>
                    b.seconds - a.seconds
            );
    }


    /* =========================================================
       آزمون‌ها
       ========================================================= */

    function calculateExamStats(range) {
        const today =
            getTodayISODate();

        const upcoming =
            Reports.cache.exams
                .filter(exam =>
                    exam.date &&
                    exam.date >= today
                )
                .sort(
                    (a, b) =>
                        String(a.date)
                            .localeCompare(
                                String(b.date)
                            )
                );

        const periodExams =
            Reports.cache.exams
                .filter(exam =>
                    isDateInRange(
                        exam.date,
                        range
                    )
                );

        return {
            upcoming,
            periodExams
        };
    }


    /* =========================================================
       پیشرفت درس‌ها
       ========================================================= */

    function calculateSubjectProgress() {
        return Reports.cache.subjects
            .map(subject => {
                const subjectTasks =
                    Reports.cache.tasks.filter(
                        task =>
                            task.subjectId ===
                            subject.id
                    );

                const total =
                    subjectTasks.length;

                const completed =
                    subjectTasks.filter(
                        task =>
                            task.status ===
                                "completed" ||
                            task.completed === true
                    ).length;

                const progress =
                    total > 0
                        ? Math.round(
                            (completed / total) *
                            100
                        )
                        : 0;

                return {
                    id: subject.id,
                    name: subject.name,
                    total,
                    completed,
                    progress
                };
            });
    }


    /* =========================================================
       محاسبه امتیازها
       ========================================================= */

    function calculatePoints(range) {
        const tasks =
            Reports.cache.tasks;

        const sessions =
            Reports.cache.sessions;

        let points = 0;

        tasks.forEach(task => {
            if (
                task.status === "completed" ||
                task.completed === true
            ) {
                const completedDate =
                    task.completedAt
                        ? toISODate(
                            new Date(
                                task.completedAt
                            )
                        )
                        : task.dueDate;

                if (
                    completedDate &&
                    isDateInRange(
                        completedDate,
                        range
                    )
                ) {
                    points += 10;
                }
            }
        });

        sessions.forEach(session => {
            if (
                !isDateInRange(
                    session.date,
                    range
                )
            ) {
                return;
            }

            const seconds =
                Number(
                    session.durationSeconds
                );

            const minutes =
                Number(
                    session.durationMinutes
                );

            const validMinutes =
                Number.isFinite(minutes)
                    ? minutes
                    : Math.floor(
                        (
                            Number.isFinite(seconds)
                                ? seconds
                                : 0
                        ) / 60
                    );

            if (validMinutes >= 15) {
                points += 15;
            }
        });

        /*
         * +20 برای کامل کردن تمام کارهای روزانه
         * فقط یک بار برای هر روز محاسبه می‌شود.
         */
        const rangeDays = [];

        const cursor =
            new Date(range.start);

        while (cursor <= range.end) {
            rangeDays.push(
                toISODate(cursor)
            );

            cursor.setDate(
                cursor.getDate() + 1
            );
        }

        rangeDays.forEach(date => {
            const dayTasks =
                tasks.filter(task => {
                    const taskDate =
                        task.dueDate;

                    return (
                        taskDate === date &&
                        !task.isSample
                    );
                });

            if (
                dayTasks.length > 0 &&
                dayTasks.every(
                    task =>
                        task.status ===
                            "completed" ||
                        task.completed === true
                )
            ) {
                points += 20;
            }
        });

        return points;
    }


    /* =========================================================
       گزارش کامل
       ========================================================= */

    function buildReport(period) {
        const range =
            getPeriodRange(period);

        const taskStats =
            calculateTaskStats(range);

        const studyStats =
            calculateStudyStats(range);

        const subjectStudyStats =
            calculateSubjectStudyStats(
                range
            );

        const examStats =
            calculateExamStats(range);

        const subjectProgress =
            calculateSubjectProgress();

        const points =
            calculatePoints(range);

        return {
            period,

            range,

            tasks: taskStats,

            study: studyStats,

            studiedSubjects:
                subjectStudyStats,

            exams: examStats,

            subjectProgress,

            points
        };
    }


    /* =========================================================
       فرمت زمان
       ========================================================= */

    function formatMinutes(minutes) {
        const value =
            Math.max(
                0,
                Math.floor(
                    Number(minutes) || 0
                )
            );

        if (value < 60) {
            return `${value} دقیقه`;
        }

        const hours =
            Math.floor(value / 60);

        const remaining =
            value % 60;

        if (remaining === 0) {
            return `${hours} ساعت`;
        }

        return `${hours} ساعت و ${remaining} دقیقه`;
    }


    /* =========================================================
       فرمت تاریخ فارسی
       ========================================================= */

    function formatDate(dateString) {
        const date =
            parseISODate(dateString);

        if (!date) {
            return "—";
        }

        const app = getApp();

        if (
            app &&
            typeof app.formatPersianDate ===
                "function"
        ) {
            return app.formatPersianDate(
                dateString
            );
        }

        try {
            return new Intl.DateTimeFormat(
                "fa-IR",
                {
                    year: "numeric",
                    month: "long",
                    day: "numeric"
                }
            ).format(date);

        } catch (error) {
            return dateString;
        }
    }


    /* =========================================================
       عنوان بازه
       ========================================================= */

    function getPeriodTitle(period) {
        if (period === "weekly") {
            return "گزارش هفتگی";
        }

        if (period === "monthly") {
            return "گزارش ماهانه";
        }

        return "گزارش روزانه";
    }


    /* =========================================================
       ساخت کارت گزارش
       ========================================================= */

    function renderReport(report) {
        const container =
            qs("#reports-container");

        if (!container) {
            return;
        }

        const topSubjects =
            report.studiedSubjects
                .slice(0, 5);

        const upcomingExams =
            report.exams.upcoming
                .slice(0, 5);

        const subjectProgressHTML =
            report.subjectProgress.length
                ? report.subjectProgress
                    .slice(0, 6)
                    .map(subject => `
                        <div class="report-subject-row">

                            <div class="report-subject-header">
                                <span>
                                    ${escapeHTML(
                                        subject.name
                                    )}
                                </span>

                                <strong>
                                    ${subject.progress}٪
                                </strong>
                            </div>

                            <div class="report-progress">
                                <span
                                    style="width:${Math.min(
                                        100,
                                        Math.max(
                                            0,
                                            subject.progress
                                        )
                                    )}%"
                                ></span>
                            </div>

                        </div>
                    `)
                    .join("")
                : `
                    <div class="report-empty">
                        هنوز اطلاعاتی برای پیشرفت درس‌ها وجود ندارد.
                    </div>
                `;


        const studiedSubjectsHTML =
            topSubjects.length
                ? topSubjects
                    .map(subject => `
                        <div class="report-list-row">
                            <span>
                                ${escapeHTML(
                                    subject.name
                                )}
                            </span>

                            <strong>
                                ${escapeHTML(
                                    formatMinutes(
                                        subject.minutes
                                    )
                                )}
                            </strong>
                        </div>
                    `)
                    .join("")
                : `
                    <div class="report-empty">
                        در این بازه مطالعه‌ای ثبت نشده است.
                    </div>
                `;


        const examsHTML =
            upcomingExams.length
                ? upcomingExams
                    .map(exam => `
                        <div class="report-list-row">
                            <span>
                                ${escapeHTML(
                                    exam.title ||
                                    "آزمون"
                                )}
                            </span>

                            <strong>
                                ${escapeHTML(
                                    formatDate(
                                        exam.date
                                    )
                                )}
                            </strong>
                        </div>
                    `)
                    .join("")
                : `
                    <div class="report-empty">
                        آزمون پیش‌رو ثبت نشده است.
                    </div>
                `;


        container.innerHTML = `
            <div class="reports-header">

                <div>
                    <span class="reports-eyebrow">
                        آمار واقعی برنامه
                    </span>

                    <h2>
                        ${escapeHTML(
                            getPeriodTitle(
                                report.period
                            )
                        )}
                    </h2>

                    <p>
                        ${escapeHTML(
                            formatDate(
                                report.range.startISO
                            )
                        )}
                        تا
                        ${escapeHTML(
                            formatDate(
                                report.range.endISO
                            )
                        )}
                    </p>
                </div>

                <div class="reports-actions">

                    <button
                        type="button"
                        class="btn btn-secondary"
                        id="reports-export-csv"
                    >
                        خروجی CSV
                    </button>

                    <button
                        type="button"
                        class="btn btn-secondary"
                        id="reports-print"
                    >
                        چاپ / PDF
                    </button>

                </div>

            </div>


            <div class="reports-period-tabs">

                <button
                    type="button"
                    class="report-period-button ${
                        report.period === "daily"
                            ? "active"
                            : ""
                    }"
                    data-report-period="daily"
                >
                    روزانه
                </button>

                <button
                    type="button"
                    class="report-period-button ${
                        report.period === "weekly"
                            ? "active"
                            : ""
                    }"
                    data-report-period="weekly"
                >
                    هفتگی
                </button>

                <button
                    type="button"
                    class="report-period-button ${
                        report.period === "monthly"
                            ? "active"
                            : ""
                    }"
                    data-report-period="monthly"
                >
                    ماهانه
                </button>

            </div>


            <div class="reports-stats-grid">

                <article class="report-stat-card">
                    <span>
                        کارهای انجام‌شده
                    </span>

                    <strong>
                        ${report.tasks.completed}
                    </strong>

                    <small>
                        از ${report.tasks.total} کار
                    </small>
                </article>


                <article class="report-stat-card">
                    <span>
                        کارهای باقی‌مانده
                    </span>

                    <strong>
                        ${report.tasks.remaining}
                    </strong>

                    <small>
                        تکمیل ${report.tasks.completionPercent}٪
                    </small>
                </article>


                <article class="report-stat-card">
                    <span>
                        زمان مطالعه
                    </span>

                    <strong>
                        ${escapeHTML(
                            formatMinutes(
                                report.study.totalMinutes
                            )
                        )}
                    </strong>

                    <small>
                        ${report.study.sessions} جلسه
                    </small>
                </article>


                <article class="report-stat-card">
                    <span>
                        درس‌های مطالعه‌شده
                    </span>

                    <strong>
                        ${report.study.subjectCount}
                    </strong>

                    <small>
                        درس
                    </small>
                </article>


                <article class="report-stat-card">
                    <span>
                        امتیاز
                    </span>

                    <strong>
                        ${report.points}
                    </strong>

                    <small>
                        امتیاز کسب‌شده
                    </small>
                </article>

            </div>


            <section class="report-section">

                <div class="report-section-header">
                    <h3>
                        وضعیت کارها
                    </h3>

                    <strong>
                        ${report.tasks.completionPercent}٪
                    </strong>
                </div>

                <div class="report-progress large">
                    <span
                        style="width:${Math.min(
                            100,
                            Math.max(
                                0,
                                report.tasks.completionPercent
                            )
                        )}%"
                    ></span>
                </div>

            </section>


            <section class="report-section">

                <div class="report-section-header">
                    <h3>
                        درس‌های مطالعه‌شده
                    </h3>
                </div>

                <div class="report-list">
                    ${studiedSubjectsHTML}
                </div>

            </section>


            <section class="report-section">

                <div class="report-section-header">
                    <h3>
                        پیشرفت درس‌ها
                    </h3>
                </div>

                <div class="report-subject-list">
                    ${subjectProgressHTML}
                </div>

            </section>


            <section class="report-section">

                <div class="report-section-header">
                    <h3>
                        آزمون‌های پیش‌رو
                    </h3>
                </div>

                <div class="report-list">
                    ${examsHTML}
                </div>

            </section>

        `;

        bindReportEvents();
    }


    /* =========================================================
       رویدادهای گزارش
       ========================================================= */

    function bindReportEvents() {
        qsa(
            "[data-report-period]"
        ).forEach(button => {
            button.addEventListener(
                "click",
                async () => {
                    Reports.currentPeriod =
                        button.dataset.reportPeriod;

                    await refresh();
                }
            );
        });


        const exportButton =
            qs("#reports-export-csv");

        if (exportButton) {
            exportButton.addEventListener(
                "click",
                () => {
                    exportCSV(
                        Reports.currentPeriod
                    );
                }
            );
        }


        const printButton =
            qs("#reports-print");

        if (printButton) {
            printButton.addEventListener(
                "click",
                printReport
            );
        }
    }


    /* =========================================================
       CSV
       ========================================================= */

    function escapeCSV(value) {
        if (
            value === null ||
            value === undefined
        ) {
            return "";
        }

        const text =
            String(value);

        if (
            text.includes('"') ||
            text.includes(",") ||
            text.includes("\n") ||
            text.includes("\r")
        ) {
            return `"${text.replace(
                /"/g,
                '""'
            )}"`;
        }

        return text;
    }


    function buildCSV(report) {
        const rows = [];

        rows.push([
            "نوع گزارش",
            getPeriodTitle(report.period)
        ]);

        rows.push([
            "از تاریخ",
            report.range.startISO
        ]);

        rows.push([
            "تا تاریخ",
            report.range.endISO
        ]);

        rows.push([]);

        rows.push([
            "شاخص",
            "مقدار"
        ]);

        rows.push([
            "تعداد کل کارها",
            report.tasks.total
        ]);

        rows.push([
            "کارهای انجام‌شده",
            report.tasks.completed
        ]);

        rows.push([
            "کارهای باقی‌مانده",
            report.tasks.remaining
        ]);

        rows.push([
            "درصد تکمیل کارها",
            report.tasks.completionPercent
        ]);

        rows.push([
            "تعداد جلسات مطالعه",
            report.study.sessions
        ]);

        rows.push([
            "زمان مطالعه به دقیقه",
            report.study.totalMinutes
        ]);

        rows.push([
            "تعداد درس‌های مطالعه‌شده",
            report.study.subjectCount
        ]);

        rows.push([
            "امتیاز",
            report.points
        ]);

        rows.push([]);

        rows.push([
            "درس",
            "زمان مطالعه",
            "تعداد جلسه"
        ]);

        report.studiedSubjects.forEach(
            subject => {
                rows.push([
                    subject.name,
                    subject.minutes,
                    subject.sessions
                ]);
            }
        );

        rows.push([]);

        rows.push([
            "آزمون",
            "تاریخ",
            "توضیحات"
        ]);

        report.exams.upcoming.forEach(
            exam => {
                rows.push([
                    exam.title || "",
                    exam.date || "",
                    exam.description || ""
                ]);
            }
        );

        return rows
            .map(row =>
                row
                    .map(escapeCSV)
                    .join(",")
            )
            .join("\r\n");
    }


    function downloadTextFile(
        content,
        filename,
        mimeType
    ) {
        const blob =
            new Blob(
                [content],
                {
                    type:
                        mimeType ||
                        "text/plain;charset=utf-8"
                }
            );

        const url =
            URL.createObjectURL(blob);

        const anchor =
            document.createElement("a");

        anchor.href = url;
        anchor.download = filename;

        document.body.appendChild(
            anchor
        );

        anchor.click();

        anchor.remove();

        window.setTimeout(
            () =>
                URL.revokeObjectURL(url),
            1000
        );
    }


    function exportCSV(period) {
        const report =
            buildReport(period);

        /*
         * BOM برای اینکه Excel فارسی را
         * درست تشخیص دهد.
         */
        const BOM = "\uFEFF";

        const csv =
            BOM +
            buildCSV(report);

        const today =
            getTodayISODate();

        downloadTextFile(
            csv,
            `student-yar-report-${period}-${today}.csv`,
            "text/csv;charset=utf-8"
        );

        showToast(
            "گزارش CSV آماده شد.",
            "success"
        );
    }


    /* =========================================================
       چاپ / ذخیره PDF
       ========================================================= */

    function printReport() {
        window.print();
    }


    /* =========================================================
       بروزرسانی
       ========================================================= */

    async function refresh() {
        try {
            await loadData();

            const report =
                buildReport(
                    Reports.currentPeriod
                );

            renderReport(report);

            return report;

        } catch (error) {
            console.error(
                "StudentYarReports: refresh error",
                error
            );

            const container =
                qs("#reports-container");

            if (container) {
                container.innerHTML = `
                    <div class="empty-state error-state">
                        <div class="empty-state-icon">
                            !
                        </div>

                        <h3>
                            دریافت گزارش ناموفق بود
                        </h3>

                        <p>
                            لطفاً دوباره تلاش کنید.
                        </p>

                        <button
                            type="button"
                            class="btn btn-primary"
                            id="reports-retry"
                        >
                            تلاش دوباره
                        </button>
                    </div>
                `;

                const retry =
                    qs("#reports-retry");

                if (retry) {
                    retry.addEventListener(
                        "click",
                        refresh
                    );
                }
            }

            return null;
        }
    }


    /* =========================================================
       دریافت گزارش بدون رندر
       ========================================================= */

    async function getReport(
        period
    ) {
        await loadData();

        return buildReport(
            period || "daily"
        );
    }


    /* =========================================================
       راه‌اندازی
       ========================================================= */

    async function init() {
        if (Reports.initialized) {
            return;
        }

        Reports.initialized = true;

        /*
         * اگر در index.html بخش گزارش‌ها
         * وجود داشته باشد، آن را فعال می‌کنیم.
         */
        const reportsContainer =
            qs("#reports-container");

        if (reportsContainer) {
            await refresh();
        }
    }


    /* =========================================================
       API عمومی
       ========================================================= */

    window.StudentYarReports = {
        init,
        refresh,
        getReport,

        buildReport,

        calculateTaskStats,
        calculateStudyStats,
        calculateSubjectStudyStats,
        calculateExamStats,
        calculateSubjectProgress,
        calculatePoints,

        exportCSV,
        printReport,

        formatMinutes,
        formatDate
    };

})();
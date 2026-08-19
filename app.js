/* =========================================================
   یار دانش‌آموز
   js/app.js
   هسته اصلی برنامه و مدیریت رابط کاربری
   ========================================================= */

(function () {
    "use strict";

    /* ---------------------------------------------------------
       بررسی وجود پایگاه داده
       --------------------------------------------------------- */

    if (!window.StudentYarDB) {
        console.error("StudentYarDB پیدا نشد. ابتدا database.js را بارگذاری کنید.");
        return;
    }

    /* ---------------------------------------------------------
       وضعیت اصلی برنامه
       --------------------------------------------------------- */

    const App = {
        initialized: false,

        currentPage: "home",

        profile: {
            name: "",
            grade: "",
            school: ""
        },

        settings: {
            theme: "system",
            calendar: "both",
            numbers: "persian",
            dailyStudyGoal: 60,
            onboardingCompleted: false,
            sampleDataLoaded: false
        },

        subjectsCache: [],

        mediaQuery: null
    };

    /* ---------------------------------------------------------
       میانبرهای DOM
       --------------------------------------------------------- */

    function $(selector, parent) {
        return (parent || document).querySelector(selector);
    }

    function $$(selector, parent) {
        return Array.from((parent || document).querySelectorAll(selector));
    }

    /* ---------------------------------------------------------
       امنیت - Escape کردن متن
       --------------------------------------------------------- */

    function escapeHTML(value) {
        if (value === null || value === undefined) {
            return "";
        }

        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    /* ---------------------------------------------------------
       نرمال‌سازی متن فارسی
       --------------------------------------------------------- */

    function normalizePersianText(value) {
        return String(value || "")
            .trim()
            .replace(/ي/g, "ی")
            .replace(/ى/g, "ی")
            .replace(/ك/g, "ک")
            .replace(/\u200c/g, " ")
            .replace(/\s+/g, " ")
            .toLowerCase();
    }

    /* ---------------------------------------------------------
       اعداد فارسی / انگلیسی
       --------------------------------------------------------- */

    function toPersianDigits(value) {
        return String(value)
            .replace(/0/g, "۰")
            .replace(/1/g, "۱")
            .replace(/2/g, "۲")
            .replace(/3/g, "۳")
            .replace(/4/g, "۴")
            .replace(/5/g, "۵")
            .replace(/6/g, "۶")
            .replace(/7/g, "۷")
            .replace(/8/g, "۸")
            .replace(/9/g, "۹");
    }

    function toEnglishDigits(value) {
        return String(value)
            .replace(/۰/g, "0")
            .replace(/۱/g, "1")
            .replace(/۲/g, "2")
            .replace(/۳/g, "3")
            .replace(/۴/g, "4")
            .replace(/۵/g, "5")
            .replace(/۶/g, "6")
            .replace(/۷/g, "7")
            .replace(/۸/g, "8")
            .replace(/۹/g, "9");
    }

    function formatNumber(value) {
        const number = Number(value) || 0;

        const formatted = number.toLocaleString("en-US");

        if (App.settings.numbers === "persian") {
            return toPersianDigits(formatted);
        }

        return formatted;
    }

    /* ---------------------------------------------------------
       تاریخ امروز
       --------------------------------------------------------- */

    function getTodayISODate() {
        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    /* ---------------------------------------------------------
       فرمت تاریخ میلادی
       --------------------------------------------------------- */

    function formatGregorianDate(dateValue) {
        if (!dateValue) {
            return "";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        const result = new Intl.DateTimeFormat("fa-IR", {
            year: "numeric",
            month: "long",
            day: "numeric"
        }).format(date);

        return result;
    }

    /* ---------------------------------------------------------
       تاریخ شمسی
       --------------------------------------------------------- */

    function formatPersianDate(dateValue) {
        if (!dateValue) {
            return "";
        }

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return "";
        }

        return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
            year: "numeric",
            month: "long",
            day: "numeric",
            weekday: "long"
        }).format(date);
    }

    /* ---------------------------------------------------------
       نمایش تاریخ بر اساس تنظیمات
       --------------------------------------------------------- */

    function formatCurrentDate() {
        const now = new Date();

        const persian = formatPersianDate(now);
        const gregorian = formatGregorianDate(now);

        if (App.settings.calendar === "persian") {
            return persian;
        }

        if (App.settings.calendar === "gregorian") {
            return gregorian;
        }

        return `${persian} | ${gregorian}`;
    }

    /* ---------------------------------------------------------
       فرمت مدت مطالعه
       --------------------------------------------------------- */

    function formatDuration(minutes) {
        const totalMinutes = Math.max(0, Math.round(Number(minutes) || 0));

        const hours = Math.floor(totalMinutes / 60);
        const remainingMinutes = totalMinutes % 60;

        if (hours > 0 && remainingMinutes > 0) {
            return `${formatNumber(hours)} ساعت و ${formatNumber(remainingMinutes)} دقیقه`;
        }

        if (hours > 0) {
            return `${formatNumber(hours)} ساعت`;
        }

        return `${formatNumber(remainingMinutes)} دقیقه`;
    }

    /* ---------------------------------------------------------
       نام درس
       --------------------------------------------------------- */

    function getSubjectName(subjectId) {
        if (!subjectId) {
            return "بدون درس";
        }

        const subject = App.subjectsCache.find(
            item => item.id === subjectId
        );

        return subject ? subject.name : "بدون درس";
    }

    /* ---------------------------------------------------------
       Toast
       --------------------------------------------------------- */

    function showToast(message, type = "success") {
        const container = $("#toast-container");

        if (!container) {
            return;
        }

        const toast = document.createElement("div");

        toast.className = `toast toast-${type}`;

        toast.setAttribute("role", "status");
        toast.setAttribute("aria-live", "polite");

        toast.textContent = message;

        container.appendChild(toast);

        requestAnimationFrame(() => {
            toast.classList.add("show");
        });

        setTimeout(() => {
            toast.classList.remove("show");

            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, 3000);
    }

    /* ---------------------------------------------------------
       Modal
       --------------------------------------------------------- */

    function openModal(options = {}) {
        const container = $("#modal-container");

        if (!container) {
            return;
        }

        const title = options.title || "";
        const content = options.content || "";
        const modalClass = options.className || "";

        container.innerHTML = `
            <div class="modal-overlay" data-modal-close>
                <div
                    class="modal ${escapeHTML(modalClass)}"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="modal-title"
                >
                    <div class="modal-header">
                        <h2 id="modal-title">
                            ${escapeHTML(title)}
                        </h2>

                        <button
                            type="button"
                            class="modal-close"
                            data-modal-close
                            aria-label="بستن"
                        >
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                            >
                                <path
                                    d="M6 6L18 18M18 6L6 18"
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                />
                            </svg>
                        </button>
                    </div>

                    <div class="modal-body">
                        ${content}
                    </div>
                </div>
            </div>
        `;

        const overlay = $(".modal-overlay", container);

        if (overlay) {
            overlay.addEventListener("click", function (event) {
                if (
                    event.target === overlay ||
                    event.target.closest("[data-modal-close]")
                ) {
                    closeModal();
                }
            });
        }

        document.body.classList.add("modal-open");

        const firstFocusable = container.querySelector(
            "button, input, select, textarea, [tabindex]:not([tabindex='-1'])"
        );

        if (firstFocusable) {
            setTimeout(() => {
                firstFocusable.focus();
            }, 50);
        }
    }

    function closeModal() {
        const container = $("#modal-container");

        if (!container) {
            return;
        }

        container.innerHTML = "";

        document.body.classList.remove("modal-open");
    }

    /* ---------------------------------------------------------
       مدیریت Theme
       --------------------------------------------------------- */

    function applyTheme() {
        let theme = App.settings.theme;

        if (theme === "system") {
            const prefersDark =
                App.mediaQuery &&
                App.mediaQuery.matches;

            document.documentElement.dataset.theme =
                prefersDark ? "dark" : "light";

            return;
        }

        document.documentElement.dataset.theme = theme;
    }

    function setTheme(theme) {
        const validThemes = ["system", "light", "dark"];

        if (!validThemes.includes(theme)) {
            return;
        }

        App.settings.theme = theme;

        applyTheme();

        StudentYarDB.saveSettings(App.settings)
            .then(() => {
                updateThemeButtons();

                showToast("پوسته برنامه ذخیره شد.", "success");
            })
            .catch(error => {
                console.error(error);
                showToast("ذخیره پوسته انجام نشد.", "error");
            });
    }

    function updateThemeButtons() {
        $$("[data-theme]").forEach(button => {
            const isActive =
                button.dataset.theme === App.settings.theme;

            button.classList.toggle("active", isActive);

            button.setAttribute(
                "aria-pressed",
                isActive ? "true" : "false"
            );
        });
    }

    /* ---------------------------------------------------------
       Header
       --------------------------------------------------------- */

    function renderHeader() {
        const nameElement = $("#user-name");
        const dateElement = $("#current-date");

        if (nameElement) {
            const name = App.profile.name.trim();

            nameElement.textContent =
                name ? name : "دانش‌آموز";
        }

        if (dateElement) {
            dateElement.textContent = formatCurrentDate();
        }
    }

    /* ---------------------------------------------------------
       صفحه خانه
       --------------------------------------------------------- */

    async function renderHome() {
        try {
            const [
                tasks,
                sessions,
                classes,
                exams,
                subjects
            ] = await Promise.all([
                StudentYarDB.tasks.getAll(),
                StudentYarDB.studySessions.getAll(),
                StudentYarDB.classes.getAll(),
                StudentYarDB.exams.getAll(),
                StudentYarDB.subjects.getAll()
            ]);

            App.subjectsCache = subjects;

            /* تعداد کارهای در انتظار */

            const pendingTasks =
                tasks.filter(task => task.status !== "completed");

            const pendingElement =
                $("#home-pending-tasks");

            if (pendingElement) {
                pendingElement.textContent =
                    formatNumber(pendingTasks.length);
            }

            /* زمان مطالعه */

            const totalStudyMinutes =
                sessions.reduce((total, session) => {
                    const duration =
                        Number(session.durationMinutes);

                    if (!Number.isFinite(duration) || duration < 0) {
                        return total;
                    }

                    return total + duration;
                }, 0);

            const studyTimeElement =
                $("#home-study-time");

            if (studyTimeElement) {
                studyTimeElement.textContent =
                    formatDuration(totalStudyMinutes);
            }

            /* کلاس بعدی */

            renderNextClass(classes);

            /* امتحان بعدی */

            renderNextExam(exams);

            /* پیشرفت مطالعه روزانه */

            renderStudyProgress(sessions);

        } catch (error) {
            console.error("خطا در نمایش خانه:", error);

            showToast(
                "نمایش اطلاعات خانه با مشکل مواجه شد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       کلاس بعدی
       --------------------------------------------------------- */

    function renderNextClass(classes) {
        const container = $("#next-class-card");

        if (!container) {
            return;
        }

        const now = new Date();

        const todayDay =
            now.getDay();

        /*
         * JavaScript:
         * Sunday = 0
         * Monday = 1
         * ...
         * Saturday = 6
         */

        const currentMinutes =
            now.getHours() * 60 +
            now.getMinutes();

        const todayClasses = classes
            .filter(item => {
                return Number(item.dayOfWeek) === todayDay;
            })
            .sort((a, b) => {
                return String(a.startTime || "")
                    .localeCompare(
                        String(b.startTime || "")
                    );
            });

        let nextClass =
            todayClasses.find(item => {
                const time = parseTimeToMinutes(
                    item.startTime
                );

                return time >= currentMinutes;
            });

        if (!nextClass) {
            container.innerHTML = `
                <div class="empty-card">
                    <h3>کلاس بعدی</h3>
                    <p>امروز کلاس دیگری باقی نمانده است.</p>
                </div>
            `;

            return;
        }

        const subjectName =
            nextClass.subjectName ||
            getSubjectName(nextClass.subjectId);

        container.innerHTML = `
            <div class="next-item">
                <div class="next-item-main">
                    <span class="section-label">
                        کلاس بعدی
                    </span>

                    <h3>
                        ${escapeHTML(
                            nextClass.title ||
                            subjectName ||
                            "کلاس"
                        )}
                    </h3>

                    <p>
                        ${escapeHTML(subjectName)}
                    </p>
                </div>

                <div class="next-item-time">
                    ${escapeHTML(
                        nextClass.startTime || "--:--"
                    )}
                </div>
            </div>
        `;
    }

    /* ---------------------------------------------------------
       امتحان بعدی
       --------------------------------------------------------- */

    function renderNextExam(exams) {
        const container = $("#next-exam-card");

        if (!container) {
            return;
        }

        const today =
            getTodayISODate();

        const upcoming =
            exams
                .filter(exam => {
                    return (
                        exam.date &&
                        exam.date >= today
                    );
                })
                .sort((a, b) => {
                    return String(a.date)
                        .localeCompare(
                            String(b.date)
                        );
                });

        const nextExam = upcoming[0];

        if (!nextExam) {
            container.innerHTML = `
                <div class="empty-card">
                    <h3>امتحان بعدی</h3>
                    <p>امتحان آینده‌ای ثبت نشده است.</p>
                </div>
            `;

            return;
        }

        const subjectName =
            nextExam.subjectName ||
            getSubjectName(nextExam.subjectId);

        container.innerHTML = `
            <div class="next-item">
                <div class="next-item-main">
                    <span class="section-label">
                        امتحان بعدی
                    </span>

                    <h3>
                        ${escapeHTML(
                            nextExam.title ||
                            subjectName ||
                            "امتحان"
                        )}
                    </h3>

                    <p>
                        ${escapeHTML(subjectName)}
                    </p>
                </div>

                <div class="next-item-date">
                    ${escapeHTML(
                        formatStoredDate(nextExam.date)
                    )}
                </div>
            </div>
        `;
    }

    /* ---------------------------------------------------------
       پیشرفت مطالعه امروز
       --------------------------------------------------------- */

    function renderStudyProgress(sessions) {
        const percentElement =
            $("#study-progress-percent");

        const barElement =
            $("#study-progress-bar");

        const fillElement =
            $("#study-progress-fill");

        const textElement =
            $("#study-progress-text");

        const today =
            getTodayISODate();

        const todayMinutes =
            sessions
                .filter(session => {
                    return (
                        session.date === today ||
                        String(session.startedAt || "")
                            .startsWith(today)
                    );
                })
                .reduce((total, session) => {
                    const duration =
                        Number(session.durationMinutes);

                    if (!Number.isFinite(duration) || duration < 0) {
                        return total;
                    }

                    return total + duration;
                }, 0);

        const goal =
            Math.max(
                1,
                Number(App.settings.dailyStudyGoal) || 60
            );

        const actualPercent =
            (todayMinutes / goal) * 100;

        const displayPercent =
            Math.min(
                100,
                Math.max(0, actualPercent)
            );

        if (percentElement) {
            percentElement.textContent =
                `${formatNumber(Math.round(displayPercent))}%`;
        }

        if (barElement) {
            barElement.setAttribute(
                "aria-valuenow",
                String(Math.round(displayPercent))
            );
        }

        if (fillElement) {
            fillElement.style.width =
                `${displayPercent}%`;
        }

        if (textElement) {
            textElement.textContent =
                `${formatDuration(todayMinutes)} از ${formatDuration(goal)}`;
        }
    }

    /* ---------------------------------------------------------
       صفحه پروفایل
       --------------------------------------------------------- */

    function renderProfile() {
        const nameInput =
            $("#profile-name");

        const gradeInput =
            $("#profile-grade");

        const schoolInput =
            $("#profile-school");

        const studyGoalInput =
            $("#daily-study-goal");

        if (nameInput) {
            nameInput.value =
                App.profile.name || "";
        }

        if (gradeInput) {
            gradeInput.value =
                App.profile.grade || "";
        }

        if (schoolInput) {
            schoolInput.value =
                App.profile.school || "";
        }

        if (studyGoalInput) {
            studyGoalInput.value =
                App.settings.dailyStudyGoal || 60;
        }

        updateThemeButtons();
    }

    /* ---------------------------------------------------------
       ذخیره پروفایل
       --------------------------------------------------------- */

    async function saveProfileFromForm() {
        const nameInput =
            $("#profile-name");

        const gradeInput =
            $("#profile-grade");

        const schoolInput =
            $("#profile-school");

        const studyGoalInput =
            $("#daily-study-goal");

        const profile = {
            name:
                nameInput ?
                nameInput.value.trim() :
                "",

            grade:
                gradeInput ?
                gradeInput.value.trim() :
                "",

            school:
                schoolInput ?
                schoolInput.value.trim() :
                ""
        };

        let studyGoal =
            studyGoalInput ?
            Number(
                toEnglishDigits(
                    studyGoalInput.value
                )
            ) :
            60;

        if (!Number.isFinite(studyGoal) || studyGoal <= 0) {
            studyGoal = 60;
        }

        studyGoal =
            Math.min(
                Math.round(studyGoal),
                1440
            );

        try {
            await StudentYarDB.saveProfile(profile);

            App.profile = {
                ...App.profile,
                ...profile
            };

            App.settings.dailyStudyGoal =
                studyGoal;

            await StudentYarDB.saveSettings(
                App.settings
            );

            renderHeader();
            renderProfile();
            await renderHome();

            showToast(
                "اطلاعات پروفایل ذخیره شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "ذخیره اطلاعات انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       صفحه‌ها
       --------------------------------------------------------- */

    function showPage(pageName) {
        const validPages = [
            "home",
            "subjects",
            "tasks",
            "schedule",
            "profile"
        ];

        if (!validPages.includes(pageName)) {
            pageName = "home";
        }

        App.currentPage = pageName;

        $$(".app-page").forEach(page => {
            const isActive =
                page.id === `page-${pageName}`;

            page.classList.toggle(
                "active",
                isActive
            );

            page.hidden = !isActive;
        });

        $$("[data-page]").forEach(button => {
            const isActive =
                button.dataset.page === pageName;

            button.classList.toggle(
                "active",
                isActive
            );

            button.setAttribute(
                "aria-current",
                isActive ? "page" : "false"
            );
        });

        if (pageName === "home") {
            renderHome();
        }

        if (
            pageName === "subjects" &&
            window.StudentYarSubjects &&
            typeof window.StudentYarSubjects.refresh === "function"
        ) {
            window.StudentYarSubjects.refresh();
        }

        if (
            pageName === "tasks" &&
            window.StudentYarTasks &&
            typeof window.StudentYarTasks.refresh === "function"
        ) {
            window.StudentYarTasks.refresh();
        }

        if (
            pageName === "schedule" &&
            window.StudentYarSchedule &&
            typeof window.StudentYarSchedule.refresh === "function"
        ) {
            window.StudentYarSchedule.refresh();
        }

        if (pageName === "profile") {
            renderProfile();
        }

        const mainContent =
            $("#main-content");

        if (mainContent) {
            mainContent.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }
    }

    /* ---------------------------------------------------------
       Refresh صفحه فعلی
       --------------------------------------------------------- */

    async function refreshCurrentPage() {
        if (App.currentPage === "home") {
            await renderHome();
            return;
        }

        if (
            App.currentPage === "subjects" &&
            window.StudentYarSubjects &&
            typeof window.StudentYarSubjects.refresh === "function"
        ) {
            await window.StudentYarSubjects.refresh();
            return;
        }

        if (
            App.currentPage === "tasks" &&
            window.StudentYarTasks &&
            typeof window.StudentYarTasks.refresh === "function"
        ) {
            await window.StudentYarTasks.refresh();
            return;
        }

        if (
            App.currentPage === "schedule" &&
            window.StudentYarSchedule &&
            typeof window.StudentYarSchedule.refresh === "function"
        ) {
            await window.StudentYarSchedule.refresh();
            return;
        }

        if (App.currentPage === "profile") {
            renderProfile();
        }
    }

    /* ---------------------------------------------------------
       Export JSON
       --------------------------------------------------------- */

    async function exportJSON() {
        try {
            const data =
                await StudentYarDB.exportAll();

            const json =
                JSON.stringify(
                    data,
                    null,
                    2
                );

            const blob =
                new Blob(
                    [json],
                    {
                        type: "application/json;charset=utf-8"
                    }
                );

            const url =
                URL.createObjectURL(blob);

            const link =
                document.createElement("a");

            link.href = url;

            link.download =
                `student-yar-backup-${getTodayISODate()}.json`;

            document.body.appendChild(link);

            link.click();

            link.remove();

            URL.revokeObjectURL(url);

            showToast(
                "نسخه پشتیبان آماده شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "تهیه نسخه پشتیبان انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       Import JSON
       --------------------------------------------------------- */

    function openImportFilePicker() {
        const input =
            $("#import-json-file");

        if (!input) {
            showToast(
                "بخش وارد کردن فایل پیدا نشد.",
                "error"
            );

            return;
        }

        input.value = "";
        input.click();
    }

    async function handleImportFile(event) {
        const file =
            event.target.files &&
            event.target.files[0];

        if (!file) {
            return;
        }

        try {
            const text =
                await file.text();

            const data =
                JSON.parse(text);

            const validation =
                StudentYarDB.validateImportData(
                    data
                );

            if (!validation.valid) {
                throw new Error(
                    validation.message ||
                    "فایل پشتیبان معتبر نیست."
                );
            }

            const confirmed =
                window.confirm(
                    "با وارد کردن این نسخه پشتیبان، اطلاعات فعلی برنامه جایگزین می‌شود. ادامه می‌دهید؟"
                );

            if (!confirmed) {
                return;
            }

            await StudentYarDB.importAll(data);

            await loadApplicationData();

            renderHeader();
            renderProfile();
            await renderHome();

            showToast(
                "اطلاعات با موفقیت بازیابی شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "فایل پشتیبان معتبر نیست یا بازیابی آن انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       پاک کردن تمام اطلاعات
       --------------------------------------------------------- */

    async function resetAllData() {
        const firstConfirm =
            window.confirm(
                "آیا مطمئن هستید که می‌خواهید تمام اطلاعات برنامه حذف شود؟"
            );

        if (!firstConfirm) {
            return;
        }

        const secondConfirm =
            window.confirm(
                "این عملیات قابل بازگشت نیست. واقعاً می‌خواهید همه اطلاعات حذف شوند؟"
            );

        if (!secondConfirm) {
            return;
        }

        try {
            await StudentYarDB.clearAll();

            App.profile = {
                name: "",
                grade: "",
                school: ""
            };

            App.settings = {
                theme: "system",
                calendar: "both",
                numbers: "persian",
                dailyStudyGoal: 60,
                onboardingCompleted: false,
                sampleDataLoaded: false
            };

            await StudentYarDB.saveProfile(
                App.profile
            );

            await StudentYarDB.saveSettings(
                App.settings
            );

            App.subjectsCache = [];

            applyTheme();
            renderHeader();
            renderProfile();
            await renderHome();

            showToast(
                "تمام اطلاعات برنامه حذف شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "حذف اطلاعات انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       Quick Add Task
       --------------------------------------------------------- */

    function handleQuickAddTask() {
        if (
            window.StudentYarTasks &&
            typeof window.StudentYarTasks.openAddModal === "function"
        ) {
            window.StudentYarTasks.openAddModal();
            return;
        }

        showPage("tasks");

        showToast(
            "بخش کارها آماده نشده است.",
            "warning"
        );
    }

    /* ---------------------------------------------------------
       Quick Start Study
       --------------------------------------------------------- */

    function handleQuickStartStudy() {
        if (
            window.StudentYarStudy &&
            typeof window.StudentYarStudy.openStudyModal === "function"
        ) {
            window.StudentYarStudy.openStudyModal();
            return;
        }

        showToast(
            "بخش مطالعه هنوز آماده نشده است.",
            "warning"
        );
    }

    /* ---------------------------------------------------------
       رویدادهای عمومی
       --------------------------------------------------------- */

    function setupNavigation() {
        $$("[data-page]").forEach(button => {
            button.addEventListener(
                "click",
                function () {
                    showPage(
                        this.dataset.page
                    );
                }
            );
        });
    }

    function setupProfileEvents() {
        const saveButton =
            $("#save-profile-button");

        if (saveButton) {
            saveButton.addEventListener(
                "click",
                saveProfileFromForm
            );
        }

        $$("[data-theme]").forEach(button => {
            button.addEventListener(
                "click",
                function () {
                    setTheme(
                        this.dataset.theme
                    );
                }
            );
        });
    }

    function setupDataEvents() {
        const exportButton =
            $("#export-json-button");

        if (exportButton) {
            exportButton.addEventListener(
                "click",
                exportJSON
            );
        }

        const importButton =
            $("#import-json-button");

        if (importButton) {
            importButton.addEventListener(
                "click",
                openImportFilePicker
            );
        }

        const fileInput =
            $("#import-json-file");

        if (fileInput) {
            fileInput.addEventListener(
                "change",
                handleImportFile
            );
        }

        const resetButton =
            $("#reset-all-button");

        if (resetButton) {
            resetButton.addEventListener(
                "click",
                resetAllData
            );
        }
    }

    function setupQuickActions() {
        const addTaskButton =
            $("#quick-add-task");

        if (addTaskButton) {
            addTaskButton.addEventListener(
                "click",
                handleQuickAddTask
            );
        }

        const startStudyButton =
            $("#quick-start-study");

        if (startStudyButton) {
            startStudyButton.addEventListener(
                "click",
                handleQuickStartStudy
            );
        }
    }

    function setupModalKeyboard() {
        document.addEventListener(
            "keydown",
            function (event) {
                if (event.key === "Escape") {
                    closeModal();
                }
            }
        );
    }

    /* ---------------------------------------------------------
       واکنش به تغییر اندازه / Theme سیستم
       --------------------------------------------------------- */

    function setupSystemTheme() {
        App.mediaQuery =
            window.matchMedia(
                "(prefers-color-scheme: dark)"
            );

        const handler = () => {
            if (App.settings.theme === "system") {
                applyTheme();
            }
        };

        if (
            typeof App.mediaQuery.addEventListener ===
            "function"
        ) {
            App.mediaQuery.addEventListener(
                "change",
                handler
            );
        } else if (
            typeof App.mediaQuery.addListener ===
            "function"
        ) {
            App.mediaQuery.addListener(handler);
        }
    }

    /* ---------------------------------------------------------
       بارگذاری اطلاعات برنامه
       --------------------------------------------------------- */

    async function loadApplicationData() {
        const [
            profile,
            settings
        ] = await Promise.all([
            StudentYarDB.getProfile(),
            StudentYarDB.getSettings()
        ]);

        App.profile = {
            ...App.profile,
            ...(profile || {})
        };

        App.settings = {
            ...App.settings,
            ...(settings || {})
        };

        App.settings.dailyStudyGoal =
            Number(App.settings.dailyStudyGoal) || 60;

        App.subjectsCache =
            await StudentYarDB.subjects.getAll();
    }

    /* ---------------------------------------------------------
       مقداردهی اولیه
       --------------------------------------------------------- */

    async function init() {
        if (App.initialized) {
            return;
        }

        try {
            await StudentYarDB.init();

            await loadApplicationData();

            setupSystemTheme();
            applyTheme();

            setupNavigation();
            setupProfileEvents();
            setupDataEvents();
            setupQuickActions();
            setupModalKeyboard();

            renderHeader();
            renderProfile();

            await renderHome();

            App.initialized = true;

            /*
             * اگر ماژول‌های بعدی در هنگام بارگذاری وجود داشته باشند،
             * مقداردهی اولیه می‌شوند.
             */

            if (
                window.StudentYarTasks &&
                typeof window.StudentYarTasks.init === "function"
            ) {
                await window.StudentYarTasks.init();
            }

            if (
                window.StudentYarSubjects &&
                typeof window.StudentYarSubjects.init === "function"
            ) {
                await window.StudentYarSubjects.init();
            }

            if (
                window.StudentYarSchedule &&
                typeof window.StudentYarSchedule.init === "function"
            ) {
                await window.StudentYarSchedule.init();
            }

            if (
                window.StudentYarStudy &&
                typeof window.StudentYarStudy.init === "function"
            ) {
                await window.StudentYarStudy.init();
            }

            if (
                window.StudentYarReports &&
                typeof window.StudentYarReports.init === "function"
            ) {
                await window.StudentYarReports.init();
            }

        } catch (error) {
            console.error(
                "خطا در راه‌اندازی برنامه:",
                error
            );

            showToast(
                "راه‌اندازی برنامه با مشکل مواجه شد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       تبدیل ساعت HH:MM به دقیقه
       --------------------------------------------------------- */

    function parseTimeToMinutes(value) {
        if (!value) {
            return Infinity;
        }

        const parts =
            String(value).split(":");

        if (parts.length !== 2) {
            return Infinity;
        }

        const hours =
            Number(parts[0]);

        const minutes =
            Number(parts[1]);

        if (
            !Number.isFinite(hours) ||
            !Number.isFinite(minutes)
        ) {
            return Infinity;
        }

        return (
            hours * 60 +
            minutes
        );
    }

    /* ---------------------------------------------------------
       فرمت تاریخ ذخیره‌شده
       --------------------------------------------------------- */

    function formatStoredDate(value) {
        if (!value) {
            return "";
        }

        const parts =
            String(value).split("-");

        if (parts.length !== 3) {
            return String(value);
        }

        const year =
            Number(parts[0]);

        const month =
            Number(parts[1]);

        const day =
            Number(parts[2]);

        if (
            !Number.isFinite(year) ||
            !Number.isFinite(month) ||
            !Number.isFinite(day)
        ) {
            return String(value);
        }

        /*
         * برای تاریخ‌های ذخیره‌شده از تقویم میلادی استفاده می‌کنیم
         * و آن را با Intl به فارسی نمایش می‌دهیم.
         */

        const date =
            new Date(
                year,
                month - 1,
                day
            );

        return new Intl.DateTimeFormat(
            "fa-IR-u-ca-persian",
            {
                year: "numeric",
                month: "long",
                day: "numeric"
            }
        ).format(date);
    }

    /* ---------------------------------------------------------
       API عمومی برنامه
       --------------------------------------------------------- */

    window.StudentYarApp = {
        App,

        init,

        showPage,

        refreshCurrentPage,

        showToast,

        openModal,

        closeModal,

        renderHome,

        renderProfile,

        renderHeader,

        formatNumber,

        formatDuration,

        formatPersianDate,

        formatGregorianDate,

        formatCurrentDate,

        formatStoredDate,

        getTodayISODate,

        getSubjectName,

        normalizePersianText,

        escapeHTML,

        toPersianDigits,

        toEnglishDigits,

        setTheme,

        saveProfileFromForm,

        exportJSON,

        openImportFilePicker,

        loadApplicationData
    };

    /* ---------------------------------------------------------
       شروع برنامه
       --------------------------------------------------------- */

    if (
        document.readyState === "loading"
    ) {
        document.addEventListener(
            "DOMContentLoaded",
            init,
            {
                once: true
            }
        );
    } else {
        init();
    }

})();
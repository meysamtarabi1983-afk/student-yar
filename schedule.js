/* =========================================================
   یار دانش‌آموز
   js/schedule.js
   مدیریت برنامه هفتگی و امتحان‌ها
   ========================================================= */

(function () {
    "use strict";

    if (!window.StudentYarDB) {
        console.error("StudentYarDB پیدا نشد.");
        return;
    }

    const Schedule = {
        classes: [],
        exams: [],
        currentView: "week",
        selectedDay: new Date().getDay()
    };

    const $ = (selector, parent) => {
        return (parent || document).querySelector(selector);
    };

    const $$ = (selector, parent) => {
        return Array.from(
            (parent || document).querySelectorAll(selector)
        );
    };

    const App =
        window.StudentYarApp || {};

    /* ---------------------------------------------------------
       Escape
       --------------------------------------------------------- */

    function escapeHTML(value) {
        if (App.escapeHTML) {
            return App.escapeHTML(value);
        }

        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    /* ---------------------------------------------------------
       نرمال‌سازی فارسی
       --------------------------------------------------------- */

    function normalize(value) {
        if (App.normalizePersianText) {
            return App.normalizePersianText(value);
        }

        return String(value || "")
            .trim()
            .replace(/ي/g, "ی")
            .replace(/ى/g, "ی")
            .replace(/ك/g, "ک")
            .replace(/\s+/g, " ")
            .toLowerCase();
    }

    /* ---------------------------------------------------------
       ساخت ID
       --------------------------------------------------------- */

    function createId(prefix) {
        if (
            window.StudentYarDB &&
            typeof window.StudentYarDB.createId === "function"
        ) {
            return window.StudentYarDB.createId();
        }

        if (
            typeof crypto !== "undefined" &&
            crypto.randomUUID
        ) {
            return crypto.randomUUID();
        }

        return (
            prefix +
            "-" +
            Date.now() +
            "-" +
            Math.random()
                .toString(36)
                .slice(2)
        );
    }

    /* ---------------------------------------------------------
       روزهای هفته
       --------------------------------------------------------- */

    const DAYS = [
        "یکشنبه",
        "دوشنبه",
        "سه‌شنبه",
        "چهارشنبه",
        "پنجشنبه",
        "جمعه",
        "شنبه"
    ];

    /* ---------------------------------------------------------
       بارگذاری
       --------------------------------------------------------- */

    async function load() {
        try {
            const [
                classes,
                exams
            ] = await Promise.all([
                StudentYarDB.classes.getAll(),
                StudentYarDB.exams.getAll()
            ]);

            Schedule.classes = classes || [];
            Schedule.exams = exams || [];

            sortClasses();
            sortExams();

            render();

            return {
                classes: Schedule.classes,
                exams: Schedule.exams
            };

        } catch (error) {
            console.error(
                "خطا در بارگذاری برنامه:",
                error
            );

            showToast(
                "بارگذاری برنامه انجام نشد.",
                "error"
            );

            return {
                classes: [],
                exams: []
            };
        }
    }

    /* ---------------------------------------------------------
       مرتب‌سازی کلاس‌ها
       --------------------------------------------------------- */

    function sortClasses() {
        Schedule.classes.sort((a, b) => {
            const dayA =
                Number(a.dayOfWeek);

            const dayB =
                Number(b.dayOfWeek);

            if (dayA !== dayB) {
                return dayA - dayB;
            }

            return String(a.startTime || "")
                .localeCompare(
                    String(b.startTime || "")
                );
        });
    }

    /* ---------------------------------------------------------
       مرتب‌سازی امتحان‌ها
       --------------------------------------------------------- */

    function sortExams() {
        Schedule.exams.sort((a, b) => {
            return String(a.date || "")
                .localeCompare(
                    String(b.date || "")
                );
        });
    }

    /* ---------------------------------------------------------
       Render اصلی
       --------------------------------------------------------- */

    function render() {
        const container =
            $("#schedule-content");

        if (!container) {
            return;
        }

        updateTabs();

        if (Schedule.currentView === "week") {
            renderWeek(container);
        } else {
            renderExams(container);
        }
    }

    /* ---------------------------------------------------------
       تب‌ها
       --------------------------------------------------------- */

    function updateTabs() {
        $$("[data-schedule-view]")
            .forEach(button => {
                const active =
                    button.dataset.scheduleView ===
                    Schedule.currentView;

                button.classList.toggle(
                    "active",
                    active
                );

                button.setAttribute(
                    "aria-selected",
                    active ? "true" : "false"
                );
            });
    }

    /* ---------------------------------------------------------
       برنامه هفتگی
       --------------------------------------------------------- */

    function renderWeek(container) {
        if (Schedule.classes.length === 0) {
            container.innerHTML = `
                <div class="empty-state">

                    <div class="empty-state-icon">
                        <svg
                            width="42"
                            height="42"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <rect
                                x="3"
                                y="4"
                                width="18"
                                height="17"
                                rx="2"
                                stroke="currentColor"
                                stroke-width="1.8"
                            />

                            <path
                                d="M7 2V6M17 2V6M3 9H21"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />
                        </svg>
                    </div>

                    <h3>برنامه‌ای ثبت نشده است</h3>

                    <p>
                        اولین کلاس خود را به برنامه هفتگی اضافه کنید.
                    </p>

                    <button
                        type="button"
                        class="primary-button"
                        id="empty-add-class-button"
                    >
                        افزودن کلاس
                    </button>

                </div>
            `;

            const button =
                $("#empty-add-class-button");

            if (button) {
                button.addEventListener(
                    "click",
                    openAddClassModal
                );
            }

            return;
        }

        const daysHTML =
            DAYS.map((day, index) => {
                const classes =
                    Schedule.classes.filter(
                        item =>
                            Number(item.dayOfWeek) === index
                    );

                return createDaySection(
                    day,
                    index,
                    classes
                );
            }).join("");

        container.innerHTML = `
            <div class="weekly-schedule">

                <div class="schedule-day-list">
                    ${daysHTML}
                </div>

                <div class="schedule-actions">
                    <button
                        type="button"
                        class="primary-button"
                        id="schedule-add-class"
                    >
                        افزودن کلاس
                    </button>
                </div>

            </div>
        `;

        setupScheduleEvents();
    }

    /* ---------------------------------------------------------
       بخش هر روز
       --------------------------------------------------------- */

    function createDaySection(
        dayName,
        dayIndex,
        classes
    ) {
        const isToday =
            new Date().getDay() === dayIndex;

        const classItems =
            classes.length
                ? classes
                    .map(createClassCard)
                    .join("")
                : `
                    <div class="day-empty">
                        کلاسی ثبت نشده است.
                    </div>
                `;

        return `
            <section
                class="schedule-day ${
                    isToday
                        ? "today"
                        : ""
                }"
                data-day="${dayIndex}"
            >

                <div class="schedule-day-header">

                    <div>
                        <span class="schedule-day-number">
                            ${dayIndex + 1}
                        </span>

                        <h3>
                            ${dayName}
                        </h3>
                    </div>

                    ${
                        isToday
                            ? `
                                <span class="today-badge">
                                    امروز
                                </span>
                            `
                            : ""
                    }

                </div>

                <div class="schedule-day-items">
                    ${classItems}
                </div>

            </section>
        `;
    }

    /* ---------------------------------------------------------
       کارت کلاس
       --------------------------------------------------------- */

    function createClassCard(item) {
        const subjectName =
            item.subjectName ||
            getSubjectName(item.subjectId);

        const title =
            item.title ||
            subjectName ||
            "کلاس";

        return `
            <article
                class="class-card"
                data-class-id="${escapeHTML(item.id)}"
            >

                <div class="class-time">

                    <strong>
                        ${escapeHTML(
                            item.startTime || "--:--"
                        )}
                    </strong>

                    ${
                        item.endTime
                            ? `
                                <span>
                                    تا
                                    ${escapeHTML(
                                        item.endTime
                                    )}
                                </span>
                            `
                            : ""
                    }

                </div>

                <div class="class-info">

                    <h4>
                        ${escapeHTML(title)}
                    </h4>

                    <p>
                        ${escapeHTML(subjectName)}
                    </p>

                    ${
                        item.teacher
                            ? `
                                <span class="class-teacher">
                                    دبیر:
                                    ${escapeHTML(
                                        item.teacher
                                    )}
                                </span>
                            `
                            : ""
                    }

                    ${
                        item.room
                            ? `
                                <span class="class-room">
                                    کلاس:
                                    ${escapeHTML(
                                        item.room
                                    )}
                                </span>
                            `
                            : ""
                    }

                </div>

                <div class="class-actions">

                    <button
                        type="button"
                        class="text-button"
                        data-edit-class="${escapeHTML(item.id)}"
                    >
                        ویرایش
                    </button>

                    <button
                        type="button"
                        class="text-button danger-text"
                        data-delete-class="${escapeHTML(item.id)}"
                    >
                        حذف
                    </button>

                </div>

            </article>
        `;
    }

    /* ---------------------------------------------------------
       نمایش امتحان‌ها
       --------------------------------------------------------- */

    function renderExams(container) {
        const today =
            getTodayISODate();

        const upcoming =
            Schedule.exams.filter(
                exam =>
                    exam.date &&
                    exam.date >= today
            );

        const past =
            Schedule.exams.filter(
                exam =>
                    !exam.date ||
                    exam.date < today
            );

        let html = "";

        if (upcoming.length === 0) {
            html += `
                <div class="empty-state">

                    <div class="empty-state-icon">
                        <svg
                            width="42"
                            height="42"
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                        >
                            <path
                                d="M5 4H19V20H5C4.45 20 4 19.55 4 19V5C4 4.45 4.45 4 5 4Z"
                                stroke="currentColor"
                                stroke-width="1.8"
                            />

                            <path
                                d="M8 8H16M8 12H16M8 16H13"
                                stroke="currentColor"
                                stroke-width="1.8"
                                stroke-linecap="round"
                            />
                        </svg>
                    </div>

                    <h3>امتحانی ثبت نشده است</h3>

                    <p>
                        امتحان‌های آینده خود را ثبت کنید.
                    </p>

                    <button
                        type="button"
                        class="primary-button"
                        id="empty-add-exam-button"
                    >
                        افزودن امتحان
                    </button>

                </div>
            `;
        } else {
            html += `
                <div class="exam-list">
                    ${upcoming
                        .map(createExamCard)
                        .join("")}
                </div>
            `;
        }

        if (past.length > 0) {
            html += `
                <details class="past-exams">

                    <summary>
                        امتحان‌های گذشته
                    </summary>

                    <div class="exam-list">
                        ${past
                            .map(createExamCard)
                            .join("")}
                    </div>

                </details>
            `;
        }

        html += `
            <div class="schedule-actions">

                <button
                    type="button"
                    class="primary-button"
                    id="schedule-add-exam"
                >
                    افزودن امتحان
                </button>

            </div>
        `;

        container.innerHTML = html;

        setupExamEvents();
    }

    /* ---------------------------------------------------------
       کارت امتحان
       --------------------------------------------------------- */

    function createExamCard(exam) {
        const subjectName =
            exam.subjectName ||
            getSubjectName(exam.subjectId);

        const isPast =
            exam.date &&
            exam.date < getTodayISODate();

        return `
            <article
                class="exam-card ${
                    isPast
                        ? "past"
                        : ""
                }"
                data-exam-id="${escapeHTML(exam.id)}"
            >

                <div class="exam-date">

                    <strong>
                        ${escapeHTML(
                            formatStoredDate(
                                exam.date
                            )
                        )}
                    </strong>

                </div>

                <div class="exam-info">

                    <h4>
                        ${escapeHTML(
                            exam.title ||
                            "امتحان"
                        )}
                    </h4>

                    <p>
                        ${escapeHTML(subjectName)}
                    </p>

                    ${
                        exam.description
                            ? `
                                <span>
                                    ${escapeHTML(
                                        exam.description
                                    )}
                                </span>
                            `
                            : ""
                    }

                </div>

                <div class="exam-actions">

                    <button
                        type="button"
                        class="text-button"
                        data-edit-exam="${escapeHTML(exam.id)}"
                    >
                        ویرایش
                    </button>

                    <button
                        type="button"
                        class="text-button danger-text"
                        data-delete-exam="${escapeHTML(exam.id)}"
                    >
                        حذف
                    </button>

                </div>

            </article>
        `;
    }

    /* ---------------------------------------------------------
       رویدادهای برنامه هفتگی
       --------------------------------------------------------- */

    function setupScheduleEvents() {
        const addButton =
            $("#schedule-add-class");

        if (addButton) {
            addButton.addEventListener(
                "click",
                openAddClassModal
            );
        }

        $$("[data-edit-class]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        openEditClassModal(
                            button.dataset.editClass
                        );
                    }
                );
            });

        $$("[data-delete-class]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        deleteClass(
                            button.dataset.deleteClass
                        );
                    }
                );
            });
    }

    /* ---------------------------------------------------------
       رویدادهای امتحان
       --------------------------------------------------------- */

    function setupExamEvents() {
        const addButton =
            $("#schedule-add-exam");

        if (addButton) {
            addButton.addEventListener(
                "click",
                openAddExamModal
            );
        }

        const emptyButton =
            $("#empty-add-exam-button");

        if (emptyButton) {
            emptyButton.addEventListener(
                "click",
                openAddExamModal
            );
        }

        $$("[data-edit-exam]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        openEditExamModal(
                            button.dataset.editExam
                        );
                    }
                );
            });

        $$("[data-delete-exam]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        deleteExam(
                            button.dataset.deleteExam
                        );
                    }
                );
            });
    }

    /* ---------------------------------------------------------
       تب‌های برنامه
       --------------------------------------------------------- */

    function setupTabs() {
        $$("[data-schedule-view]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        Schedule.currentView =
                            button.dataset.scheduleView;

                        render();
                    }
                );
            });
    }

    /* ---------------------------------------------------------
       فرم کلاس
       --------------------------------------------------------- */

    function createClassForm(item = null) {
        const subjects =
            getSubjects();

        const subjectOptions =
            subjects
                .map(subject => {
                    const selected =
                        item?.subjectId === subject.id
                            ? "selected"
                            : "";

                    return `
                        <option
                            value="${escapeHTML(subject.id)}"
                            ${selected}
                        >
                            ${escapeHTML(subject.name)}
                        </option>
                    `;
                })
                .join("");

        return `
            <form
                id="class-form"
                class="app-form"
                novalidate
            >

                <input
                    type="hidden"
                    id="class-id"
                    value="${escapeHTML(
                        item?.id || ""
                    )}"
                />

                <div class="form-group">

                    <label for="class-title">
                        عنوان کلاس
                    </label>

                    <input
                        type="text"
                        id="class-title"
                        maxlength="100"
                        value="${escapeHTML(
                            item?.title || ""
                        )}"
                        placeholder="مثلاً کلاس ریاضی"
                    />

                </div>

                <div class="form-group">

                    <label for="class-subject">
                        درس
                    </label>

                    <select id="class-subject">

                        <option value="">
                            بدون درس
                        </option>

                        ${subjectOptions}

                    </select>

                </div>

                <div class="form-group">

                    <label for="class-day">
                        روز هفته
                    </label>

                    <select id="class-day">

                        ${DAYS.map(
                            (day, index) => `
                                <option
                                    value="${index}"
                                    ${
                                        Number(
                                            item?.dayOfWeek
                                        ) === index
                                            ? "selected"
                                            : ""
                                    }
                                >
                                    ${day}
                                </option>
                            `
                        ).join("")}

                    </select>

                </div>

                <div class="form-row">

                    <div class="form-group">

                        <label for="class-start">
                            شروع
                        </label>

                        <input
                            type="time"
                            id="class-start"
                            required
                            value="${escapeHTML(
                                item?.startTime || ""
                            )}"
                        />

                    </div>

                    <div class="form-group">

                        <label for="class-end">
                            پایان
                        </label>

                        <input
                            type="time"
                            id="class-end"
                            value="${escapeHTML(
                                item?.endTime || ""
                            )}"
                        />

                    </div>

                </div>

                <div class="form-group">

                    <label for="class-teacher">
                        دبیر
                    </label>

                    <input
                        type="text"
                        id="class-teacher"
                        maxlength="100"
                        value="${escapeHTML(
                            item?.teacher || ""
                        )}"
                        placeholder="اختیاری"
                    />

                </div>

                <div class="form-group">

                    <label for="class-room">
                        کلاس / اتاق
                    </label>

                    <input
                        type="text"
                        id="class-room"
                        maxlength="50"
                        value="${escapeHTML(
                            item?.room || ""
                        )}"
                        placeholder="اختیاری"
                    />

                </div>

                <div class="form-actions">

                    <button
                        type="button"
                        class="secondary-button"
                        data-modal-close
                    >
                        انصراف
                    </button>

                    <button
                        type="submit"
                        class="primary-button"
                    >
                        ${
                            item
                                ? "ذخیره تغییرات"
                                : "افزودن کلاس"
                        }
                    </button>

                </div>

            </form>
        `;
    }

    /* ---------------------------------------------------------
       افزودن کلاس
       --------------------------------------------------------- */

    function openAddClassModal() {
        const content =
            createClassForm();

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "افزودن کلاس",
                content
            });

            setupClassForm();
        }
    }

    /* ---------------------------------------------------------
       ویرایش کلاس
       --------------------------------------------------------- */

    function openEditClassModal(classId) {
        const item =
            Schedule.classes.find(
                entry => entry.id === classId
            );

        if (!item) {
            showToast(
                "کلاس موردنظر پیدا نشد.",
                "error"
            );

            return;
        }

        const content =
            createClassForm(item);

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "ویرایش کلاس",
                content
            });

            setupClassForm(item);
        }
    }

    /* ---------------------------------------------------------
       تنظیم فرم کلاس
       --------------------------------------------------------- */

    function setupClassForm(existing = null) {
        const form =
            $("#class-form");

        if (!form) {
            return;
        }

        form.addEventListener(
            "submit",
            async event => {
                event.preventDefault();

                await saveClass(existing);
            }
        );

        const startInput =
            $("#class-start");

        if (startInput) {
            setTimeout(() => {
                startInput.focus();
            }, 50);
        }
    }

    /* ---------------------------------------------------------
       ذخیره کلاس
       --------------------------------------------------------- */

    async function saveClass(existing = null) {
        const title =
            $("#class-title")?.value.trim() || "";

        const subjectId =
            $("#class-subject")?.value || "";

        const dayOfWeek =
            Number(
                $("#class-day")?.value
            );

        const startTime =
            $("#class-start")?.value || "";

        const endTime =
            $("#class-end")?.value || "";

        const teacher =
            $("#class-teacher")?.value.trim() || "";

        const room =
            $("#class-room")?.value.trim() || "";

        if (!startTime) {
            showToast(
                "زمان شروع کلاس را وارد کنید.",
                "warning"
            );

            return;
        }

        if (
            endTime &&
            endTime <= startTime
        ) {
            showToast(
                "زمان پایان باید بعد از زمان شروع باشد.",
                "warning"
            );

            return;
        }

        const subject =
            getSubjects().find(
                item => item.id === subjectId
            );

        const item = {
            id:
                existing?.id ||
                createId("class"),

            title:
                title ||
                subject?.name ||
                "کلاس",

            subjectId,

            subjectName:
                subject?.name || "",

            dayOfWeek,

            startTime,

            endTime,

            teacher,

            room,

            isSample:
                existing?.isSample ||
                false,

            createdAt:
                existing?.createdAt ||
                new Date().toISOString(),

            updatedAt:
                new Date().toISOString()
        };

        try {
            await StudentYarDB.classes.put(
                item
            );

            closeModal();

            await load();

            refreshHome();

            showToast(
                existing
                    ? "کلاس ویرایش شد."
                    : "کلاس اضافه شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "ذخیره کلاس انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       حذف کلاس
       --------------------------------------------------------- */

    async function deleteClass(classId) {
        const item =
            Schedule.classes.find(
                entry => entry.id === classId
            );

        if (!item) {
            return;
        }

        const confirmed =
            window.confirm(
                `آیا می‌خواهید کلاس «${item.title}» حذف شود؟`
            );

        if (!confirmed) {
            return;
        }

        try {
            await StudentYarDB.classes.remove(
                classId
            );

            await load();

            refreshHome();

            showToast(
                "کلاس حذف شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "حذف کلاس انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       فرم امتحان
       --------------------------------------------------------- */

    function createExamForm(exam = null) {
        const subjects =
            getSubjects();

        const subjectOptions =
            subjects
                .map(subject => {
                    const selected =
                        exam?.subjectId === subject.id
                            ? "selected"
                            : "";

                    return `
                        <option
                            value="${escapeHTML(subject.id)}"
                            ${selected}
                        >
                            ${escapeHTML(subject.name)}
                        </option>
                    `;
                })
                .join("");

        return `
            <form
                id="exam-form"
                class="app-form"
                novalidate
            >

                <input
                    type="hidden"
                    id="exam-id"
                    value="${escapeHTML(
                        exam?.id || ""
                    )}"
                />

                <div class="form-group">

                    <label for="exam-title">
                        عنوان امتحان
                    </label>

                    <input
                        type="text"
                        id="exam-title"
                        maxlength="100"
                        required
                        value="${escapeHTML(
                            exam?.title || ""
                        )}"
                        placeholder="مثلاً امتحان ریاضی"
                    />

                </div>

                <div class="form-group">

                    <label for="exam-subject">
                        درس
                    </label>

                    <select id="exam-subject">

                        <option value="">
                            بدون درس
                        </option>

                        ${subjectOptions}

                    </select>

                </div>

                <div class="form-group">

                    <label for="exam-date">
                        تاریخ امتحان
                    </label>

                    <input
                        type="date"
                        id="exam-date"
                        required
                        value="${escapeHTML(
                            exam?.date || ""
                        )}"
                    />

                </div>

                <div class="form-group">

                    <label for="exam-description">
                        توضیحات
                    </label>

                    <textarea
                        id="exam-description"
                        rows="4"
                        maxlength="1000"
                        placeholder="اختیاری"
                    >${escapeHTML(
                        exam?.description || ""
                    )}</textarea>

                </div>

                <div class="form-actions">

                    <button
                        type="button"
                        class="secondary-button"
                        data-modal-close
                    >
                        انصراف
                    </button>

                    <button
                        type="submit"
                        class="primary-button"
                    >
                        ${
                            exam
                                ? "ذخیره تغییرات"
                                : "افزودن امتحان"
                        }
                    </button>

                </div>

            </form>
        `;
    }

    /* ---------------------------------------------------------
       افزودن امتحان
       --------------------------------------------------------- */

    function openAddExamModal() {
        const content =
            createExamForm();

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "افزودن امتحان",
                content
            });

            setupExamForm();
        }
    }

    /* ---------------------------------------------------------
       ویرایش امتحان
       --------------------------------------------------------- */

    function openEditExamModal(examId) {
        const exam =
            Schedule.exams.find(
                item => item.id === examId
            );

        if (!exam) {
            showToast(
                "امتحان موردنظر پیدا نشد.",
                "error"
            );

            return;
        }

        const content =
            createExamForm(exam);

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "ویرایش امتحان",
                content
            });

            setupExamForm(exam);
        }
    }

    /* ---------------------------------------------------------
       تنظیم فرم امتحان
       --------------------------------------------------------- */

    function setupExamForm(existing = null) {
        const form =
            $("#exam-form");

        if (!form) {
            return;
        }

        form.addEventListener(
            "submit",
            async event => {
                event.preventDefault();

                await saveExam(existing);
            }
        );

        const titleInput =
            $("#exam-title");

        if (titleInput) {
            setTimeout(() => {
                titleInput.focus();
            }, 50);
        }
    }

    /* ---------------------------------------------------------
       ذخیره امتحان
       --------------------------------------------------------- */

    async function saveExam(existing = null) {
        const title =
            $("#exam-title")?.value.trim() || "";

        const subjectId =
            $("#exam-subject")?.value || "";

        const date =
            $("#exam-date")?.value || "";

        const description =
            $("#exam-description")?.value.trim() || "";

        if (!title) {
            showToast(
                "عنوان امتحان را وارد کنید.",
                "warning"
            );

            return;
        }

        if (!date) {
            showToast(
                "تاریخ امتحان را انتخاب کنید.",
                "warning"
            );

            return;
        }

        const subject =
            getSubjects().find(
                item => item.id === subjectId
            );

        const exam = {
            id:
                existing?.id ||
                createId("exam"),

            title,

            subjectId,

            subjectName:
                subject?.name || "",

            date,

            description,

            isSample:
                existing?.isSample ||
                false,

            createdAt:
                existing?.createdAt ||
                new Date().toISOString(),

            updatedAt:
                new Date().toISOString()
        };

        try {
            await StudentYarDB.exams.put(
                exam
            );

            closeModal();

            await load();

            refreshHome();

            showToast(
                existing
                    ? "امتحان ویرایش شد."
                    : "امتحان اضافه شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "ذخیره امتحان انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       حذف امتحان
       --------------------------------------------------------- */

    async function deleteExam(examId) {
        const exam =
            Schedule.exams.find(
                item => item.id === examId
            );

        if (!exam) {
            return;
        }

        const confirmed =
            window.confirm(
                `آیا می‌خواهید امتحان «${exam.title}» حذف شود؟`
            );

        if (!confirmed) {
            return;
        }

        try {
            await StudentYarDB.exams.remove(
                examId
            );

            await load();

            refreshHome();

            showToast(
                "امتحان حذف شد.",
                "success"
            );

        } catch (error) {
            console.error(error);

            showToast(
                "حذف امتحان انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       دریافت درس‌ها
       --------------------------------------------------------- */

    function getSubjects() {
        if (
            window.StudentYarApp &&
            window.StudentYarApp.App &&
            Array.isArray(
                window.StudentYarApp.App.subjectsCache
            )
        ) {
            return window.StudentYarApp.App.subjectsCache;
        }

        return [];
    }

    /* ---------------------------------------------------------
       نام درس
       --------------------------------------------------------- */

    function getSubjectName(subjectId) {
        if (!subjectId) {
            return "بدون درس";
        }

        const subject =
            getSubjects().find(
                item => item.id === subjectId
            );

        return subject
            ? subject.name
            : "بدون درس";
    }

    /* ---------------------------------------------------------
       تاریخ امروز
       --------------------------------------------------------- */

    function getTodayISODate() {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.getTodayISODate ===
                "function"
        ) {
            return window.StudentYarApp.getTodayISODate();
        }

        const now =
            new Date();

        return [
            now.getFullYear(),
            String(
                now.getMonth() + 1
            ).padStart(2, "0"),
            String(
                now.getDate()
            ).padStart(2, "0")
        ].join("-");
    }

    /* ---------------------------------------------------------
       فرمت تاریخ
       --------------------------------------------------------- */

    function formatStoredDate(value) {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.formatStoredDate ===
                "function"
        ) {
            return window.StudentYarApp.formatStoredDate(
                value
            );
        }

        if (!value) {
            return "";
        }

        const parts =
            String(value).split("-");

        if (parts.length !== 3) {
            return value;
        }

        const date =
            new Date(
                Number(parts[0]),
                Number(parts[1]) - 1,
                Number(parts[2])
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
       Toast
       --------------------------------------------------------- */

    function showToast(
        message,
        type = "success"
    ) {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.showToast ===
                "function"
        ) {
            window.StudentYarApp.showToast(
                message,
                type
            );
        } else {
            console.log(message);
        }
    }

    /* ---------------------------------------------------------
       بستن Modal
       --------------------------------------------------------- */

    function closeModal() {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.closeModal ===
                "function"
        ) {
            window.StudentYarApp.closeModal();
        }
    }

    /* ---------------------------------------------------------
       Refresh خانه
       --------------------------------------------------------- */

    function refreshHome() {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.renderHome ===
                "function"
        ) {
            window.StudentYarApp.renderHome();
        }
    }

    /* ---------------------------------------------------------
       Refresh
       --------------------------------------------------------- */

    async function refresh() {
        await load();
    }

    /* ---------------------------------------------------------
       Init
       --------------------------------------------------------- */

    async function init() {
        setupTabs();

        await load();
    }

    /* ---------------------------------------------------------
       API عمومی
       --------------------------------------------------------- */

    window.StudentYarSchedule = {
        Schedule,

        init,

        refresh,

        load,

        render,

        openAddClassModal,

        openEditClassModal,

        deleteClass,

        openAddExamModal,

        openEditExamModal,

        deleteExam
    };

})();
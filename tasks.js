/* =========================================================
   یار دانش‌آموز
   tasks.js
   مدیریت کامل کارها
   ========================================================= */

(function () {
    "use strict";

    const Tasks = {
        all: [],
        filtered: [],
        currentFilter: "all",
        searchText: ""
    };

    /* =====================================================
       ابزارهای عمومی
       ===================================================== */

    function $(selector, parent = document) {
        return parent.querySelector(selector);
    }

    function $$(selector, parent = document) {
        return Array.from(
            parent.querySelectorAll(selector)
        );
    }

    function escapeHTML(value) {
        const div = document.createElement("div");
        div.textContent =
            value == null ? "" : String(value);
        return div.innerHTML;
    }

    function normalizeText(value) {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp
                .normalizePersianText === "function"
        ) {
            return window.StudentYarApp
                .normalizePersianText(value);
        }

        return String(value || "")
            .replace(/ي/g, "ی")
            .replace(/ى/g, "ی")
            .replace(/ك/g, "ک")
            .replace(/\s+/g, " ")
            .trim()
            .toLowerCase();
    }

    function todayISO() {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp
                .getTodayISODate === "function"
        ) {
            return window.StudentYarApp
                .getTodayISODate();
        }

        const date = new Date();

        return [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, "0"),
            String(date.getDate()).padStart(2, "0")
        ].join("-");
    }

    function formatDate(dateString) {
        if (!dateString) {
            return "بدون تاریخ";
        }

        const date = new Date(
            `${dateString}T00:00:00`
        );

        if (Number.isNaN(date.getTime())) {
            return "تاریخ نامعتبر";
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

    function formatNumber(value) {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp
                .formatNumber === "function"
        ) {
            return window.StudentYarApp
                .formatNumber(value);
        }

        return String(value);
    }

    function showToast(
        message,
        type = "success"
    ) {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp
                .showToast === "function"
        ) {
            window.StudentYarApp
                .showToast(message, type);
        }
    }

    /* =====================================================
       اطلاعات درس‌ها
       ===================================================== */

    async function getSubjects() {
        return StudentYarDB.subjects.getAll();
    }

    function getSubjectName(
        subjectId,
        subjects
    ) {
        const subject =
            subjects.find(
                (item) =>
                    item.id === subjectId
            );

        return subject
            ? subject.name
            : "بدون درس";
    }

    /* =====================================================
       بارگذاری کارها
       ===================================================== */

    async function load() {
        try {
            Tasks.all =
                await StudentYarDB.tasks.getAll();

            await applyFilters();

            return Tasks.all;
        } catch (error) {
            console.error(
                "خطا در دریافت کارها:",
                error
            );

            showToast(
                "دریافت کارها ناموفق بود.",
                "error"
            );

            Tasks.all = [];
            Tasks.filtered = [];

            render();

            return [];
        }
    }

    /* =====================================================
       فیلتر
       ===================================================== */

    async function applyFilters() {
        let result = [
            ...Tasks.all
        ];

        const search =
            normalizeText(
                Tasks.searchText
            );

        if (search) {
            result =
                result.filter(
                    (task) => {
                        const text = normalizeText(
                            [
                                task.title,
                                task.description,
                                task.priority,
                                task.status
                            ]
                                .filter(Boolean)
                                .join(" ")
                        );

                        return text.includes(
                            search
                        );
                    }
                );
        }

        if (
            Tasks.currentFilter ===
            "today"
        ) {
            const today =
                todayISO();

            result =
                result.filter(
                    (task) =>
                        task.dueDate ===
                        today &&
                        task.status !==
                            "completed"
                );
        }

        if (
            Tasks.currentFilter ===
            "pending"
        ) {
            result =
                result.filter(
                    (task) =>
                        task.status !==
                        "completed"
                );
        }

        if (
            Tasks.currentFilter ===
            "completed"
        ) {
            result =
                result.filter(
                    (task) =>
                        task.status ===
                        "completed"
                );
        }

        if (
            Tasks.currentFilter ===
            "high"
        ) {
            result =
                result.filter(
                    (task) =>
                        task.priority ===
                            "important" ||
                        task.priority ===
                            "very-important"
                );
        }

        /*
         * کارهای تکمیل‌نشده ابتدا،
         * سپس بر اساس تاریخ.
         */

        result.sort(
            (a, b) => {
                if (
                    a.status !==
                        "completed" &&
                    b.status ===
                        "completed"
                ) {
                    return -1;
                }

                if (
                    a.status ===
                        "completed" &&
                    b.status !==
                        "completed"
                ) {
                    return 1;
                }

                const dateA =
                    a.dueDate || "9999-12-31";

                const dateB =
                    b.dueDate || "9999-12-31";

                if (dateA !== dateB) {
                    return dateA.localeCompare(
                        dateB
                    );
                }

                const priorityOrder = {
                    "very-important": 0,
                    important: 1,
                    normal: 2
                };

                return (
                    (priorityOrder[
                        a.priority
                    ] ?? 2) -
                    (priorityOrder[
                        b.priority
                    ] ?? 2)
                );
            }
        );

        Tasks.filtered = result;

        render();
    }

    /* =====================================================
       نمایش کارها
       ===================================================== */

    async function render() {
        const container =
            $("#tasks-list");

        if (!container) {
            return;
        }

        const subjects =
            await getSubjects();

        /*
         * اگر هیچ کاری وجود ندارد.
         */

        if (Tasks.all.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="42" height="42">
                            <path
                                d="M5 4h14v16H5zM8 8h8M8 12h5M8 16h6"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.7"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                            />
                        </svg>
                    </div>

                    <h3>هنوز کاری ثبت نشده است</h3>

                    <p>
                        اولین کار خود را اضافه کنید تا برنامه‌ریزی‌تان را شروع کنید.
                    </p>

                    <button
                        type="button"
                        class="button button-primary"
                        id="empty-add-task"
                    >
                        افزودن کار
                    </button>
                </div>
            `;

            const button =
                $("#empty-add-task");

            if (button) {
                button.addEventListener(
                    "click",
                    openCreateModal
                );
            }

            return;
        }

        /*
         * اگر نتیجه فیلتر خالی باشد.
         */

        if (Tasks.filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="42" height="42">
                            <path
                                d="m8 8 8 8M16 8l-8 8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.7"
                                stroke-linecap="round"
                            />
                        </svg>
                    </div>

                    <h3>نتیجه‌ای پیدا نشد</h3>

                    <p>
                        با فیلتر یا عبارت جست‌وجوی فعلی کاری وجود ندارد.
                    </p>
                </div>
            `;

            return;
        }

        container.innerHTML =
            Tasks.filtered
                .map(
                    (task) =>
                        createTaskHTML(
                            task,
                            subjects
                        )
                )
                .join("");

        bindTaskEvents();
    }

    function createTaskHTML(
        task,
        subjects
    ) {
        const completed =
            task.status ===
            "completed";

        const priority =
            task.priority ||
            "normal";

        const priorityLabel =
            getPriorityLabel(
                priority
            );

        const priorityClass =
            getPriorityClass(
                priority
            );

        const subjectName =
            getSubjectName(
                task.subjectId,
                subjects
            );

        const overdue =
            isOverdue(task);

        return `
            <article
                class="task-card ${
                    completed
                        ? "is-completed"
                        : ""
                } ${
                    overdue
                        ? "is-overdue"
                        : ""
                }"
                data-task-id="${escapeHTML(
                    task.id
                )}"
            >
                <div class="task-card-main">

                    <button
                        type="button"
                        class="task-check ${
                            completed
                                ? "is-checked"
                                : ""
                        }"
                        data-action="toggle"
                        data-id="${escapeHTML(
                            task.id
                        )}"
                        aria-label="${
                            completed
                                ? "علامت‌گذاری به عنوان انجام‌نشده"
                                : "علامت‌گذاری به عنوان انجام‌شده"
                        }"
                        aria-pressed="${String(
                            completed
                        )}"
                    >
                        ${
                            completed
                                ? `
                                    <svg viewBox="0 0 24 24"
                                         width="20"
                                         height="20"
                                         aria-hidden="true">
                                        <path
                                            d="m5 12 4 4L19 6"
                                            fill="none"
                                            stroke="currentColor"
                                            stroke-width="2.2"
                                            stroke-linecap="round"
                                            stroke-linejoin="round"
                                        />
                                    </svg>
                                `
                                : ""
                        }
                    </button>

                    <div class="task-content">

                        <div class="task-title-row">
                            <h3 class="task-title">
                                ${escapeHTML(
                                    task.title ||
                                        "بدون عنوان"
                                )}
                            </h3>

                            <span class="priority-badge ${priorityClass}">
                                ${escapeHTML(
                                    priorityLabel
                                )}
                            </span>
                        </div>

                        ${
                            task.description
                                ? `
                                    <p class="task-description">
                                        ${escapeHTML(
                                            task.description
                                        )}
                                    </p>
                                `
                                : ""
                        }

                        <div class="task-meta">

                            ${
                                subjectName &&
                                subjectName !==
                                    "بدون درس"
                                    ? `
                                        <span class="task-meta-item">
                                            <svg viewBox="0 0 24 24"
                                                 width="16"
                                                 height="16"
                                                 aria-hidden="true">
                                                <path
                                                    d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    stroke-width="1.7"
                                                />
                                                <path
                                                    d="M4 5.5v16M7 7h9M7 11h9"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    stroke-width="1.7"
                                                    stroke-linecap="round"
                                                />
                                            </svg>

                                            ${escapeHTML(
                                                subjectName
                                            )}
                                        </span>
                                    `
                                    : ""
                            }

                            ${
                                task.dueDate
                                    ? `
                                        <span class="task-meta-item ${
                                            overdue
                                                ? "text-danger"
                                                : ""
                                        }">
                                            <svg viewBox="0 0 24 24"
                                                 width="16"
                                                 height="16"
                                                 aria-hidden="true">
                                                <rect
                                                    x="4"
                                                    y="5"
                                                    width="16"
                                                    height="15"
                                                    rx="2"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    stroke-width="1.7"
                                                />
                                                <path
                                                    d="M8 3v4M16 3v4M4 10h16"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    stroke-width="1.7"
                                                    stroke-linecap="round"
                                                />
                                            </svg>

                                            ${
                                                overdue
                                                    ? "گذشته: "
                                                    : ""
                                            }${escapeHTML(
                                                formatDate(
                                                    task.dueDate
                                                )
                                            )}
                                        </span>
                                    `
                                    : ""
                            }

                        </div>
                    </div>

                    <div class="task-actions">

                        <button
                            type="button"
                            class="icon-button"
                            data-action="edit"
                            data-id="${escapeHTML(
                                task.id
                            )}"
                            aria-label="ویرایش کار"
                            title="ویرایش"
                        >
                            <svg viewBox="0 0 24 24"
                                 width="19"
                                 height="19"
                                 aria-hidden="true">
                                <path
                                    d="m4 16.5-.8 4.3 4.3-.8L18.8 8.7a2.1 2.1 0 0 0 0-3l-.5-.5a2.1 2.1 0 0 0-3 0z"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.7"
                                    stroke-linejoin="round"
                                />
                                <path
                                    d="m14 6 4 4"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.7"
                                />
                            </svg>
                        </button>

                        <button
                            type="button"
                            class="icon-button icon-button-danger"
                            data-action="delete"
                            data-id="${escapeHTML(
                                task.id
                            )}"
                            aria-label="حذف کار"
                            title="حذف"
                        >
                            <svg viewBox="0 0 24 24"
                                 width="19"
                                 height="19"
                                 aria-hidden="true">
                                <path
                                    d="M5 7h14M9 7V4h6v3M8 10v7M12 10v7M16 10v7M6 7l1 14h10l1-14"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.7"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                />
                            </svg>
                        </button>

                    </div>
                </div>
            </article>
        `;
    }

    /* =====================================================
       وضعیت کار
       ===================================================== */

    function isOverdue(task) {
        if (
            !task.dueDate ||
            task.status ===
                "completed"
        ) {
            return false;
        }

        return (
            task.dueDate <
            todayISO()
        );
    }

    function getPriorityLabel(
        priority
    ) {
        const labels = {
            normal: "عادی",
            important: "مهم",
            "very-important":
                "خیلی مهم"
        };

        return (
            labels[priority] ||
            labels.normal
        );
    }

    function getPriorityClass(
        priority
    ) {
        const classes = {
            normal:
                "priority-normal",
            important:
                "priority-important",
            "very-important":
                "priority-very-important"
        };

        return (
            classes[priority] ||
            classes.normal
        );
    }

    /* =====================================================
       رویدادهای کارت‌ها
       ===================================================== */

    function bindTaskEvents() {
        $$("[data-action]").forEach(
            (button) => {
                button.addEventListener(
                    "click",
                    async (event) => {
                        event.preventDefault();

                        const action =
                            button.dataset
                                .action;

                        const id =
                            button.dataset
                                .id;

                        if (
                            action ===
                            "toggle"
                        ) {
                            await toggleTask(
                                id
                            );
                        }

                        if (
                            action ===
                            "edit"
                        ) {
                            openEditModal(
                                id
                            );
                        }

                        if (
                            action ===
                            "delete"
                        ) {
                            await deleteTask(
                                id
                            );
                        }
                    }
                );
            }
        );
    }

    async function toggleTask(
        id
    ) {
        const task =
            await StudentYarDB.tasks.get(
                id
            );

        if (!task) {
            return;
        }

        const wasCompleted =
            task.status ===
            "completed";

        task.status =
            wasCompleted
                ? "pending"
                : "completed";

        if (
            task.status ===
            "completed"
        ) {
            task.completedAt =
                new Date().toISOString();

            /*
             * امتیاز پایه برای تکمیل کار
             */
            task.pointsAwarded = 10;
        } else {
            task.completedAt = null;
            task.pointsAwarded = 0;
        }

        await StudentYarDB.tasks.update(
            task
        );

        await load();

        /*
         * اگر برنامه گزارش‌ها یا امتیازها
         * وجود داشته باشند، اطلاع می‌دهیم.
         */

        if (
            window.StudentYarReports &&
            typeof window.StudentYarReports
                .refresh === "function"
        ) {
            window.StudentYarReports
                .refresh();
        }

        showToast(
            task.status === "completed"
                ? "کار انجام شد. آفرین! 🎉"
                : "کار دوباره به فهرست کارها برگشت.",
            "success"
        );
    }

    async function deleteTask(
        id
    ) {
        const task =
            await StudentYarDB.tasks.get(
                id
            );

        if (!task) {
            return;
        }

        const confirmed =
            window.confirm(
                `آیا از حذف «${
                    task.title ||
                    "این کار"
                }» مطمئن هستید؟`
            );

        if (!confirmed) {
            return;
        }

        try {
            await StudentYarDB.tasks.remove(
                id
            );

            await load();

            showToast(
                "کار حذف شد.",
                "success"
            );
        } catch (error) {
            console.error(
                error
            );

            showToast(
                "حذف کار ناموفق بود.",
                "error"
            );
        }
    }

    /* =====================================================
       فرم افزودن / ویرایش
       ===================================================== */

    async function openCreateModal() {
        await openTaskModal(null);
    }

    async function openEditModal(
        id
    ) {
        const task =
            await StudentYarDB.tasks.get(
                id
            );

        if (!task) {
            showToast(
                "کار پیدا نشد.",
                "error"
            );

            return;
        }

        await openTaskModal(task);
    }

    async function openTaskModal(
        task
    ) {
        const subjects =
            await getSubjects();

        const isEdit =
            Boolean(task);

        const title =
            isEdit
                ? "ویرایش کار"
                : "افزودن کار جدید";

        const modalHTML = `
            <form
                class="modal-form"
                id="task-form"
                novalidate
            >

                <div class="modal-header">
                    <div>
                        <span class="card-label">
                            ${isEdit ? "ویرایش" : "کار جدید"}
                        </span>

                        <h2>${title}</h2>
                    </div>

                    <button
                        type="button"
                        class="icon-button"
                        data-modal-close
                        aria-label="بستن"
                        title="بستن"
                    >
                        <svg viewBox="0 0 24 24"
                             width="21"
                             height="21"
                             aria-hidden="true">
                            <path
                                d="m6 6 12 12M18 6 6 18"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="1.9"
                                stroke-linecap="round"
                            />
                        </svg>
                    </button>
                </div>

                <div class="form-group">
                    <label for="task-title">
                        عنوان کار
                    </label>

                    <input
                        id="task-title"
                        name="title"
                        type="text"
                        maxlength="120"
                        required
                        autocomplete="off"
                        placeholder="مثلاً حل تمرین ریاضی"
                        value="${escapeHTML(
                            task?.title || ""
                        )}"
                    />

                    <small
                        class="form-error"
                        data-error-for="title"
                    ></small>
                </div>

                <div class="form-group">
                    <label for="task-description">
                        توضیحات
                    </label>

                    <textarea
                        id="task-description"
                        name="description"
                        rows="4"
                        maxlength="1000"
                        placeholder="توضیحات کار را بنویسید..."
                    >${escapeHTML(
                        task?.description || ""
                    )}</textarea>
                </div>

                <div class="form-grid">

                    <div class="form-group">
                        <label for="task-subject">
                            درس
                        </label>

                        <select
                            id="task-subject"
                            name="subjectId"
                        >
                            <option value="">
                                بدون درس
                            </option>

                            ${subjects
                                .map(
                                    (
                                        subject
                                    ) => `
                                        <option
                                            value="${escapeHTML(
                                                subject.id
                                            )}"
                                            ${
                                                task?.subjectId ===
                                                subject.id
                                                    ? "selected"
                                                    : ""
                                            }
                                        >
                                            ${escapeHTML(
                                                subject.name
                                            )}
                                        </option>
                                    `
                                )
                                .join("")}
                        </select>
                    </div>

                    <div class="form-group">
                        <label for="task-due-date">
                            تاریخ انجام
                        </label>

                        <input
                            id="task-due-date"
                            name="dueDate"
                            type="date"
                            value="${escapeHTML(
                                task?.dueDate || ""
                            )}"
                        />
                    </div>

                </div>

                <div class="form-group">
                    <label>
                        اولویت
                    </label>

                    <div class="choice-group">

                        <label class="choice-option">
                            <input
                                type="radio"
                                name="priority"
                                value="normal"
                                ${
                                    !task ||
                                    task.priority ===
                                        "normal"
                                        ? "checked"
                                        : ""
                                }
                            />
                            <span>عادی</span>
                        </label>

                        <label class="choice-option">
                            <input
                                type="radio"
                                name="priority"
                                value="important"
                                ${
                                    task?.priority ===
                                    "important"
                                        ? "checked"
                                        : ""
                                }
                            />
                            <span>مهم</span>
                        </label>

                        <label class="choice-option">
                            <input
                                type="radio"
                                name="priority"
                                value="very-important"
                                ${
                                    task?.priority ===
                                    "very-important"
                                        ? "checked"
                                        : ""
                                }
                            />
                            <span>خیلی مهم</span>
                        </label>

                    </div>
                </div>

                ${
                    isEdit
                        ? `
                            <div class="form-group">
                                <label for="task-status">
                                    وضعیت
                                </label>

                                <select
                                    id="task-status"
                                    name="status"
                                >
                                    <option
                                        value="pending"
                                        ${
                                            task.status !==
                                            "completed"
                                                ? "selected"
                                                : ""
                                        }
                                    >
                                        در انتظار انجام
                                    </option>

                                    <option
                                        value="completed"
                                        ${
                                            task.status ===
                                            "completed"
                                                ? "selected"
                                                : ""
                                        }
                                    >
                                        تکمیل شده
                                    </option>
                                </select>
                            </div>
                        `
                        : ""
                }

                <div class="modal-actions">

                    <button
                        type="button"
                        class="button button-secondary"
                        data-modal-close
                    >
                        انصراف
                    </button>

                    <button
                        type="submit"
                        class="button button-primary"
                    >
                        ${
                            isEdit
                                ? "ذخیره تغییرات"
                                : "افزودن کار"
                        }
                    </button>

                </div>

            </form>
        `;

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp
                .openModal === "function"
        ) {
            window.StudentYarApp
                .openModal(modalHTML);
        } else {
            return;
        }

        const form =
            $("#task-form");

        if (!form) {
            return;
        }

        $$(
            "[data-modal-close]",
            form
        ).forEach((button) => {
            button.addEventListener(
                "click",
                () => {
                    if (
                        window.StudentYarApp
                    ) {
                        window.StudentYarApp
                            .closeModal();
                    }
                }
            );
        });

        form.addEventListener(
            "submit",
            async (event) => {
                event.preventDefault();

                await saveTaskFromForm(
                    form,
                    task
                );
            }
        );

        setTimeout(() => {
            const titleInput =
                $("#task-title");

            if (titleInput) {
                titleInput.focus();
            }
        }, 50);
    }

    /* =====================================================
       ذخیره فرم
       ===================================================== */

    async function saveTaskFromForm(
        form,
        existingTask
    ) {
        const formData =
            new FormData(form);

        const title =
            String(
                formData.get("title") ||
                    ""
            ).trim();

        if (!title) {
            const error =
                $(
                    '[data-error-for="title"]',
                    form
                );

            if (error) {
                error.textContent =
                    "عنوان کار الزامی است.";
            }

            const input =
                $("#task-title", form);

            if (input) {
                input.focus();
            }

            return;
        }

        const description =
            String(
                formData.get(
                    "description"
                ) || ""
            ).trim();

        const subjectId =
            String(
                formData.get(
                    "subjectId"
                ) || ""
            );

        const dueDate =
            String(
                formData.get(
                    "dueDate"
                ) || ""
            );

        const priority =
            String(
                formData.get(
                    "priority"
                ) || "normal"
            );

        const status =
            existingTask
                ? String(
                      formData.get(
                          "status"
                      ) ||
                          existingTask.status ||
                          "pending"
                  )
                : "pending";

        const task = existingTask
            ? {
                  ...existingTask,
                  title,
                  description,
                  subjectId,
                  dueDate,
                  priority,
                  status
              }
            : {
                  title,
                  description,
                  subjectId,
                  dueDate,
                  priority,
                  status,
                  completedAt: null,
                  pointsAwarded: 0,
                  isSample: false
              };

        if (
            status ===
            "completed"
        ) {
            if (!task.completedAt) {
                task.completedAt =
                    new Date().toISOString();
            }

            task.pointsAwarded = 10;
        } else {
            task.completedAt = null;
            task.pointsAwarded = 0;
        }

        try {
            if (existingTask) {
                await StudentYarDB.tasks.update(
                    task
                );
            } else {
                await StudentYarDB.tasks.add(
                    task
                );
            }

            if (
                window.StudentYarApp &&
                typeof window.StudentYarApp
                    .closeModal ===
                    "function"
            ) {
                window.StudentYarApp
                    .closeModal();
            }

            await load();

            showToast(
                existingTask
                    ? "کار با موفقیت ویرایش شد."
                    : "کار جدید اضافه شد.",
                "success"
            );

            /*
             * داشبورد نیز بروزرسانی شود.
             */

            if (
                window.StudentYarApp &&
                typeof window.StudentYarApp
                    .renderHome ===
                    "function"
            ) {
                await window.StudentYarApp
                    .renderHome();
            }
        } catch (error) {
            console.error(
                "خطا در ذخیره کار:",
                error
            );

            showToast(
                "ذخیره کار ناموفق بود.",
                "error"
            );
        }
    }

    /* =====================================================
       جست‌وجو
       ===================================================== */

    function setupSearch() {
        const input =
            $("#task-search");

        if (!input) {
            return;
        }

        input.addEventListener(
            "input",
            async () => {
                Tasks.searchText =
                    input.value;

                await applyFilters();
            }
        );
    }

    /* =====================================================
       فیلترها
       ===================================================== */

    function setupFilters() {
        $$(
            "[data-task-filter]"
        ).forEach((button) => {
            button.addEventListener(
                "click",
                async () => {
                    Tasks.currentFilter =
                        button.dataset
                            .taskFilter ||
                        "all";

                    $$(
                        "[data-task-filter]"
                    ).forEach(
                        (item) => {
                            const active =
                                item.dataset
                                    .taskFilter ===
                                Tasks.currentFilter;

                            item.classList.toggle(
                                "is-active",
                                active
                            );

                            item.setAttribute(
                                "aria-pressed",
                                String(
                                    active
                                )
                            );
                        }
                    );

                    await applyFilters();
                }
            );
        });
    }

    /* =====================================================
       افزودن دکمه
       ===================================================== */

    function setupAddButton() {
        const button =
            $("#add-task-button");

        if (!button) {
            return;
        }

        button.addEventListener(
            "click",
            openCreateModal
        );
    }

    /* =====================================================
       بروزرسانی
       ===================================================== */

    async function refresh() {
        await load();
    }

    /* =====================================================
       شروع
       ===================================================== */

    async function init() {
        try {
            setupSearch();
            setupFilters();
            setupAddButton();

            await load();

            console.info(
                "tasks.js آماده شد."
            );
        } catch (error) {
            console.error(
                "خطا در راه‌اندازی tasks.js:",
                error
            );
        }
    }

    /* =====================================================
       API عمومی
       ===================================================== */

    window.StudentYarTasks = {
        Tasks,

        init,
        refresh,

        load,
        render,

        openCreateModal,
        openEditModal,

        toggleTask,
        deleteTask,

        applyFilters
    };

    /*
     * app.js بعد از آماده شدن پایگاه داده،
     * این ماژول را نیز initialize می‌کند.
     */

})();
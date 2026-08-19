/* =========================================================
   یار دانش‌آموز
   js/subjects.js
   مدیریت درس‌ها
   ========================================================= */

(function () {
    "use strict";

    if (!window.StudentYarDB) {
        console.error("StudentYarDB پیدا نشد.");
        return;
    }

    const Subjects = {
        all: [],
        filtered: [],
        searchText: ""
    };

    /* ---------------------------------------------------------
       میانبرها
       --------------------------------------------------------- */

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

    function createId() {
        if (window.StudentYarDB.createId) {
            return window.StudentYarDB.createId();
        }

        if (crypto && crypto.randomUUID) {
            return crypto.randomUUID();
        }

        return (
            "subject-" +
            Date.now() +
            "-" +
            Math.random()
                .toString(36)
                .slice(2)
        );
    }

    /* ---------------------------------------------------------
       بارگذاری درس‌ها
       --------------------------------------------------------- */

    async function load() {
        try {
            Subjects.all =
                await StudentYarDB.subjects.getAll();

            Subjects.all.sort((a, b) => {
                return String(a.name || "")
                    .localeCompare(
                        String(b.name || ""),
                        "fa"
                    );
            });

            filter();

            /*
             * برای اینکه app.js نام درس‌ها را
             * در داشبورد درست نمایش دهد.
             */
            if (
                window.StudentYarApp &&
                window.StudentYarApp.App
            ) {
                window.StudentYarApp.App.subjectsCache =
                    [...Subjects.all];
            }

            return Subjects.all;

        } catch (error) {
            console.error(
                "خطا در بارگذاری درس‌ها:",
                error
            );

            showToast(
                "بارگذاری درس‌ها انجام نشد.",
                "error"
            );

            return [];
        }
    }

    /* ---------------------------------------------------------
       جستجو و فیلتر
       --------------------------------------------------------- */

    function filter() {
        const query =
            normalize(Subjects.searchText);

        if (!query) {
            Subjects.filtered =
                [...Subjects.all];

            render();

            return;
        }

        Subjects.filtered =
            Subjects.all.filter(subject => {
                const text = normalize(
                    [
                        subject.name,
                        subject.teacher,
                        subject.description
                    ]
                        .filter(Boolean)
                        .join(" ")
                );

                return text.includes(query);
            });

        render();
    }

    /* ---------------------------------------------------------
       نمایش لیست
       --------------------------------------------------------- */

    function render() {
        const container =
            $("#subjects-list");

        if (!container) {
            return;
        }

        if (Subjects.all.length === 0) {
            renderEmptyState(container);
            return;
        }

        if (Subjects.filtered.length === 0) {
            renderNoResults(container);
            return;
        }

        container.innerHTML =
            Subjects.filtered
                .map(subject => {
                    return createSubjectCard(subject);
                })
                .join("");

        setupCardEvents();
    }

    /* ---------------------------------------------------------
       کارت درس
       --------------------------------------------------------- */

    function createSubjectCard(subject) {
        const color =
            isValidColor(subject.color)
                ? subject.color
                : "#8E7CC3";

        const teacher =
            subject.teacher
                ? escapeHTML(subject.teacher)
                : "مدرس ثبت نشده";

        return `
            <article
                class="subject-card"
                data-subject-id="${escapeHTML(subject.id)}"
            >
                <div
                    class="subject-color"
                    style="background-color:${escapeHTML(color)}"
                    aria-hidden="true"
                ></div>

                <div class="subject-card-content">

                    <div class="subject-card-header">

                        <div>
                            <h3 class="subject-title">
                                ${escapeHTML(subject.name)}
                            </h3>

                            <p class="subject-teacher">
                                ${teacher}
                            </p>
                        </div>

                        <button
                            type="button"
                            class="icon-button subject-more-button"
                            data-subject-details="${escapeHTML(subject.id)}"
                            aria-label="جزئیات درس ${escapeHTML(subject.name)}"
                            title="جزئیات"
                        >
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                aria-hidden="true"
                            >
                                <circle
                                    cx="5"
                                    cy="12"
                                    r="1.5"
                                    fill="currentColor"
                                />
                                <circle
                                    cx="12"
                                    cy="12"
                                    r="1.5"
                                    fill="currentColor"
                                />
                                <circle
                                    cx="19"
                                    cy="12"
                                    r="1.5"
                                    fill="currentColor"
                                />
                            </svg>
                        </button>

                    </div>

                    <div class="subject-card-footer">

                        <button
                            type="button"
                            class="secondary-button subject-study-button"
                            data-subject-study="${escapeHTML(subject.id)}"
                        >
                            شروع مطالعه
                        </button>

                        <button
                            type="button"
                            class="text-button"
                            data-subject-edit="${escapeHTML(subject.id)}"
                        >
                            ویرایش
                        </button>

                    </div>

                </div>
            </article>
        `;
    }

    /* ---------------------------------------------------------
       وضعیت خالی
       --------------------------------------------------------- */

    function renderEmptyState(container) {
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
                        <path
                            d="M4 5.5C4 4.67 4.67 4 5.5 4H19"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        />

                        <path
                            d="M5.5 4H19V20H5.5C4.67 20 4 19.33 4 18.5V5.5C4 4.67 4.67 4 5.5 4Z"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linejoin="round"
                        />

                        <path
                            d="M8 8H16M8 12H16M8 16H13"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        />
                    </svg>
                </div>

                <h3>هنوز درسی ثبت نشده است</h3>

                <p>
                    اولین درس خود را اضافه کنید تا برنامه
                    مطالعه‌تان را شروع کنید.
                </p>

                <button
                    type="button"
                    class="primary-button"
                    id="empty-add-subject-button"
                >
                    افزودن درس
                </button>
            </div>
        `;

        const button =
            $("#empty-add-subject-button");

        if (button) {
            button.addEventListener(
                "click",
                openAddModal
            );
        }
    }

    /* ---------------------------------------------------------
       بدون نتیجه
       --------------------------------------------------------- */

    function renderNoResults(container) {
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
                        <circle
                            cx="11"
                            cy="11"
                            r="6"
                            stroke="currentColor"
                            stroke-width="1.8"
                        />

                        <path
                            d="M16 16L20 20"
                            stroke="currentColor"
                            stroke-width="1.8"
                            stroke-linecap="round"
                        />
                    </svg>
                </div>

                <h3>درسی پیدا نشد</h3>

                <p>
                    عبارت جستجو را تغییر دهید و دوباره امتحان کنید.
                </p>
            </div>
        `;
    }

    /* ---------------------------------------------------------
       رویدادهای کارت‌ها
       --------------------------------------------------------- */

    function setupCardEvents() {
        $$("[data-subject-details]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        openDetailsModal(
                            button.dataset.subjectDetails
                        );
                    }
                );
            });

        $$("[data-subject-edit]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        openEditModal(
                            button.dataset.subjectEdit
                        );
                    }
                );
            });

        $$("[data-subject-study]")
            .forEach(button => {
                button.addEventListener(
                    "click",
                    () => {
                        startStudy(
                            button.dataset.subjectStudy
                        );
                    }
                );
            });
    }

    /* ---------------------------------------------------------
       Modal افزودن
       --------------------------------------------------------- */

    function openAddModal() {
        const content =
            createSubjectForm();

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "افزودن درس",
                content
            });

            setupSubjectForm();
        }
    }

    /* ---------------------------------------------------------
       Modal ویرایش
       --------------------------------------------------------- */

    function openEditModal(subjectId) {
        const subject =
            Subjects.all.find(
                item => item.id === subjectId
            );

        if (!subject) {
            showToast(
                "درس موردنظر پیدا نشد.",
                "error"
            );

            return;
        }

        const content =
            createSubjectForm(subject);

        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.openModal ===
                "function"
        ) {
            window.StudentYarApp.openModal({
                title: "ویرایش درس",
                content
            });

            setupSubjectForm(subject);
        }
    }

    /* ---------------------------------------------------------
       فرم درس
       --------------------------------------------------------- */

    function createSubjectForm(subject = null) {
        const isEdit =
            Boolean(subject);

        const color =
            subject?.color || "#8E7CC3";

        return `
            <form
                id="subject-form"
                class="app-form"
                novalidate
            >

                <input
                    type="hidden"
                    id="subject-id"
                    value="${escapeHTML(
                        subject?.id || ""
                    )}"
                />

                <div class="form-group">

                    <label for="subject-name">
                        نام درس
                    </label>

                    <input
                        type="text"
                        id="subject-name"
                        name="name"
                        required
                        maxlength="100"
                        autocomplete="off"
                        value="${escapeHTML(
                            subject?.name || ""
                        )}"
                        placeholder="مثلاً ریاضی"
                    />

                    <small
                        class="form-error"
                        id="subject-name-error"
                    ></small>

                </div>

                <div class="form-group">

                    <label for="subject-color">
                        رنگ درس
                    </label>

                    <div class="color-input-row">

                        <input
                            type="color"
                            id="subject-color"
                            name="color"
                            value="${escapeHTML(color)}"
                            aria-label="رنگ درس"
                        />

                        <span id="subject-color-value">
                            ${escapeHTML(color)}
                        </span>

                    </div>

                </div>

                <div class="form-group">

                    <label for="subject-teacher">
                        نام دبیر
                    </label>

                    <input
                        type="text"
                        id="subject-teacher"
                        name="teacher"
                        maxlength="100"
                        autocomplete="off"
                        value="${escapeHTML(
                            subject?.teacher || ""
                        )}"
                        placeholder="اختیاری"
                    />

                </div>

                <div class="form-group">

                    <label for="subject-description">
                        توضیحات
                    </label>

                    <textarea
                        id="subject-description"
                        name="description"
                        rows="4"
                        maxlength="1000"
                        placeholder="توضیحات مربوط به این درس..."
                    >${escapeHTML(
                        subject?.description || ""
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
                        ${isEdit ? "ذخیره تغییرات" : "افزودن درس"}
                    </button>

                </div>

            </form>
        `;
    }

    /* ---------------------------------------------------------
       تنظیم فرم
       --------------------------------------------------------- */

    function setupSubjectForm(existingSubject = null) {
        const form =
            $("#subject-form");

        if (!form) {
            return;
        }

        const colorInput =
            $("#subject-color");

        const colorValue =
            $("#subject-color-value");

        if (colorInput && colorValue) {
            colorInput.addEventListener(
                "input",
                () => {
                    colorValue.textContent =
                        colorInput.value;
                }
            );
        }

        form.addEventListener(
            "submit",
            async event => {
                event.preventDefault();

                await saveSubject(
                    existingSubject
                );
            }
        );

        const nameInput =
            $("#subject-name");

        if (nameInput) {
            setTimeout(() => {
                nameInput.focus();
            }, 50);
        }
    }

    /* ---------------------------------------------------------
       ذخیره درس
       --------------------------------------------------------- */

    async function saveSubject(existingSubject = null) {
        const nameInput =
            $("#subject-name");

        const colorInput =
            $("#subject-color");

        const teacherInput =
            $("#subject-teacher");

        const descriptionInput =
            $("#subject-description");

        const errorElement =
            $("#subject-name-error");

        if (!nameInput) {
            return;
        }

        const name =
            nameInput.value.trim();

        if (!name) {
            if (errorElement) {
                errorElement.textContent =
                    "نام درس را وارد کنید.";
            }

            nameInput.focus();

            return;
        }

        if (errorElement) {
            errorElement.textContent = "";
        }

        const subject = {
            id:
                existingSubject?.id ||
                createId(),

            name,

            color:
                isValidColor(
                    colorInput?.value
                )
                    ? colorInput.value
                    : "#8E7CC3",

            teacher:
                teacherInput?.value.trim() ||
                "",

            description:
                descriptionInput?.value.trim() ||
                "",

            isSample:
                existingSubject?.isSample ||
                false,

            createdAt:
                existingSubject?.createdAt ||
                new Date().toISOString(),

            updatedAt:
                new Date().toISOString()
        };

        try {
            await StudentYarDB.subjects.put(
                subject
            );

            if (
                window.StudentYarApp &&
                typeof window.StudentYarApp.closeModal ===
                    "function"
            ) {
                window.StudentYarApp.closeModal();
            }

            await load();

            await refreshOtherModules();

            showToast(
                existingSubject
                    ? "درس با موفقیت ویرایش شد."
                    : "درس با موفقیت اضافه شد.",
                "success"
            );

        } catch (error) {
            console.error(
                "خطا در ذخیره درس:",
                error
            );

            showToast(
                "ذخیره درس انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       جزئیات درس
       --------------------------------------------------------- */

    async function openDetailsModal(subjectId) {
        const subject =
            Subjects.all.find(
                item => item.id === subjectId
            );

        if (!subject) {
            showToast(
                "درس موردنظر پیدا نشد.",
                "error"
            );

            return;
        }

        try {
            const [
                tasks,
                sessions,
                exams
            ] = await Promise.all([
                StudentYarDB.tasks.bySubject(subjectId),
                StudentYarDB.studySessions.bySubject(subjectId),
                StudentYarDB.exams.bySubject(subjectId)
            ]);

            const totalTasks =
                tasks.length;

            const completedTasks =
                tasks.filter(
                    task =>
                        task.status === "completed"
                ).length;

            const progress =
                totalTasks === 0
                    ? 0
                    : Math.round(
                        (completedTasks /
                            totalTasks) *
                        100
                    );

            const studyMinutes =
                sessions.reduce(
                    (total, session) => {
                        const duration =
                            Number(
                                session.durationMinutes
                            );

                        if (
                            !Number.isFinite(duration) ||
                            duration < 0
                        ) {
                            return total;
                        }

                        return total + duration;
                    },
                    0
                );

            const today =
                new Date()
                    .toISOString()
                    .slice(0, 10);

            const upcomingExams =
                exams
                    .filter(
                        exam =>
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

            const nextExam =
                upcomingExams[0];

            const content = `
                <div class="subject-details">

                    <div class="subject-detail-header">

                        <span
                            class="subject-detail-color"
                            style="background-color:${escapeHTML(
                                subject.color || "#8E7CC3"
                            )}"
                            aria-hidden="true"
                        ></span>

                        <div>
                            <h3>
                                ${escapeHTML(subject.name)}
                            </h3>

                            ${
                                subject.teacher
                                    ? `
                                        <p>
                                            دبیر:
                                            ${escapeHTML(
                                                subject.teacher
                                            )}
                                        </p>
                                    `
                                    : ""
                            }
                        </div>

                    </div>

                    ${
                        subject.description
                            ? `
                                <div class="detail-section">
                                    <h4>توضیحات</h4>
                                    <p>
                                        ${escapeHTML(
                                            subject.description
                                        )}
                                    </p>
                                </div>
                            `
                            : ""
                    }

                    <div class="subject-detail-grid">

                        <div class="detail-stat">
                            <span>کارها</span>
                            <strong>
                                ${
                                    App.formatNumber
                                        ? App.formatNumber(
                                            completedTasks
                                        )
                                        : completedTasks
                                }
                                /
                                ${
                                    App.formatNumber
                                        ? App.formatNumber(
                                            totalTasks
                                        )
                                        : totalTasks
                                }
                            </strong>
                        </div>

                        <div class="detail-stat">
                            <span>پیشرفت</span>
                            <strong>
                                ${
                                    App.formatNumber
                                        ? App.formatNumber(
                                            progress
                                        )
                                        : progress
                                }%
                            </strong>
                        </div>

                        <div class="detail-stat">
                            <span>زمان مطالعه</span>
                            <strong>
                                ${
                                    App.formatDuration
                                        ? App.formatDuration(
                                            studyMinutes
                                        )
                                        : studyMinutes + " دقیقه"
                                }
                            </strong>
                        </div>

                    </div>

                    ${
                        nextExam
                            ? `
                                <div class="detail-section">
                                    <h4>امتحان بعدی</h4>

                                    <div class="detail-exam">
                                        <strong>
                                            ${escapeHTML(
                                                nextExam.title ||
                                                "امتحان"
                                            )}
                                        </strong>

                                        <span>
                                            ${escapeHTML(
                                                App.formatStoredDate
                                                    ? App.formatStoredDate(
                                                        nextExam.date
                                                    )
                                                    : nextExam.date
                                            )}
                                        </span>
                                    </div>
                                </div>
                            `
                            : `
                                <div class="detail-section">
                                    <h4>امتحان بعدی</h4>
                                    <p>
                                        امتحان آینده‌ای ثبت نشده است.
                                    </p>
                                </div>
                            `
                    }

                    <div class="form-actions">

                        <button
                            type="button"
                            class="secondary-button"
                            id="subject-delete-button"
                        >
                            حذف درس
                        </button>

                        <button
                            type="button"
                            class="secondary-button"
                            id="subject-edit-from-details"
                        >
                            ویرایش
                        </button>

                        <button
                            type="button"
                            class="primary-button"
                            id="subject-study-from-details"
                        >
                            شروع مطالعه
                        </button>

                    </div>

                </div>
            `;

            if (
                window.StudentYarApp &&
                typeof window.StudentYarApp.openModal ===
                    "function"
            ) {
                window.StudentYarApp.openModal({
                    title: "جزئیات درس",
                    content
                });

                const deleteButton =
                    $("#subject-delete-button");

                if (deleteButton) {
                    deleteButton.addEventListener(
                        "click",
                        () => {
                            deleteSubject(
                                subjectId
                            );
                        }
                    );
                }

                const editButton =
                    $("#subject-edit-from-details");

                if (editButton) {
                    editButton.addEventListener(
                        "click",
                        () => {
                            if (
                                window.StudentYarApp &&
                                typeof window.StudentYarApp.closeModal ===
                                    "function"
                            ) {
                                window.StudentYarApp.closeModal();
                            }

                            openEditModal(
                                subjectId
                            );
                        }
                    );
                }

                const studyButton =
                    $("#subject-study-from-details");

                if (studyButton) {
                    studyButton.addEventListener(
                        "click",
                        () => {
                            if (
                                window.StudentYarApp &&
                                typeof window.StudentYarApp.closeModal ===
                                    "function"
                            ) {
                                window.StudentYarApp.closeModal();
                            }

                            startStudy(
                                subjectId
                            );
                        }
                    );
                }
            }

        } catch (error) {
            console.error(
                "خطا در نمایش جزئیات درس:",
                error
            );

            showToast(
                "نمایش جزئیات درس انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       حذف درس
       --------------------------------------------------------- */

    async function deleteSubject(subjectId) {
        const subject =
            Subjects.all.find(
                item => item.id === subjectId
            );

        if (!subject) {
            return;
        }

        const confirmed =
            window.confirm(
                `آیا مطمئن هستید که می‌خواهید درس «${subject.name}» حذف شود؟\n\nکارها، کلاس‌ها و امتحان‌های مربوط به این درس حذف نمی‌شوند.`
            );

        if (!confirmed) {
            return;
        }

        try {
            await StudentYarDB.subjects.remove(
                subjectId
            );

            if (
                window.StudentYarApp &&
                typeof window.StudentYarApp.closeModal ===
                    "function"
            ) {
                window.StudentYarApp.closeModal();
            }

            await load();

            await refreshOtherModules();

            showToast(
                "درس حذف شد.",
                "success"
            );

        } catch (error) {
            console.error(
                "خطا در حذف درس:",
                error
            );

            showToast(
                "حذف درس انجام نشد.",
                "error"
            );
        }
    }

    /* ---------------------------------------------------------
       شروع مطالعه
       --------------------------------------------------------- */

    function startStudy(subjectId) {
        if (
            window.StudentYarStudy &&
            typeof window.StudentYarStudy.openStudyModal ===
                "function"
        ) {
            window.StudentYarStudy.openStudyModal(
                subjectId
            );

            return;
        }

        showToast(
            "بخش مطالعه هنوز آماده نشده است.",
            "warning"
        );
    }

    /* ---------------------------------------------------------
       جستجوی درس
       --------------------------------------------------------- */

    function setupSearch() {
        const searchInput =
            $("#subject-search");

        if (!searchInput) {
            return;
        }

        searchInput.addEventListener(
            "input",
            function () {
                Subjects.searchText =
                    this.value;

                filter();
            }
        );
    }

    /* ---------------------------------------------------------
       دکمه افزودن
       --------------------------------------------------------- */

    function setupAddButton() {
        const button =
            $("#add-subject-button");

        if (!button) {
            return;
        }

        button.addEventListener(
            "click",
            openAddModal
        );
    }

    /* ---------------------------------------------------------
       اعتبارسنجی رنگ
       --------------------------------------------------------- */

    function isValidColor(value) {
        if (!value) {
            return false;
        }

        return /^#[0-9A-Fa-f]{6}$/.test(
            String(value)
        );
    }

    /* ---------------------------------------------------------
       اطلاع به ماژول‌های دیگر
       --------------------------------------------------------- */

    async function refreshOtherModules() {
        if (
            window.StudentYarApp &&
            typeof window.StudentYarApp.renderHome ===
                "function"
        ) {
            await window.StudentYarApp.renderHome();
        }

        /*
         * اگر tasks.js قبلاً بارگذاری شده باشد،
         * فقط cache آن را تازه می‌کنیم.
         */

        if (
            window.StudentYarTasks &&
            typeof window.StudentYarTasks.refresh ===
                "function"
        ) {
            await window.StudentYarTasks.refresh();
        }
    }

    /* ---------------------------------------------------------
       Refresh عمومی
       --------------------------------------------------------- */

    async function refresh() {
        await load();
    }

    /* ---------------------------------------------------------
       Init
       --------------------------------------------------------- */

    async function init() {
        setupSearch();
        setupAddButton();

        await load();
    }

    /* ---------------------------------------------------------
       API عمومی
       --------------------------------------------------------- */

    window.StudentYarSubjects = {
        Subjects,

        init,

        refresh,

        load,

        render,

        openAddModal,

        openEditModal,

        openDetailsModal,

        deleteSubject,

        startStudy
    };

})();
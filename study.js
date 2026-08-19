/* =========================================================
   یار دانش‌آموز - Study Module
   فایل: js/study.js

   مسئول:
   - شروع جلسه مطالعه
   - توقف موقت
   - ادامه مطالعه
   - پایان جلسه
   - ثبت زمان واقعی مطالعه در IndexedDB
   - اتصال مطالعه به یک درس
   ========================================================= */

(function () {
    "use strict";

    const Study = {
        running: false,
        paused: false,

        subjectId: "",
        subjectName: "",

        startedAt: null,
        lastSegmentStartedAt: null,

        accumulatedSeconds: 0,

        targetMinutes: 0,

        intervalId: null,
        targetReachedNotified: false,

        modalOpen: false
    };


    /* =========================================================
       ابزارهای کمکی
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


    function escapeHTML(value) {
        const div = document.createElement("div");
        div.textContent = value == null ? "" : String(value);
        return div.innerHTML;
    }


    function createId() {
        const db = getDB();

        if (db && typeof db.createId === "function") {
            return db.createId();
        }

        if (
            window.crypto &&
            typeof window.crypto.randomUUID === "function"
        ) {
            return window.crypto.randomUUID();
        }

        return (
            "study-" +
            Date.now() +
            "-" +
            Math.random().toString(16).slice(2)
        );
    }


    function getTodayISODate() {
        const app = getApp();

        if (app && typeof app.getTodayISODate === "function") {
            return app.getTodayISODate();
        }

        const now = new Date();

        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }


    function showToast(message, type) {
        const app = getApp();

        if (app && typeof app.showToast === "function") {
            app.showToast(message, type || "info");
        }
    }


    function closeModal() {
        const app = getApp();

        if (app && typeof app.closeModal === "function") {
            app.closeModal();
        }
    }


    function getSubjects() {
        const app = getApp();

        if (
            app &&
            app.App &&
            Array.isArray(app.App.subjectsCache)
        ) {
            return app.App.subjectsCache;
        }

        return [];
    }


    function getSubjectNameById(subjectId) {
        const subjects = getSubjects();

        const subject = subjects.find(
            item => item.id === subjectId
        );

        return subject ? subject.name : "";
    }


    /* =========================================================
       محاسبه زمان
       ========================================================= */

    function getElapsedSeconds() {
        let seconds = Study.accumulatedSeconds;

        if (
            Study.running &&
            !Study.paused &&
            Study.lastSegmentStartedAt
        ) {
            seconds += Math.max(
                0,
                (Date.now() - Study.lastSegmentStartedAt) / 1000
            );
        }

        return Math.floor(seconds);
    }


    function formatTimer(totalSeconds) {
        const seconds = Math.max(0, Math.floor(totalSeconds));

        const hours = Math.floor(seconds / 3600);

        const minutes = Math.floor(
            (seconds % 3600) / 60
        );

        const remainingSeconds = seconds % 60;

        return [
            String(hours).padStart(2, "0"),
            String(minutes).padStart(2, "0"),
            String(remainingSeconds).padStart(2, "0")
        ].join(":");
    }


    function formatMinutes(minutes) {
        const value = Math.max(0, Math.floor(minutes));

        if (value < 60) {
            return `${value} دقیقه`;
        }

        const hours = Math.floor(value / 60);
        const remaining = value % 60;

        if (remaining === 0) {
            return `${hours} ساعت`;
        }

        return `${hours} ساعت و ${remaining} دقیقه`;
    }


    /* =========================================================
       ساخت HTML پنجره مطالعه
       ========================================================= */

    function buildStudyModalHTML() {
        const subjects = getSubjects();

        const subjectOptions = subjects.length
            ? subjects.map(subject => {
                const selected =
                    subject.id === Study.subjectId
                        ? " selected"
                        : "";

                return `
                    <option value="${escapeHTML(subject.id)}"${selected}>
                        ${escapeHTML(subject.name)}
                    </option>
                `;
            }).join("")
            : `
                <option value="">
                    هنوز درسی اضافه نشده است
                </option>
            `;

        const hasSubjects = subjects.length > 0;

        const currentElapsed = getElapsedSeconds();

        const statusText =
            Study.running && !Study.paused
                ? "در حال مطالعه"
                : Study.paused
                    ? "مطالعه متوقف شده"
                    : "آماده شروع";

        return `
            <div class="study-modal">

                <div class="study-modal-header">
                    <div>
                        <span class="study-modal-eyebrow">
                            جلسه مطالعه
                        </span>

                        <h2 class="study-modal-title">
                            مطالعه متمرکز
                        </h2>
                    </div>
                </div>

                <div class="study-status-card">
                    <span class="study-status-label">
                        وضعیت
                    </span>

                    <strong
                        id="study-status-text"
                        class="study-status-text"
                    >
                        ${escapeHTML(statusText)}
                    </strong>
                </div>

                <div class="form-group">
                    <label for="study-subject">
                        درس
                    </label>

                    <select
                        id="study-subject"
                        ${Study.running ? "disabled" : ""}
                    >
                        ${subjectOptions}
                    </select>
                </div>

                <div class="form-group">
                    <label for="study-target">
                        هدف مطالعه
                        <span class="form-hint">
                            اختیاری
                        </span>
                    </label>

                    <input
                        id="study-target"
                        type="number"
                        min="1"
                        max="1440"
                        step="1"
                        inputmode="numeric"
                        placeholder="مثلاً ۳۰ دقیقه"
                        value="${
                            Study.targetMinutes > 0
                                ? escapeHTML(Study.targetMinutes)
                                : ""
                        }"
                        ${Study.running ? "disabled" : ""}
                    >
                </div>

                <div
                    id="study-timer"
                    class="study-timer"
                    role="timer"
                    aria-live="polite"
                    aria-label="زمان سپری شده مطالعه"
                >
                    ${formatTimer(currentElapsed)}
                </div>

                <div
                    id="study-current-subject"
                    class="study-current-subject"
                >
                    ${
                        Study.subjectName
                            ? `درس: ${escapeHTML(Study.subjectName)}`
                            : "یک درس را انتخاب کنید"
                    }
                </div>

                <div
                    id="study-target-info"
                    class="study-target-info"
                >
                    ${
                        Study.targetMinutes > 0
                            ? `هدف: ${escapeHTML(formatMinutes(Study.targetMinutes))}`
                            : "برای جلسه خود می‌توانید هدف زمانی تعیین کنید."
                    }
                </div>

                <div class="study-controls">

                    ${
                        !Study.running
                            ? `
                                <button
                                    type="button"
                                    id="study-start-button"
                                    class="btn btn-primary study-main-button"
                                    ${hasSubjects ? "" : "disabled"}
                                >
                                    <span>شروع مطالعه</span>
                                </button>
                            `
                            : ""
                    }

                    ${
                        Study.running && !Study.paused
                            ? `
                                <button
                                    type="button"
                                    id="study-pause-button"
                                    class="btn btn-secondary study-main-button"
                                >
                                    <span>توقف موقت</span>
                                </button>
                            `
                            : ""
                    }

                    ${
                        Study.running && Study.paused
                            ? `
                                <button
                                    type="button"
                                    id="study-resume-button"
                                    class="btn btn-primary study-main-button"
                                >
                                    <span>ادامه مطالعه</span>
                                </button>
                            `
                            : ""
                    }

                    ${
                        Study.running
                            ? `
                                <button
                                    type="button"
                                    id="study-end-button"
                                    class="btn btn-danger study-end-button"
                                >
                                    <span>پایان جلسه</span>
                                </button>
                            `
                            : ""
                    }

                </div>

                ${
                    !hasSubjects
                        ? `
                            <div class="study-warning">
                                ابتدا حداقل یک درس اضافه کنید.
                            </div>
                        `
                        : ""
                }

            </div>
        `;
    }


    /* =========================================================
       به‌روزرسانی رابط کاربری تایمر
       ========================================================= */

    function updateTimerUI() {
        const timer = qs("#study-timer");

        if (timer) {
            timer.textContent = formatTimer(
                getElapsedSeconds()
            );
        }

        const status = qs("#study-status-text");

        if (status) {
            status.textContent =
                Study.running && !Study.paused
                    ? "در حال مطالعه"
                    : Study.paused
                        ? "مطالعه متوقف شده"
                        : "آماده شروع";
        }

        const currentSubject = qs(
            "#study-current-subject"
        );

        if (currentSubject) {
            currentSubject.textContent =
                Study.subjectName
                    ? `درس: ${Study.subjectName}`
                    : "یک درس را انتخاب کنید";
        }

        const targetInfo = qs("#study-target-info");

        if (targetInfo) {
            targetInfo.textContent =
                Study.targetMinutes > 0
                    ? `هدف: ${formatMinutes(Study.targetMinutes)}`
                    : "برای جلسه خود می‌توانید هدف زمانی تعیین کنید.";
        }

        checkTargetReached();
    }


    function checkTargetReached() {
        if (
            Study.targetMinutes <= 0 ||
            Study.targetReachedNotified
        ) {
            return;
        }

        const targetSeconds =
            Study.targetMinutes * 60;

        if (getElapsedSeconds() >= targetSeconds) {
            Study.targetReachedNotified = true;

            showToast(
                "به زمان هدف مطالعه رسیدید.",
                "success"
            );
        }
    }


    function startTimerInterval() {
        stopTimerInterval();

        Study.intervalId = window.setInterval(
            updateTimerUI,
            1000
        );

        updateTimerUI();
    }


    function stopTimerInterval() {
        if (Study.intervalId !== null) {
            window.clearInterval(
                Study.intervalId
            );

            Study.intervalId = null;
        }
    }


    /* =========================================================
       انتخاب درس
       ========================================================= */

    function handleSubjectChange() {
        if (Study.running) {
            return;
        }

        const select = qs("#study-subject");

        if (!select) {
            return;
        }

        Study.subjectId = select.value || "";

        Study.subjectName =
            getSubjectNameById(Study.subjectId);

        updateTimerUI();
    }


    function handleTargetChange() {
        if (Study.running) {
            return;
        }

        const input = qs("#study-target");

        if (!input) {
            return;
        }

        let value = Number(input.value);

        if (!Number.isFinite(value) || value < 0) {
            value = 0;
        }

        value = Math.floor(value);

        if (value > 1440) {
            value = 1440;
        }

        Study.targetMinutes = value;

        updateTimerUI();
    }


    /* =========================================================
       شروع جلسه
       ========================================================= */

    function start() {
        if (Study.running) {
            return;
        }

        const subjectSelect =
            qs("#study-subject");

        const targetInput =
            qs("#study-target");

        if (subjectSelect) {
            Study.subjectId =
                subjectSelect.value || "";
        }

        Study.subjectName =
            getSubjectNameById(
                Study.subjectId
            );

        if (!Study.subjectId) {
            showToast(
                "لطفاً ابتدا یک درس انتخاب کنید.",
                "warning"
            );

            return;
        }

        if (targetInput) {
            let target =
                Number(targetInput.value);

            if (
                !Number.isFinite(target) ||
                target < 0
            ) {
                target = 0;
            }

            Study.targetMinutes =
                Math.min(
                    1440,
                    Math.floor(target)
                );
        }

        const now = Date.now();

        Study.running = true;
        Study.paused = false;

        Study.startedAt =
            new Date(now).toISOString();

        Study.lastSegmentStartedAt = now;

        Study.accumulatedSeconds = 0;

        Study.targetReachedNotified = false;

        startTimerInterval();

        renderStudyModal();

        showToast(
            `مطالعه درس «${Study.subjectName}» شروع شد.`,
            "success"
        );
    }


    /* =========================================================
       توقف موقت
       ========================================================= */

    function pause() {
        if (
            !Study.running ||
            Study.paused
        ) {
            return;
        }

        const now = Date.now();

        Study.accumulatedSeconds +=
            Math.max(
                0,
                (now - Study.lastSegmentStartedAt) / 1000
            );

        Study.accumulatedSeconds =
            Math.floor(
                Study.accumulatedSeconds
            );

        Study.lastSegmentStartedAt = null;

        Study.paused = true;

        stopTimerInterval();

        renderStudyModal();

        showToast(
            "مطالعه موقتاً متوقف شد.",
            "info"
        );
    }


    /* =========================================================
       ادامه جلسه
       ========================================================= */

    function resume() {
        if (
            !Study.running ||
            !Study.paused
        ) {
            return;
        }

        Study.paused = false;

        Study.lastSegmentStartedAt =
            Date.now();

        startTimerInterval();

        renderStudyModal();

        showToast(
            "مطالعه ادامه پیدا کرد.",
            "success"
        );
    }


    /* =========================================================
       ذخیره جلسه
       ========================================================= */

    async function saveStudySession() {
        const db = getDB();

        if (!db || !db.studySessions) {
            throw new Error(
                "پایگاه داده مطالعه در دسترس نیست."
            );
        }

        const durationSeconds =
            getElapsedSeconds();

        const durationMinutes =
            Math.floor(
                durationSeconds / 60
            );

        const endedAt =
            new Date().toISOString();

        const session = {
            id: createId(),

            subjectId: Study.subjectId,

            subjectName: Study.subjectName,

            date: getTodayISODate(),

            startedAt: Study.startedAt,

            endedAt: endedAt,

            durationSeconds:
                durationSeconds,

            durationMinutes:
                durationMinutes,

            pointsAwarded:
                durationMinutes >= 15
                    ? 15
                    : 0,

            isSample: false,

            createdAt: endedAt
        };

        await db.studySessions.add(session);

        return session;
    }


    /* =========================================================
       پایان جلسه
       ========================================================= */

    async function end() {
        if (!Study.running) {
            return;
        }

        const elapsed =
            getElapsedSeconds();

        if (elapsed <= 0) {
            resetState();

            closeModal();

            showToast(
                "جلسه‌ای برای ذخیره وجود نداشت.",
                "warning"
            );

            return;
        }

        const confirmed =
            window.confirm(
                "جلسه مطالعه را پایان می‌دهید؟ زمان سپری‌شده ذخیره خواهد شد."
            );

        if (!confirmed) {
            return;
        }

        stopTimerInterval();

        try {
            const session =
                await saveStudySession();

            const minutes =
                session.durationMinutes;

            resetState();

            closeModal();

            showToast(
                minutes > 0
                    ? `جلسه مطالعه به مدت ${formatMinutes(minutes)} ذخیره شد.`
                    : "جلسه مطالعه ذخیره شد.",
                "success"
            );

            const app = getApp();

            if (
                app &&
                typeof app.renderHome === "function"
            ) {
                await app.renderHome();
            }

            if (
                app &&
                typeof app.refreshCurrentPage === "function"
            ) {
                await app.refreshCurrentPage();
            }

        } catch (error) {
            console.error(
                "StudentYarStudy: save error",
                error
            );

            showToast(
                "ذخیره جلسه مطالعه انجام نشد.",
                "error"
            );

            startTimerInterval();
        }
    }


    /* =========================================================
       بازنشانی وضعیت
       ========================================================= */

    function resetState() {
        stopTimerInterval();

        Study.running = false;
        Study.paused = false;

        Study.subjectId = "";
        Study.subjectName = "";

        Study.startedAt = null;
        Study.lastSegmentStartedAt = null;

        Study.accumulatedSeconds = 0;

        Study.targetMinutes = 0;

        Study.targetReachedNotified = false;
    }


    /* =========================================================
       نمایش پنجره مطالعه
       ========================================================= */

    function renderStudyModal() {
        const app = getApp();

        if (!app || typeof app.openModal !== "function") {
            return;
        }

        app.openModal(
            "مطالعه",
            buildStudyModalHTML()
        );

        Study.modalOpen = true;

        bindModalEvents();

        updateTimerUI();

        if (Study.running && !Study.paused) {
            startTimerInterval();
        }
    }


    function openStudyModal(subjectId) {
        /*
         * اگر یک جلسه در حال اجراست،
         * همان جلسه را دوباره نشان می‌دهیم
         * و جلسه جدید ایجاد نمی‌کنیم.
         */
        if (Study.running) {
            renderStudyModal();

            return;
        }

        const subjects = getSubjects();

        if (!subjects.length) {
            showToast(
                "برای شروع مطالعه ابتدا یک درس اضافه کنید.",
                "warning"
            );

            const app = getApp();

            if (
                app &&
                typeof app.showPage === "function"
            ) {
                app.showPage("subjects");
            }

            return;
        }

        Study.subjectId =
            subjectId ||
            "";

        Study.subjectName =
            getSubjectNameById(
                Study.subjectId
            );

        Study.targetMinutes = 0;

        Study.targetReachedNotified = false;

        renderStudyModal();
    }


    /* =========================================================
       اتصال رویدادهای پنجره
       ========================================================= */

    function bindModalEvents() {
        const subjectSelect =
            qs("#study-subject");

        const targetInput =
            qs("#study-target");

        const startButton =
            qs("#study-start-button");

        const pauseButton =
            qs("#study-pause-button");

        const resumeButton =
            qs("#study-resume-button");

        const endButton =
            qs("#study-end-button");


        if (subjectSelect) {
            subjectSelect.addEventListener(
                "change",
                handleSubjectChange
            );
        }


        if (targetInput) {
            targetInput.addEventListener(
                "input",
                handleTargetChange
            );
        }


        if (startButton) {
            startButton.addEventListener(
                "click",
                start
            );
        }


        if (pauseButton) {
            pauseButton.addEventListener(
                "click",
                pause
            );
        }


        if (resumeButton) {
            resumeButton.addEventListener(
                "click",
                resume
            );
        }


        if (endButton) {
            endButton.addEventListener(
                "click",
                end
            );
        }
    }


    /* =========================================================
       جلوگیری از بستن تصادفی پنجره هنگام مطالعه
       ========================================================= */

    function handleDocumentClickCapture(event) {
        if (!Study.running) {
            return;
        }

        const target =
            event.target instanceof Element
                ? event.target
                : null;

        if (!target) {
            return;
        }

        const closeButton =
            target.closest(
                "[data-modal-close]"
            );

        if (!closeButton) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();

        showToast(
            "ابتدا جلسه مطالعه را پایان دهید یا از آن خارج نشوید.",
            "warning"
        );
    }


    /* =========================================================
       هماهنگی با بسته شدن پنجره
       ========================================================= */

    function handleModalContainerClick() {
        /*
         * تایمر عمداً هنگام باز بودن صفحه ادامه دارد.
         * اگر modal توسط ما بسته شود، وضعیت جلسه حفظ می‌شود.
         */
    }


    /* =========================================================
       مقدار وضعیت فعلی
       ========================================================= */

    function getState() {
        return {
            running: Study.running,
            paused: Study.paused,

            subjectId: Study.subjectId,
            subjectName: Study.subjectName,

            startedAt: Study.startedAt,

            elapsedSeconds:
                getElapsedSeconds(),

            targetMinutes:
                Study.targetMinutes
        };
    }


    /* =========================================================
       بروزرسانی خارجی
       ========================================================= */

    async function refresh() {
        if (Study.modalOpen) {
            updateTimerUI();
        }
    }


    /* =========================================================
       راه‌اندازی
       ========================================================= */

    function init() {
        document.addEventListener(
            "click",
            handleDocumentClickCapture,
            true
        );

        const modalContainer =
            qs("#modal-container");

        if (modalContainer) {
            modalContainer.addEventListener(
                "click",
                handleModalContainerClick
            );
        }
    }


    /* =========================================================
       API عمومی
       ========================================================= */

    window.StudentYarStudy = {
        init,
        openStudyModal,

        start,
        pause,
        resume,
        end,

        refresh,
        getState,

        formatTimer,
        formatMinutes,

        isRunning: function () {
            return Study.running;
        }
    };

})();
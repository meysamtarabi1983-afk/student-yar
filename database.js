/* =========================================================
   یار دانش‌آموز
   database.js
   نسخه 1
   مسئول:
   - LocalStorage برای پروفایل و تنظیمات
   - IndexedDB برای اطلاعات اصلی برنامه
   - ذخیره، دریافت، ویرایش و حذف اطلاعات
   - خروجی و ورود اطلاعات
   - مدیریت داده‌های نمونه
   ========================================================= */

(function () {
    "use strict";

    /* =====================================================
       تنظیمات اصلی
       ===================================================== */

    const DB_NAME = "student_yar_v1_database";
    const DB_VERSION = 1;
    const SCHEMA_VERSION = 1;

    const STORAGE_KEYS = {
        PROFILE: "student_yar_v1_profile",
        SETTINGS: "student_yar_v1_settings"
    };

    const STORES = {
        SUBJECTS: "subjects",
        TASKS: "tasks",
        CLASSES: "classes",
        EXAMS: "exams",
        STUDY_SESSIONS: "studySessions"
    };

    const DEFAULT_PROFILE = {
        name: "",
        grade: "",
        school: ""
    };

    const DEFAULT_SETTINGS = {
        theme: "system",
        calendar: "both",
        numbers: "persian",
        dailyStudyGoal: 60,
        onboardingCompleted: false,
        sampleDataLoaded: false
    };

    let dbPromise = null;

    /* =====================================================
       ابزارهای عمومی
       ===================================================== */

    function createId(prefix = "id") {
        if (
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
        ) {
            return `${prefix}_${crypto.randomUUID()}`;
        }

        return (
            prefix +
            "_" +
            Date.now().toString(36) +
            "_" +
            Math.random().toString(36).slice(2, 10)
        );
    }

    function nowISO() {
        return new Date().toISOString();
    }

    function isObject(value) {
        return (
            value !== null &&
            typeof value === "object" &&
            !Array.isArray(value)
        );
    }

    function safeParseJSON(value, fallback) {
        try {
            if (!value) {
                return fallback;
            }

            const parsed = JSON.parse(value);

            return parsed;
        } catch (error) {
            console.warn("خطا در خواندن JSON:", error);
            return fallback;
        }
    }

    function safeString(value, fallback = "") {
        if (typeof value !== "string") {
            return fallback;
        }

        return value.trim();
    }

    function safeNumber(value, fallback = 0) {
        const number = Number(value);

        return Number.isFinite(number) ? number : fallback;
    }

    function clone(value) {
        if (typeof structuredClone === "function") {
            return structuredClone(value);
        }

        return JSON.parse(JSON.stringify(value));
    }

    function isValidArray(value) {
        return Array.isArray(value);
    }

    /* =====================================================
       LocalStorage
       ===================================================== */

    function readStorage(key, fallback) {
        try {
            const value = localStorage.getItem(key);

            if (value === null) {
                return clone(fallback);
            }

            return safeParseJSON(value, clone(fallback));
        } catch (error) {
            console.warn("خطا در خواندن LocalStorage:", error);
            return clone(fallback);
        }
    }

    function writeStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (error) {
            console.error("خطا در ذخیره LocalStorage:", error);
            return false;
        }
    }

    function removeStorage(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (error) {
            console.error("خطا در حذف LocalStorage:", error);
            return false;
        }
    }

    /* =====================================================
       پروفایل
       ===================================================== */

    function getProfile() {
        const profile = readStorage(
            STORAGE_KEYS.PROFILE,
            DEFAULT_PROFILE
        );

        return {
            ...clone(DEFAULT_PROFILE),
            ...(isObject(profile) ? profile : {})
        };
    }

    function saveProfile(profile = {}) {
        const current = getProfile();

        const nextProfile = {
            ...current,
            name: safeString(profile.name, current.name),
            grade: safeString(profile.grade, current.grade),
            school: safeString(profile.school, current.school)
        };

        const success = writeStorage(
            STORAGE_KEYS.PROFILE,
            nextProfile
        );

        return success ? clone(nextProfile) : null;
    }

    function clearProfile() {
        return removeStorage(STORAGE_KEYS.PROFILE);
    }

    /* =====================================================
       تنظیمات
       ===================================================== */

    function getSettings() {
        const settings = readStorage(
            STORAGE_KEYS.SETTINGS,
            DEFAULT_SETTINGS
        );

        return {
            ...clone(DEFAULT_SETTINGS),
            ...(isObject(settings) ? settings : {})
        };
    }

    function saveSettings(settings = {}) {
        const current = getSettings();

        const nextSettings = {
            ...current,
            ...settings
        };

        if (
            !["system", "light", "dark"].includes(
                nextSettings.theme
            )
        ) {
            nextSettings.theme = "system";
        }

        if (
            !["both", "persian", "gregorian"].includes(
                nextSettings.calendar
            )
        ) {
            nextSettings.calendar = "both";
        }

        if (
            !["persian", "latin"].includes(
                nextSettings.numbers
            )
        ) {
            nextSettings.numbers = "persian";
        }

        nextSettings.dailyStudyGoal = Math.max(
            0,
            Math.round(
                safeNumber(nextSettings.dailyStudyGoal, 60)
            )
        );

        nextSettings.onboardingCompleted =
            Boolean(nextSettings.onboardingCompleted);

        nextSettings.sampleDataLoaded =
            Boolean(nextSettings.sampleDataLoaded);

        const success = writeStorage(
            STORAGE_KEYS.SETTINGS,
            nextSettings
        );

        return success ? clone(nextSettings) : null;
    }

    function clearSettings() {
        return removeStorage(STORAGE_KEYS.SETTINGS);
    }

    /* =====================================================
       ساخت IndexedDB
       ===================================================== */

    function openDatabase() {
        if (dbPromise) {
            return dbPromise;
        }

        if (!("indexedDB" in window)) {
            return Promise.reject(
                new Error(
                    "مرورگر از IndexedDB پشتیبانی نمی‌کند."
                )
            );
        }

        dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(
                DB_NAME,
                DB_VERSION
            );

            request.onupgradeneeded = function (event) {
                const db = event.target.result;

                /* -------------------------------
                   Subjects
                   ------------------------------- */

                if (!db.objectStoreNames.contains(STORES.SUBJECTS)) {
                    const subjectsStore = db.createObjectStore(
                        STORES.SUBJECTS,
                        {
                            keyPath: "id"
                        }
                    );

                    subjectsStore.createIndex(
                        "name",
                        "name",
                        { unique: false }
                    );

                    subjectsStore.createIndex(
                        "isSample",
                        "isSample",
                        { unique: false }
                    );
                }

                /* -------------------------------
                   Tasks
                   ------------------------------- */

                if (!db.objectStoreNames.contains(STORES.TASKS)) {
                    const tasksStore = db.createObjectStore(
                        STORES.TASKS,
                        {
                            keyPath: "id"
                        }
                    );

                    tasksStore.createIndex(
                        "subjectId",
                        "subjectId",
                        { unique: false }
                    );

                    tasksStore.createIndex(
                        "dueDate",
                        "dueDate",
                        { unique: false }
                    );

                    tasksStore.createIndex(
                        "status",
                        "status",
                        { unique: false }
                    );

                    tasksStore.createIndex(
                        "priority",
                        "priority",
                        { unique: false }
                    );

                    tasksStore.createIndex(
                        "isSample",
                        "isSample",
                        { unique: false }
                    );
                }

                /* -------------------------------
                   Classes
                   ------------------------------- */

                if (!db.objectStoreNames.contains(STORES.CLASSES)) {
                    const classesStore = db.createObjectStore(
                        STORES.CLASSES,
                        {
                            keyPath: "id"
                        }
                    );

                    classesStore.createIndex(
                        "dayOfWeek",
                        "dayOfWeek",
                        { unique: false }
                    );

                    classesStore.createIndex(
                        "subjectId",
                        "subjectId",
                        { unique: false }
                    );

                    classesStore.createIndex(
                        "isSample",
                        "isSample",
                        { unique: false }
                    );
                }

                /* -------------------------------
                   Exams
                   ------------------------------- */

                if (!db.objectStoreNames.contains(STORES.EXAMS)) {
                    const examsStore = db.createObjectStore(
                        STORES.EXAMS,
                        {
                            keyPath: "id"
                        }
                    );

                    examsStore.createIndex(
                        "date",
                        "date",
                        { unique: false }
                    );

                    examsStore.createIndex(
                        "subjectId",
                        "subjectId",
                        { unique: false }
                    );

                    examsStore.createIndex(
                        "isSample",
                        "isSample",
                        { unique: false }
                    );
                }

                /* -------------------------------
                   Study Sessions
                   ------------------------------- */

                if (
                    !db.objectStoreNames.contains(
                        STORES.STUDY_SESSIONS
                    )
                ) {
                    const studyStore = db.createObjectStore(
                        STORES.STUDY_SESSIONS,
                        {
                            keyPath: "id"
                        }
                    );

                    studyStore.createIndex(
                        "subjectId",
                        "subjectId",
                        { unique: false }
                    );

                    studyStore.createIndex(
                        "date",
                        "date",
                        { unique: false }
                    );

                    studyStore.createIndex(
                        "isSample",
                        "isSample",
                        { unique: false }
                    );
                }
            };

            request.onsuccess = function (event) {
                const db = event.target.result;

                db.onversionchange = function () {
                    db.close();
                };

                resolve(db);
            };

            request.onerror = function () {
                dbPromise = null;

                reject(
                    request.error ||
                        new Error(
                            "باز کردن پایگاه داده ناموفق بود."
                        )
                );
            };

            request.onblocked = function () {
                console.warn(
                    "پایگاه داده توسط یک پنجره دیگر باز است."
                );
            };
        });

        return dbPromise;
    }

    /* =====================================================
       تراکنش IndexedDB
       ===================================================== */

    function transaction(
        storeName,
        mode = "readonly"
    ) {
        return openDatabase().then((db) => {
            const tx = db.transaction(
                storeName,
                mode
            );

            return {
                db,
                tx,
                store: tx.objectStore(storeName)
            };
        });
    }

    /* =====================================================
       CRUD عمومی
       ===================================================== */

    async function add(
        storeName,
        data
    ) {
        if (!data || typeof data !== "object") {
            throw new Error("داده نامعتبر است.");
        }

        const record = clone(data);

        if (!record.id) {
            record.id = createId(
                storeName.slice(0, -1)
            );
        }

        const currentTime = nowISO();

        if (!record.createdAt) {
            record.createdAt = currentTime;
        }

        record.updatedAt = currentTime;

        if (typeof record.isSample !== "boolean") {
            record.isSample = false;
        }

        return transaction(
            storeName,
            "readwrite"
        ).then(({ store, tx }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.add(record);

                    request.onsuccess = function () {
                        tx.oncomplete = function () {
                            resolve(clone(record));
                        };
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "ذخیره اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function put(
        storeName,
        data
    ) {
        if (!data || typeof data !== "object") {
            throw new Error("داده نامعتبر است.");
        }

        const record = clone(data);

        if (!record.id) {
            record.id = createId(
                storeName.slice(0, -1)
            );
        }

        if (!record.createdAt) {
            record.createdAt = nowISO();
        }

        record.updatedAt = nowISO();

        if (typeof record.isSample !== "boolean") {
            record.isSample = false;
        }

        return transaction(
            storeName,
            "readwrite"
        ).then(({ store, tx }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.put(record);

                    request.onsuccess = function () {
                        tx.oncomplete = function () {
                            resolve(clone(record));
                        };
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "به‌روزرسانی اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function get(
        storeName,
        id
    ) {
        if (!id) {
            return null;
        }

        return transaction(
            storeName,
            "readonly"
        ).then(({ store }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.get(id);

                    request.onsuccess = function () {
                        resolve(
                            request.result
                                ? clone(
                                      request.result
                                  )
                                : null
                        );
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "دریافت اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function getAll(
        storeName
    ) {
        return transaction(
            storeName,
            "readonly"
        ).then(({ store }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.getAll();

                    request.onsuccess = function () {
                        resolve(
                            (request.result || []).map(
                                (item) =>
                                    clone(item)
                            )
                        );
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "دریافت اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function remove(
        storeName,
        id
    ) {
        if (!id) {
            return false;
        }

        return transaction(
            storeName,
            "readwrite"
        ).then(({ store, tx }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.delete(id);

                    request.onsuccess = function () {
                        tx.oncomplete = function () {
                            resolve(true);
                        };
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "حذف اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function clear(
        storeName
    ) {
        return transaction(
            storeName,
            "readwrite"
        ).then(({ store, tx }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.clear();

                    request.onsuccess = function () {
                        tx.oncomplete = function () {
                            resolve(true);
                        };
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "پاک کردن اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    async function count(
        storeName
    ) {
        return transaction(
            storeName,
            "readonly"
        ).then(({ store }) => {
            return new Promise(
                (resolve, reject) => {
                    const request =
                        store.count();

                    request.onsuccess = function () {
                        resolve(
                            request.result || 0
                        );
                    };

                    request.onerror = function () {
                        reject(
                            request.error ||
                                new Error(
                                    "شمارش اطلاعات ناموفق بود."
                                )
                        );
                    };
                }
            );
        });
    }

    /* =====================================================
       دریافت اطلاعات بر اساس Index
       ===================================================== */

    async function getByIndex(
        storeName,
        indexName,
        value
    ) {
        return transaction(
            storeName,
            "readonly"
        ).then(({ store }) => {
            return new Promise(
                (resolve, reject) => {
                    let index;

                    try {
                        index =
                            store.index(
                                indexName
                            );
                    } catch (error) {
                        reject(error);
                        return;
                    }

                    const request =
                        index.getAll(value);

                    request.onsuccess =
                        function () {
                            resolve(
                                (
                                    request.result ||
                                    []
                                ).map((item) =>
                                    clone(item)
                                )
                            );
                        };

                    request.onerror =
                        function () {
                            reject(
                                request.error ||
                                    new Error(
                                        "دریافت اطلاعات ناموفق بود."
                                    )
                            );
                        };
                }
            );
        });
    }

    /* =====================================================
       مرتب‌سازی بر اساس زمان
       ===================================================== */

    function sortByUpdatedAt(items) {
        return [...items].sort(
            (a, b) =>
                String(
                    b.updatedAt || ""
                ).localeCompare(
                    String(
                        a.updatedAt || ""
                    )
                )
        );
    }

    /* =====================================================
       Subjects
       ===================================================== */

    const subjects = {
        async getAll() {
            const items = await getAll(
                STORES.SUBJECTS
            );

            return sortByUpdatedAt(items);
        },

        async get(id) {
            return get(
                STORES.SUBJECTS,
                id
            );
        },

        async add(data) {
            return add(
                STORES.SUBJECTS,
                data
            );
        },

        async update(data) {
            return put(
                STORES.SUBJECTS,
                data
            );
        },

        async remove(id) {
            return remove(
                STORES.SUBJECTS,
                id
            );
        },

        async clear() {
            return clear(
                STORES.SUBJECTS
            );
        }
    };

    /* =====================================================
       Tasks
       ===================================================== */

    const tasks = {
        async getAll() {
            const items = await getAll(
                STORES.TASKS
            );

            return sortByUpdatedAt(items);
        },

        async get(id) {
            return get(
                STORES.TASKS,
                id
            );
        },

        async add(data) {
            return add(
                STORES.TASKS,
                data
            );
        },

        async update(data) {
            return put(
                STORES.TASKS,
                data
            );
        },

        async remove(id) {
            return remove(
                STORES.TASKS,
                id
            );
        },

        async clear() {
            return clear(
                STORES.TASKS
            );
        },

        async bySubject(subjectId) {
            return getByIndex(
                STORES.TASKS,
                "subjectId",
                subjectId
            );
        },

        async byStatus(status) {
            return getByIndex(
                STORES.TASKS,
                "status",
                status
            );
        },

        async byPriority(priority) {
            return getByIndex(
                STORES.TASKS,
                "priority",
                priority
            );
        }
    };

    /* =====================================================
       Classes
       ===================================================== */

    const classes = {
        async getAll() {
            const items = await getAll(
                STORES.CLASSES
            );

            return sortByUpdatedAt(items);
        },

        async get(id) {
            return get(
                STORES.CLASSES,
                id
            );
        },

        async add(data) {
            return add(
                STORES.CLASSES,
                data
            );
        },

        async update(data) {
            return put(
                STORES.CLASSES,
                data
            );
        },

        async remove(id) {
            return remove(
                STORES.CLASSES,
                id
            );
        },

        async clear() {
            return clear(
                STORES.CLASSES
            );
        },

        async byDay(dayOfWeek) {
            return getByIndex(
                STORES.CLASSES,
                "dayOfWeek",
                dayOfWeek
            );
        },

        async bySubject(subjectId) {
            return getByIndex(
                STORES.CLASSES,
                "subjectId",
                subjectId
            );
        }
    };

    /* =====================================================
       Exams
       ===================================================== */

    const exams = {
        async getAll() {
            const items = await getAll(
                STORES.EXAMS
            );

            return sortByUpdatedAt(items);
        },

        async get(id) {
            return get(
                STORES.EXAMS,
                id
            );
        },

        async add(data) {
            return add(
                STORES.EXAMS,
                data
            );
        },

        async update(data) {
            return put(
                STORES.EXAMS,
                data
            );
        },

        async remove(id) {
            return remove(
                STORES.EXAMS,
                id
            );
        },

        async clear() {
            return clear(
                STORES.EXAMS
            );
        },

        async bySubject(subjectId) {
            return getByIndex(
                STORES.EXAMS,
                "subjectId",
                subjectId
            );
        }
    };

    /* =====================================================
       Study Sessions
       ===================================================== */

    const studySessions = {
        async getAll() {
            const items = await getAll(
                STORES.STUDY_SESSIONS
            );

            return sortByUpdatedAt(items);
        },

        async get(id) {
            return get(
                STORES.STUDY_SESSIONS,
                id
            );
        },

        async add(data) {
            return add(
                STORES.STUDY_SESSIONS,
                data
            );
        },

        async update(data) {
            return put(
                STORES.STUDY_SESSIONS,
                data
            );
        },

        async remove(id) {
            return remove(
                STORES.STUDY_SESSIONS,
                id
            );
        },

        async clear() {
            return clear(
                STORES.STUDY_SESSIONS
            );
        },

        async bySubject(subjectId) {
            return getByIndex(
                STORES.STUDY_SESSIONS,
                "subjectId",
                subjectId
            );
        },

        async byDate(date) {
            return getByIndex(
                STORES.STUDY_SESSIONS,
                "date",
                date
            );
        }
    };

    /* =====================================================
       حذف داده‌های نمونه
       ===================================================== */

    async function removeSampleData() {
        const storeNames = Object.values(
            STORES
        );

        for (const storeName of storeNames) {
            const items = await getAll(
                storeName
            );

            for (const item of items) {
                if (item.isSample === true) {
                    await remove(
                        storeName,
                        item.id
                    );
                }
            }
        }

        const settings = getSettings();

        saveSettings({
            ...settings,
            sampleDataLoaded: false
        });

        return true;
    }

    /* =====================================================
       بررسی ساختار فایل Import
       ===================================================== */

    function validateImportData(data) {
        if (!isObject(data)) {
            return {
                valid: false,
                message:
                    "ساختار فایل پشتیبان معتبر نیست."
            };
        }

        if (
            Number(data.schemaVersion) !==
            SCHEMA_VERSION
        ) {
            return {
                valid: false,
                message:
                    "نسخه فایل پشتیبان با نسخه فعلی برنامه سازگار نیست."
            };
        }

        const requiredArrays = [
            "subjects",
            "tasks",
            "classes",
            "exams",
            "studySessions"
        ];

        for (const key of requiredArrays) {
            if (!isValidArray(data[key])) {
                return {
                    valid: false,
                    message:
                        `بخش ${key} در فایل پشتیبان معتبر نیست.`
                };
            }
        }

        if (
            data.profile !== undefined &&
            !isObject(data.profile)
        ) {
            return {
                valid: false,
                message:
                    "اطلاعات پروفایل معتبر نیست."
            };
        }

        if (
            data.settings !== undefined &&
            !isObject(data.settings)
        ) {
            return {
                valid: false,
                message:
                    "تنظیمات معتبر نیست."
            };
        }

        return {
            valid: true,
            message: "فایل معتبر است."
        };
    }

    /* =====================================================
       Export
       ===================================================== */

    async function exportAll() {
        const data = {
            schemaVersion: SCHEMA_VERSION,
            exportedAt: nowISO(),

            profile: getProfile(),
            settings: getSettings(),

            subjects:
                await subjects.getAll(),

            tasks:
                await tasks.getAll(),

            classes:
                await classes.getAll(),

            exams:
                await exams.getAll(),

            studySessions:
                await studySessions.getAll()
        };

        return data;
    }

    /* =====================================================
       Import
       ===================================================== */

    async function importAll(data) {
        const validation =
            validateImportData(data);

        if (!validation.valid) {
            throw new Error(
                validation.message
            );
        }

        /*
         * ابتدا همه داده‌ها بررسی شده‌اند.
         * سپس اطلاعات قبلی پاک می‌شوند.
         */

        const storeNames = Object.values(
            STORES
        );

        for (const storeName of storeNames) {
            await clear(storeName);
        }

        /* پروفایل */

        if (data.profile) {
            saveProfile(data.profile);
        } else {
            clearProfile();
        }

        /* تنظیمات */

        if (data.settings) {
            saveSettings(data.settings);
        } else {
            clearSettings();
        }

        /* Subjects */

        for (const item of data.subjects) {
            await put(
                STORES.SUBJECTS,
                item
            );
        }

        /* Tasks */

        for (const item of data.tasks) {
            await put(
                STORES.TASKS,
                item
            );
        }

        /* Classes */

        for (const item of data.classes) {
            await put(
                STORES.CLASSES,
                item
            );
        }

        /* Exams */

        for (const item of data.exams) {
            await put(
                STORES.EXAMS,
                item
            );
        }

        /* Study Sessions */

        for (
            const item of data.studySessions
        ) {
            await put(
                STORES.STUDY_SESSIONS,
                item
            );
        }

        return {
            success: true,
            subjects: data.subjects.length,
            tasks: data.tasks.length,
            classes: data.classes.length,
            exams: data.exams.length,
            studySessions:
                data.studySessions.length
        };
    }

    /* =====================================================
       پاک کردن کامل اطلاعات
       ===================================================== */

    async function clearAll() {
        const storeNames = Object.values(
            STORES
        );

        for (const storeName of storeNames) {
            await clear(storeName);
        }

        clearProfile();
        clearSettings();

        return true;
    }

    /* =====================================================
       شمارش کلی اطلاعات
       ===================================================== */

    async function getCounts() {
        return {
            subjects: await count(
                STORES.SUBJECTS
            ),

            tasks: await count(
                STORES.TASKS
            ),

            classes: await count(
                STORES.CLASSES
            ),

            exams: await count(
                STORES.EXAMS
            ),

            studySessions:
                await count(
                    STORES.STUDY_SESSIONS
                )
        };
    }

    /* =====================================================
       آماده‌سازی اولیه
       ===================================================== */

    async function init() {
        await openDatabase();

        /*
         * اگر پروفایل یا تنظیمات وجود نداشته باشند،
         * مقدار پیش‌فرض ایجاد می‌شود.
         */

        if (
            localStorage.getItem(
                STORAGE_KEYS.PROFILE
            ) === null
        ) {
            saveProfile(
                DEFAULT_PROFILE
            );
        }

        if (
            localStorage.getItem(
                STORAGE_KEYS.SETTINGS
            ) === null
        ) {
            saveSettings(
                DEFAULT_SETTINGS
            );
        }

        return true;
    }

    /* =====================================================
       API عمومی برنامه
       ===================================================== */

    window.StudentYarDB = {
        /* نسخه */
        DB_NAME,
        DB_VERSION,
        SCHEMA_VERSION,

        /* نام Storeها */
        STORES,

        /* شروع پایگاه داده */
        init,
        openDatabase,

        /* ابزارهای عمومی */
        createId,
        nowISO,

        /* پروفایل */
        getProfile,
        saveProfile,
        clearProfile,

        /* تنظیمات */
        getSettings,
        saveSettings,
        clearSettings,

        /* CRUD عمومی */
        add,
        put,
        get,
        getAll,
        remove,
        clear,
        count,
        getByIndex,

        /* موجودیت‌ها */
        subjects,
        tasks,
        classes,
        exams,
        studySessions,

        /* داده نمونه */
        removeSampleData,

        /* پشتیبان */
        exportAll,
        importAll,
        validateImportData,

        /* پاک کردن کامل */
        clearAll,

        /* شمارش */
        getCounts
    };

    /* =====================================================
       پایان database.js
       ===================================================== */

})();
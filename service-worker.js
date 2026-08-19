/* =========================================================
   یار دانش‌آموز - Service Worker
   فایل: service-worker.js

   مسئول:
   - نصب PWA
   - کش فایل‌های اصلی
   - اجرای برنامه در حالت آفلاین
   - به‌روزرسانی کش نسخه‌ای
   ========================================================= */

"use strict";


/* =========================================================
   تنظیمات
   ========================================================= */

const CACHE_NAME = "student-yar-v1";

const APP_SHELL = [
    "./",
    "./index.html",

    "./css/style.css",
    "./css/responsive.css",

    "./js/database.js",
    "./js/app.js",
    "./js/tasks.js",
    "./js/subjects.js",
    "./js/schedule.js",
    "./js/study.js",
    "./js/reports.js",

    "./manifest.json"
];


/* =========================================================
   نصب Service Worker
   ========================================================= */

self.addEventListener(
    "install",
    event => {
        event.waitUntil(
            caches
                .open(CACHE_NAME)
                .then(cache => {
                    return cache.addAll(
                        APP_SHELL
                    );
                })
                .then(() => {
                    return self.skipWaiting();
                })
                .catch(error => {
                    console.error(
                        "StudentYar SW: install error",
                        error
                    );
                })
        );
    }
);


/* =========================================================
   فعال‌سازی
   ========================================================= */

self.addEventListener(
    "activate",
    event => {
        event.waitUntil(
            caches
                .keys()
                .then(cacheNames => {
                    return Promise.all(
                        cacheNames
                            .filter(
                                cacheName =>
                                    cacheName !==
                                    CACHE_NAME
                            )
                            .map(
                                cacheName =>
                                    caches.delete(
                                        cacheName
                                    )
                            )
                    );
                })
                .then(() => {
                    return self.clients.claim();
                })
        );
    }
);


/* =========================================================
   دریافت درخواست‌ها
   ========================================================= */

self.addEventListener(
    "fetch",
    event => {
        const request =
            event.request;

        /*
         * فقط درخواست‌های GET را مدیریت می‌کنیم.
         */
        if (
            request.method !== "GET"
        ) {
            return;
        }

        /*
         * برای درخواست‌های غیر HTTP
         * کاری انجام نمی‌دهیم.
         */
        if (
            !request.url.startsWith(
                "http"
            )
        ) {
            return;
        }

        event.respondWith(
            caches.match(request)
                .then(cachedResponse => {

                    /*
                     * اگر فایل در کش موجود باشد،
                     * همان نسخه را برمی‌گردانیم.
                     */
                    if (cachedResponse) {
                        return cachedResponse;
                    }

                    /*
                     * اگر در کش نبود،
                     * از شبکه دریافت می‌کنیم.
                     */
                    return fetch(request)
                        .then(networkResponse => {

                            /*
                             * پاسخ نامعتبر را ذخیره نمی‌کنیم.
                             */
                            if (
                                !networkResponse ||
                                networkResponse.status !== 200 ||
                                networkResponse.type ===
                                    "opaque"
                            ) {
                                return networkResponse;
                            }

                            /*
                             * یک نسخه از پاسخ برای کش.
                             */
                            const responseClone =
                                networkResponse.clone();

                            caches
                                .open(CACHE_NAME)
                                .then(cache => {
                                    cache.put(
                                        request,
                                        responseClone
                                    );
                                });

                            return networkResponse;
                        })
                        .catch(() => {
                            /*
                             * اگر شبکه قطع بود و
                             * فایل در کش هم نبود،
                             * برای درخواست HTML صفحه اصلی
                             * را برمی‌گردانیم.
                             */
                            if (
                                request.mode ===
                                "navigate"
                            ) {
                                return caches.match(
                                    "./index.html"
                                );
                            }

                            return new Response(
                                "",
                                {
                                    status: 503,
                                    statusText:
                                        "Offline"
                                }
                            );
                        });
                })
        );
    }
);


/* =========================================================
   پیام‌های Service Worker
   ========================================================= */

self.addEventListener(
    "message",
    event => {
        if (!event.data) {
            return;
        }

        if (
            event.data.type ===
            "SKIP_WAITING"
        ) {
            self.skipWaiting();
        }
    }
);
gsap.registerPlugin(ScrollTrigger);

document.addEventListener("DOMContentLoaded", function () {

    // Функция настройки индикаторов карусели
    function setupCarousel(carouselId, indicatorsId) {

        const carousel = document.getElementById(carouselId);
        const indicatorsContainer = document.getElementById(indicatorsId);

        if (!carousel || !indicatorsContainer) return;

        const indicators = Array.from(
            indicatorsContainer.querySelectorAll(".works__indicator")
        );

        if (indicators.length === 0) return;

        function updateIndicators() {

            const isSecondCarousel = carouselId === "carousel2";
            const isMobile = window.innerWidth <= 1000;
            const isSmallScreen = window.innerWidth <= 768;

            // Количество индикаторов для каждой карусели
            const visibleCount = isSecondCarousel
                ? (isMobile ? indicators.length : 2)
                : (isSmallScreen ? 3 : 2);

            indicators.forEach((indicator, index) => {
                indicator.style.display =
                    index < visibleCount ? "" : "none";
            });

            const maxScroll = carousel.scrollWidth - carousel.clientWidth;

            if (maxScroll <= 0) {
                indicators.forEach((indicator, index) => {
                    indicator.classList.toggle(
                        "works__indicator--active",
                        index === 0
                    );
                });
                return;
            }

            const progress = carousel.scrollLeft / maxScroll;

            const activeIndex = Math.round(
                progress * (visibleCount - 1)
            );

            indicators.forEach((indicator, index) => {
                indicator.classList.toggle(
                    "works__indicator--active",
                    index === activeIndex
                );
            });
        }

        carousel.addEventListener("scroll", updateIndicators, {
            passive: true
        });

        window.addEventListener("resize", updateIndicators);

        updateIndicators();
    }


    // Первая карусель
    setupCarousel("carousel", "indicators1");

    // Вторая карусель
    setupCarousel("carousel2", "indicators2");


    // УВЕЛИЧЕНИЕ ИЗОБРАЖЕНИЙ

    const lightbox = document.getElementById("lightbox");
    const lightboxFrame = document.getElementById("lightboxFrame");
    const lightboxImage = document.getElementById("lightboxImage");
    const lightboxClose = document.getElementById("lightboxClose");

    const workItems = document.querySelectorAll(
        ".works__item, .works__item-rect, .works__bottom-img"
    );

    workItems.forEach(function (item) {
        item.addEventListener("click", function () {

            const img = item.matches("img")
                ? item
                : item.querySelector("img");

            if (!img) return;

            lightboxFrame.classList.toggle(
                "lightbox__frame--no-border",
                item.classList.contains("works__bottom-img")
            );

            lightboxImage.onload = function () {

                const maxWidth = window.innerWidth * 0.9;
                const maxHeight = window.innerHeight * 0.85;

                const scale = Math.min(
                    maxWidth / lightboxImage.naturalWidth,
                    maxHeight / lightboxImage.naturalHeight
                );

                lightboxFrame.style.width =
                    lightboxImage.naturalWidth * scale + "px";

                lightboxFrame.style.height =
                    lightboxImage.naturalHeight * scale + "px";
            };

            lightboxImage.src = img.src;

            if (lightboxImage.complete && lightboxImage.naturalWidth) {
                lightboxImage.onload();
            }

            lightbox.classList.add("active");
            document.body.style.overflow = "hidden";
        });
    });


    // Закрытие по крестику
    lightboxClose.addEventListener("click", closeLightbox);

    // Закрытие по нажатию вне изображения
    lightbox.addEventListener("click", function (event) {
        if (event.target === lightbox) {
            closeLightbox();
        }
    });

    // Закрытие клавишей Escape
    document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
            closeLightbox();
        }
    });

    // Функция закрытия
    function closeLightbox() {
        lightbox.classList.remove("active");
        lightboxFrame.classList.remove("lightbox__frame--no-border");
        lightboxImage.src = "";
        document.body.style.overflow = "";
    }

});


// Анимация заголовка «Обо мне»
gsap.from(".main__title", {
    scrollTrigger: {
        trigger: ".main__title",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 40,
    duration: 1.2,
    ease: "power2.out"
});

// Анимация текста «Обо мне»
gsap.from(".main__text", {
    scrollTrigger: {
        trigger: ".main__text",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 40,
    duration: 1.2,
    delay: 0.2,
    ease: "power2.out"
});

// Анимация заголовка «Мои работы»
gsap.from(".works__title", {
    scrollTrigger: {
        trigger: ".works__title",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 40,
    duration: 1.2,
    ease: "power2.out"
});

// Анимация карточек первой карусели
gsap.from("#carousel .works__item", {
    scrollTrigger: {
        trigger: "#carousel",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 35,
    duration: 0.8,
    stagger: 0.2,
    ease: "power2.out"
});

// Анимация работ с бабочками
gsap.from(".works__bottom-img", {
    scrollTrigger: {
        trigger: ".works__bottom",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 40,
    duration: 1,
    stagger: 0.3,
    ease: "power2.out"
});

// Анимация карточек второй карусели
gsap.from("#carousel2 .works__item-rect", {
    scrollTrigger: {
        trigger: "#carousel2",
        start: "top 85%",
        toggleActions: "play none none none"
    },
    opacity: 0,
    y: 40,
    duration: 0.8,
    stagger: 0.2,
    ease: "power2.out"
});


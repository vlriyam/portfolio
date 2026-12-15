const fs = require('fs');
const path = require('path');
const Color = require('color');
const ColorContrastChecker = require('color-contrast-checker');
const { JSDOM } = require('jsdom');
const { calcAPCA } = require('apca-w3');

async function checkContrast(html, file, report, isUrl) {
    const linkTags = html.match(/<link\b[^>]*>/gi) || [];
    const cssFiles = [];

    // Загружаем внешние CSS-файлы.
    for (const tag of linkTags) {
        if (!/rel=["'][^"']*stylesheet[^"']*["']/i.test(tag)) {
            continue;
        }

        const href = tag.match(/href=["']([^"']+)["']/i);
        if (!href) continue;

        if (isUrl) {
            try {
                const cssUrl = new URL(href[1], file).href;
                const response = await fetch(cssUrl);

                if (response.ok) {
                    cssFiles.push(await response.text());
                }
            } catch (error) {
                console.warn(
                    `Не удалось загрузить CSS ${href[1]}: ${error.message}`
                );
            }
        } else {
            const cssPath = path.resolve(
                path.dirname(file),
                href[1]
            );

            if (fs.existsSync(cssPath)) {
                cssFiles.push(fs.readFileSync(cssPath, 'utf8'));
            }
        }
    }

    // Добавляем CSS из тегов style.
    const inlineStyles = [
        ...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)
    ].map(match => match[1]);

    const allCSS = [...cssFiles, ...inlineStyles].join('\n');

    const dom = new JSDOM(html, {
        url: isUrl ? file : 'https://local-audit.invalid/'
    });

    try {
        const document = dom.window.document;

        const styleElement = document.createElement('style');
        styleElement.textContent = allCSS;
        document.head.appendChild(styleElement);

        const checker = new ColorContrastChecker();

        let checkedPairs = 0;
        let failedAA = 0;
        let failedAAA = 0;
        let skipped = 0;

        const apcaValues = [];
        const checked = new Set();

        // Разрешаем CSS-переменные.
        function resolveVariables(value, element) {
            if (!value) return null;

            let result = value.trim();

            for (let i = 0; i < 20; i++) {
                const match = result.match(
                    /var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/
                );

                if (!match) break;

                let replacement = '';
                let current = element;

                while (current && !replacement) {
                    replacement = dom.window
                        .getComputedStyle(current)
                        .getPropertyValue(match[1])
                        .trim();

                    current = current.parentElement;
                }

                replacement = replacement || match[2];

                if (!replacement) return null;

                result = result.replace(match[0], replacement);
            }

            return result.includes('var(') ? null : result;
        }

        // Преобразуем цвет.
        function toColor(value, element) {
            const resolved = resolveVariables(value, element);

            if (!resolved) return null;

            try {
                return Color(resolved);
            } catch {
                return null;
            }
        }

        // Накладываем прозрачный цвет на фон.
        function blend(foreground, background) {
            const alpha = foreground.alpha();

            return Color.rgb(
                foreground.red() * alpha +
                    background.red() * (1 - alpha),

                foreground.green() * alpha +
                    background.green() * (1 - alpha),

                foreground.blue() * alpha +
                    background.blue() * (1 - alpha)
            );
        }

        // Ищем ближайший непрозрачный фон.
        function getBackground(element) {
            let current = element;
            let background = Color('#FFFFFF');

            const ancestors = [];

            while (current) {
                ancestors.push(current);
                current = current.parentElement;
            }

            for (const ancestor of ancestors.reverse()) {
                const styles = dom.window.getComputedStyle(ancestor);
                const value = styles.backgroundColor;

                if (
                    value &&
                    value !== 'transparent' &&
                    value !== 'rgba(0, 0, 0, 0)'
                ) {
                    try {
                        const color = Color(value);
                        background = blend(color, background);
                    } catch {
                        // Некорректный цвет пропускаем.
                    }
                }
            }

            return background;
        }

        // Проверяем элементы, содержащие собственный текст.
        const elements = [
            ...document.body.querySelectorAll('*')
        ];

        for (const element of elements) {
            const hasOwnText = [...element.childNodes].some(node =>
                node.nodeType === 3 &&
                node.textContent.trim().length > 0
            );

            if (!hasOwnText) continue;

            const styles = dom.window.getComputedStyle(element);

            if (
                styles.display === 'none' ||
                styles.visibility === 'hidden' ||
                Number(styles.opacity) === 0
            ) {
                continue;
            }

            const textColor = toColor(styles.color, element);
            const backgroundColor = getBackground(element);

            if (!textColor || !backgroundColor) {
                skipped++;
                continue;
            }

            const finalText = blend(textColor, backgroundColor);

            const textHex = finalText.hex().toUpperCase();
            const backgroundHex = backgroundColor.hex().toUpperCase();

            const pairKey = `${textHex}|${backgroundHex}`;

            if (checked.has(pairKey)) continue;
            checked.add(pairKey);

            checkedPairs++;

            const fontSize = parseFloat(styles.fontSize) || 16;
            const fontWeight = parseInt(styles.fontWeight, 10) || 400;

            // Крупный текст: от 24px или от 18.66px при жирном начертании.
            const isLargeText =
                fontSize >= 24 ||
                (fontSize >= 18.66 && fontWeight >= 700);

            const passesAA = checker.isLevelAA(
                textHex,
                backgroundHex,
                isLargeText ? 18 : 14
            );

            const passesAAA = checker.isLevelAAA(
                textHex,
                backgroundHex,
                isLargeText ? 18 : 14
            );

            if (!passesAA) failedAA++;
            if (!passesAAA) failedAAA++;

            if (!passesAA || !passesAAA) {
                console.log('\nПроблема контрастности:');
                console.log('Элемент:', element.tagName.toLowerCase());
                console.log('Класс:', element.className || 'нет');
                console.log('ID:', element.id || 'нет');
                console.log('Цвет текста:', textHex);
                console.log('Цвет фона:', backgroundHex);
                console.log('WCAG AA:', passesAA ? 'OK' : 'НЕ ПРОЙДЕН');
                console.log('WCAG AAA:', passesAAA ? 'OK' : 'НЕ ПРОЙДЕН');
            }

            // Дополнительная оценка APCA.
            try {
                const lc = calcAPCA(textHex, backgroundHex);

                apcaValues.push(
                    Number.isFinite(lc)
                        ? Number(lc).toFixed(1)
                        : 'n/a'
                );
            } catch {
                apcaValues.push('ошибка расчёта');
            }
        }

        let status;

        if (checkedPairs === 0) {
            status = 'Не удалось найти пары цветов для проверки';
        } else {
            status =
                `Проверено уникальных пар: ${checkedPairs}; ` +
                `AA: ${failedAA === 0 ? 'OK' : `не пройдено: ${failedAA}`}; ` +
                `AAA: ${failedAAA === 0 ? 'OK' : `не пройдено: ${failedAAA}`}; ` +
                `APCA Lc: ${apcaValues.join(', ')}; ` +
                `Пропущено элементов: ${skipped}`;
        }

        report.accessibility.push({
            file,
            name: 'Контрастность текста и фона (WCAG + APCA)',
            status
        });
    } finally {
        dom.window.close();
    }
}

module.exports = checkContrast;
const fs = require('fs');
const path = require('path');

const input = process.argv[2] || '.';
const isUrl = /^https?:\/\//i.test(input);
const folder = input;

const report = {
    seo: [],
    accessibility: [],
    performance: [],
    security: []
};

console.log('\n=== АУДИТ САЙТА ===');
console.log('Папка для проверки:', folder);

async function getHtmlFromUrl(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Ошибка загрузки сайта: ${response.status}`);
    }

    return await response.text();
}

(async () => {

function findHtmlFiles(directory) {
    let htmlFiles = [];

    const items = fs.readdirSync(directory, {
        withFileTypes: true
    });

    for (const item of items) {
        const fullPath = path.join(directory, item.name);

        if (item.isDirectory()) {
            if (
                item.name !== 'node_modules' &&
                item.name !== '.git' &&
                item.name !== '.venv'
            ) {
                htmlFiles = htmlFiles.concat(
                    findHtmlFiles(fullPath)
                );
            }
        } else if (item.isFile() && item.name.endsWith('.html')) {
            htmlFiles.push(fullPath);
        }
    }

    return htmlFiles;
}

const htmlFiles = isUrl
    ? [input]
    : findHtmlFiles(folder).filter(
        file => path.basename(file) !== 'favicon.html'
    );

console.log('\nНайдено HTML-файлов:', htmlFiles.length);

function checkSEO(html, file) {
    const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const description = html.match(
        /<meta\s+name=["']description["'][^>]*content=["']([^"']*)["']/i
    );
    const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
    const images = html.match(/<img\b[^>]*>/gi) || [];
    const imagesWithoutAlt = images.filter(
        img => !/\balt\s*=/i.test(img)
    );

    const checks = [
        {
            name: 'Title',
            passed: Boolean(title && title[1].trim())
        },
        {
            name: 'Meta description',
            passed: Boolean(description && description[1].trim())
        },
        {
            name: 'H1',
            passed: Boolean(h1 && h1[1].trim())
        },
        {
            name: 'Alt у изображений',
            passed: imagesWithoutAlt.length === 0
        },
        {
            name: 'Open Graph',
            passed: /property=["']og:title["']/i.test(html) &&
                    /property=["']og:description["']/i.test(html) &&
                    /property=["']og:image["']/i.test(html)
        }
    ];

    for (const check of checks) {
        report.seo.push({
            file,
            name: check.name,
            status: check.passed ? 'OK' : 'Ошибка'
        });
    }
}

function checkAccessibility(html, file) {
    const lang = /<html\b[^>]*\blang=["'][^"']+["']/i.test(html);

    const interactiveElements = html.match(
        /<(button|a|input|select|textarea)\b[^>]*>/gi
    ) || [];

    const elementsWithoutLabel = interactiveElements.filter(element => {
        const hasAriaLabel = /\baria-label\s*=\s*["'][^"']+["']/i.test(element);
        const hasAriaLabelledby = /\baria-labelledby\s*=\s*["'][^"']+["']/i.test(element);
        const hasTitle = /\btitle\s*=\s*["'][^"']+["']/i.test(element);

        const isButton = /^<button\b/i.test(element);
        const isInput = /^<input\b/i.test(element);

        return (isButton || isInput) &&
            !hasAriaLabel &&
            !hasAriaLabelledby &&
            !hasTitle;
    });
    
    
    const headingLevels = [...html.matchAll(/<h([1-6])\b/gi)]
        .map(match => Number(match[1]));

    let correctHeadingOrder = true;

    for (let i = 1; i < headingLevels.length; i++) {
        if (headingLevels[i] > headingLevels[i - 1] + 1) {
            correctHeadingOrder = false;
            break;
        }
    }

    report.accessibility.push(
        {
            file,
            name: 'Язык страницы',
            status: lang ? 'OK' : 'Ошибка'
        },
        {
            file,
            name: 'Подписи интерактивных элементов',
            status: elementsWithoutLabel.length === 0 ? 'OK' : 'Ошибка'
        },
        {
            file,
            name: 'Порядок заголовков',
            status: correctHeadingOrder ? 'OK' : 'Ошибка'
        }
    );
}

function checkPerformance(html, file) {
    const fileSize = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(2);

    const cssFiles = html.match(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi) || [];
    const jsFiles = html.match(/<script\b[^>]*src=["'][^"']+["'][^>]*>/gi) || [];
    const images = html.match(/<img\b[^>]*src=["'][^"']+["'][^>]*>/gi) || [];

    const requestCount = cssFiles.length + jsFiles.length + images.length;

    report.performance.push(
        {
            file,
            name: 'Размер HTML-файла',
            status: `${fileSize} KB`
        },
        {
            file,
            name: 'Количество подключённых ресурсов',
            status: requestCount
        }
    );
}

async function checkContrast(html, file) {
    const linkTags = html.match(/<link\b[^>]*>/gi) || [];
    const cssFiles = [];

    for (const tag of linkTags) {
        if (!/rel=["']stylesheet["']/i.test(tag)) continue;

        const href = tag.match(/href=["']([^"']+)["']/i);

        if (!href) continue;

        if (isUrl) {
            const cssUrl = new URL(href[1], file).href;
            const response = await fetch(cssUrl);

            if (response.ok) {
                cssFiles.push(await response.text());
            }
        } else {
            const cssPath = path.resolve(path.dirname(file), href[1]);

            if (fs.existsSync(cssPath)) {
                cssFiles.push(fs.readFileSync(cssPath, 'utf-8'));
            }
        }
    }

    const variables = {};
    let checkedPairs = 0;
    let lowContrastPairs = 0;

    function getColorValue(value) {
        if (!value) return null;

        let color = value.trim();

        const variable = color.match(/^var\(\s*(--[\w-]+)\s*\)$/);

        if (variable) {
            color = variables[variable[1]];

            if (!color) return null;
        }

        if (/^#[0-9a-f]{3}$/i.test(color)) {
            color = '#' + [...color.slice(1)]
                .map(char => char + char)
                .join('');
        }

        if (/^#[0-9a-f]{6}$/i.test(color)) {
            return [
                parseInt(color.slice(1, 3), 16),
                parseInt(color.slice(3, 5), 16),
                parseInt(color.slice(5, 7), 16)
            ];
        }

        const rgb = color.match(
            /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i
        );

        if (rgb) {
            return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
        }

        return null;
    }

    function getLuminance(color) {
        const channels = color.map(value => {
            value /= 255;

            return value <= 0.04045
                ? value / 12.92
                : ((value + 0.055) / 1.055) ** 2.4;
        });

        return 0.2126 * channels[0] +
               0.7152 * channels[1] +
               0.0722 * channels[2];
    }

    for (const css of cssFiles) {
        const cleanCSS = css.replace(/\/\*[\s\S]*?\*\//g, '');

        const variableMatches = cleanCSS.matchAll(
            /(--[\w-]+)\s*:\s*([^;]+);/g
        );

        for (const match of variableMatches) {
            variables[match[1]] = match[2].trim();
        }
    }

    for (const css of cssFiles) {
        const cleanCSS = css.replace(/\/\*[\s\S]*?\*\//g, '');
        const rules = cleanCSS.match(/[^{}]+\{[^{}]*\}/g) || [];

        for (const rule of rules) {
            const colorMatch = rule.match(
                /(?:^|;)\s*color\s*:\s*([^;{}]+)/i
            );

            const backgroundMatch = rule.match(
                /(?:^|;)\s*background-color\s*:\s*([^;{}]+)/i
            );

            if (!colorMatch || !backgroundMatch) continue;

            const textColor = getColorValue(colorMatch[1]);
            const backgroundColor = getColorValue(backgroundMatch[1]);

            if (!textColor || !backgroundColor) continue;

            const textLuminance = getLuminance(textColor);
            const backgroundLuminance = getLuminance(backgroundColor);

            const lighter = Math.max(textLuminance, backgroundLuminance);
            const darker = Math.min(textLuminance, backgroundLuminance);

            const contrast = (lighter + 0.05) / (darker + 0.05);

            checkedPairs++;

            if (contrast < 4.5) {
                lowContrastPairs++;
            }
        }
    }

    let status;

    if (checkedPairs === 0) {
        status = 'Не удалось найти пары цветов для проверки';
    } else if (lowContrastPairs > 0) {
        status = `Низкий контраст: ${lowContrastPairs} из ${checkedPairs} пар`;
    } else {
        status = `OK (проверено пар: ${checkedPairs})`;
    }

    report.accessibility.push({
        file,
        name: 'Контрастность текста и фона',
        status
    });
}

function checkSecurity(html, file) {
    const links = html.match(/<a\b[^>]*>/gi) || [];

    const unsafeTargetLinks = links.filter(link => {
        return /target=["']_blank["']/i.test(link) &&
               !/rel=["'][^"']*noopener[^"']*["']/i.test(link);
    });
    const httpLinks = links.filter(link => {
        return /href=["']http:\/\//i.test(link);
    });

    report.security.push(
        {
            file,
            name: 'Ссылки target="_blank" без rel="noopener"',
            status: unsafeTargetLinks.length === 0
                ? 'OK'
                : `Найдено: ${unsafeTargetLinks.length}`
        },
        {
            file,
            name: 'Ссылки с http://',
            status: httpLinks.length === 0
                ? 'OK'
                : `Найдено: ${httpLinks.length}`
        }
    );
}

for (const file of htmlFiles) {
    let html;

    if (isUrl) {
        html = await getHtmlFromUrl(file);
    } else {
        html = fs.readFileSync(file, 'utf-8');
    }

    console.log('\nПроверяется:', file);

    checkSEO(html, file);
    checkAccessibility(html, file);
    await checkContrast(html, file);
    checkPerformance(html, file);
    checkSecurity(html, file);
}

function printReport(category, title) {
    console.log(`\n========== ${title} ==========`);

    for (const item of report[category]) {
        if (category === 'performance') {
            console.log(`• ${item.name}: ${item.status}`);
        } else {
            console.log(
                `${item.status === 'OK' || item.status.startsWith('OK ') ? '✓' : '✗'} ${item.name}: ${item.status}`
            );
        }
    }
}

printReport('seo', 'SEO');
printReport('accessibility', 'ДОСТУПНОСТЬ');
printReport('performance', 'ПРОИЗВОДИТЕЛЬНОСТЬ');
printReport('security', 'БЕЗОПАСНОСТЬ');

})().catch(error => {
    console.error('\nОшибка:', error.message);
    process.exitCode = 1;
});
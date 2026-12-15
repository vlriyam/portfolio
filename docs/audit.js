const fs = require('fs');
const path = require('path');

const checkSEO = require('./checks/seo');
const checkAccessibility = require('./checks/accessibility');
const checkContrast = require('./checks/contrast');
const checkPerformance = require('./checks/performance');
const checkSecurity = require('./checks/security');

const input = process.argv[2] || '.';
const isUrl = /^https?:\/\//i.test(input);

const report = {
    seo: [],
    accessibility: [],
    performance: [],
    security: []
};

console.log('\n=== АУДИТ САЙТА ===');
console.log(isUrl ? 'URL для проверки:' : 'Папка для проверки:', input);

async function getHtmlFromUrl(url) {
    const response = await fetch(url);

    if (!response.ok) {
        throw new Error(`Ошибка загрузки сайта: ${response.status}`);
    }

    return response.text();
}

function findHtmlFiles(directory) {
    let htmlFiles = [];

    const items = fs.readdirSync(directory, {
        withFileTypes: true
    });

    for (const item of items) {
        const fullPath = path.join(directory, item.name);

        if (item.isDirectory()) {
            if (!['node_modules', '.git', '.venv'].includes(item.name)) {
                htmlFiles = htmlFiles.concat(
                    findHtmlFiles(fullPath)
                );
            }
        } else if (
            item.isFile() &&
            item.name.endsWith('.html')
        ) {
            htmlFiles.push(fullPath);
        }
    }

    return htmlFiles;
}

function printReport(category, title) {
    console.log(`\n========== ${title} ==========`);

    for (const item of report[category]) {
        if (category === 'performance') {
            console.log(`• ${item.name}: ${item.status}`);
        } else {
            const passed =
                item.status === 'OK' ||
                item.status.startsWith('OK ') ||
                (
                    category === 'accessibility' &&
                    item.name === 'Контрастность текста и фона (WCAG + APCA)' &&
                    item.status.includes('AA: OK') &&
                    item.status.includes('AAA: OK')
                );

            console.log(
                `${passed ? '✓' : '✗'} ${item.name}: ${item.status}`
            );
        }
    }
}

async function runAudit() {
    const htmlFiles = isUrl
        ? [input]
        : findHtmlFiles(input).filter(
            file => path.basename(file) !== 'favicon.html'
        );

    console.log('\nНайдено HTML-файлов:', htmlFiles.length);

    for (const file of htmlFiles) {
        const html = isUrl
            ? await getHtmlFromUrl(file)
            : fs.readFileSync(file, 'utf8');

        console.log('\nПроверяется:', file);

        checkSEO(html, file, report);

        await checkAccessibility(
            html,
            file,
            report,
            isUrl
        );

        await checkContrast(
            html,
            file,
            report,
            isUrl
        );

        checkPerformance(html, file, report);

        checkSecurity(html, file, report);
    }

    printReport('seo', 'SEO');
    printReport('accessibility', 'ДОСТУПНОСТЬ');
    printReport('performance', 'ПРОИЗВОДИТЕЛЬНОСТЬ');
    printReport('security', 'БЕЗОПАСНОСТЬ');

    // Формируем общий итог аудита.
    const allChecks = [
        ...report.seo,
        ...report.accessibility,
        ...report.security
    ];

    const failedChecks = allChecks.filter(item => {
        if (
            item.status === 'OK' ||
            item.status.startsWith('OK ')
        ) {
            return false;
        }

        if (
            item.name === 'Контрастность текста и фона (WCAG + APCA)'
        ) {
            return !(
                item.status.includes('AA: OK') &&
                item.status.includes('AAA: OK')
            );
        }

        return true;
    });

    console.log('\n========== ИТОГ АУДИТА ==========');
    console.log(`Всего проверок: ${allChecks.length}`);
    console.log(`Успешно: ${allChecks.length - failedChecks.length}`);
    console.log(`Проблем: ${failedChecks.length}`);

    console.log(
        failedChecks.length === 0
            ? 'Аудит завершён. Критических проблем не обнаружено.'
            : 'Аудит завершён. Требуется исправление найденных проблем.'
    );
}

runAudit().catch(error => {
    console.error('\nОшибка:', error.stack || error.message);
    process.exitCode = 1;
});
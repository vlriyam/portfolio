const { JSDOM } = require('jsdom');
const axe = require('axe-core');

async function checkAccessibility(html, file, report, isUrl) {
    const lang = /<html\b[^>]*\blang=["'][^"']+["']/i.test(html);

    report.accessibility.push({
        file,
        name: 'Язык страницы',
        status: lang ? 'OK' : 'Ошибка'
    });

    const dom = new JSDOM(html, {
        runScripts: 'outside-only',
        url: isUrl ? file : 'https://local-audit.invalid/'
    });

    try {
        dom.window.eval(axe.source);

        const results = await dom.window.axe.run(
            dom.window.document,
            {
                rules: {
                    // Контрастность проверяется отдельно.
                    'color-contrast': { enabled: false }
                }
            }
        );

        const violations = results.violations;

        const details = violations
            .map(item => {
                console.log(`\nНарушение: ${item.id}`);
                console.log(`Описание: ${item.help}`);

                item.nodes.forEach(node => {
                    console.log(`Элемент: ${node.target}`);
                    console.log(
                        `Причина: ${node.failureSummary || 'Не указана'}`
                    );
                });

                return `${item.id} (${item.nodes.length})`;
            })
            .join(', ');

        report.accessibility.push({
            file,
            name: 'Проверка доступности axe-core',
            status: violations.length === 0
                ? 'OK'
                : `Нарушений: ${violations.length}; ${details}`
        });
    } finally {
        dom.window.close();
    }
}

module.exports = checkAccessibility;
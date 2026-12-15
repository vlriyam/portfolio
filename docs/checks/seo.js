function checkSEO(html, file, report) {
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
            passed:
                /property=["']og:title["']/i.test(html) &&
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

module.exports = checkSEO;
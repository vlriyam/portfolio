function checkSecurity(html, file, report) {
    const links = html.match(/<a\b[^>]*>/gi) || [];

    const unsafeTargetLinks = links.filter(link =>
        /target=["']_blank["']/i.test(link) &&
        !/rel=["'][^"']*noopener[^"']*["']/i.test(link)
    );

    const httpLinks = links.filter(link =>
        /href=["']http:\/\//i.test(link)
    );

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

module.exports = checkSecurity;
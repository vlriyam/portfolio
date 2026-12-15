function checkPerformance(html, file, report) {
    const fileSize = (
        Buffer.byteLength(html, 'utf8') / 1024
    ).toFixed(2);

    const cssFiles = html.match(
        /<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi
    ) || [];

    const jsFiles = html.match(
        /<script\b[^>]*src=["'][^"']+["'][^>]*>/gi
    ) || [];

    const images = html.match(
        /<img\b[^>]*src=["'][^"']+["'][^>]*>/gi
    ) || [];

    const requestCount =
        cssFiles.length + jsFiles.length + images.length;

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

module.exports = checkPerformance;
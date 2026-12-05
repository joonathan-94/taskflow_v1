// js/utils/download.js

/** Descarga `content` como archivo sin servidor (Blob + enlace temporal). */
export function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    // Revocar en el siguiente ciclo: algunos navegadores cancelan la descarga si se revoca de inmediato
    setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Marca de tiempo legible para nombres de archivo: 2026-12-05_1430 */
export function fileStamp(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
}

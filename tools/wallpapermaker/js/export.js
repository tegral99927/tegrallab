/**
 * Export Manager for Wallpaper Maker
 */
export class ExportManager {
  /**
   * Render and export the canvas at true resolution without selection handles
   */
  static async exportImage(engine, options = {}) {
    const format = options.format || 'image/png'; // 'image/png', 'image/jpeg', 'image/webp'
    const quality = options.quality !== undefined ? options.quality : 0.92;
    const filename = options.filename || 'wallpaper';

    // Create an offscreen render canvas at exact output resolution
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = engine.width;
    exportCanvas.height = engine.height;
    const ctx = exportCanvas.getContext('2d', { alpha: format !== 'image/jpeg' });

    // Render cleanly without selections, guides, or mockups
    engine.renderToContext(ctx, exportCanvas.width, exportCanvas.height, false);

    return new Promise((resolve, reject) => {
      exportCanvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('画像の書き出しに失敗しました。解像度を下げてお試しください。'));
            return;
          }

          let ext = 'png';
          if (format === 'image/jpeg') ext = 'jpg';
          if (format === 'image/webp') ext = 'webp';

          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = `${filename}_${engine.width}x${engine.height}.${ext}`;
          document.body.appendChild(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 10000);

          resolve({
            size: blob.size,
            width: engine.width,
            height: engine.height,
            format: ext
          });
        },
        format,
        quality
      );
    });
  }

  static formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }
}

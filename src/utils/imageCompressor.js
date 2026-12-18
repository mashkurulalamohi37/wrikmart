/**
 * Image Compression Utility for WrikMart
 * 
 * Compresses an image file (camera capture or upload) using HTML5 Canvas.
 * Downscales dimensions to maxWidth x maxHeight and compresses to JPEG.
 * This reduces a 5MB - 10MB raw phone photo down to ~30KB - 70KB,
 * ensuring orders and inventory never exceed localStorage/IndexedDB quotas.
 */

export const compressImage = (file, maxWidth = 800, maxHeight = 800, quality = 0.72) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      return reject(new Error('No file provided for compression'));
    }

    // If not an image type, fallback to raw reader
    if (file.type && !file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (readerEvent) => {
      const rawDataUrl = readerEvent.target.result;
      const img = new Image();

      img.onerror = () => {
        // Fallback to raw data URL if image decoding fails (e.g. rare image codec)
        resolve(rawDataUrl);
      };

      img.onload = () => {
        try {
          let { width, height } = img;

          // Scale down maintaining aspect ratio
          if (width > maxWidth || height > maxHeight) {
            const ratio = Math.min(maxWidth / width, maxHeight / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }

          // Fill white background in case of transparent PNG/WebP converted to JPEG
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);

          // Draw the resized image
          ctx.drawImage(img, 0, 0, width, height);

          // Export as compressed JPEG
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        } catch (err) {
          console.warn('[WrikMart Image Compressor] Canvas compression fallback:', err);
          resolve(rawDataUrl);
        }
      };

      img.src = rawDataUrl;
    };

    reader.readAsDataURL(file);
  });
};

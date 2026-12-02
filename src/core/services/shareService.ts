export interface ShareResult {
  method: 'shared' | 'downloaded';
}

export interface ShareService {
  openUrl(url: string): boolean;
  copyText(text: string): Promise<boolean>;
  canShareFiles(file: File): boolean;
  shareFile(file: File, title: string, text?: string): Promise<ShareResult>;
  downloadBlob(blob: Blob, filename: string): void;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const webShareService: ShareService = {
  openUrl(url: string): boolean {
    const win = window.open(url, '_blank', 'noopener,noreferrer');
    return win !== null;
  },

  async copyText(text: string): Promise<boolean> {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  },

  canShareFiles(file: File): boolean {
    return (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    );
  },

  async shareFile(
    file: File,
    title: string,
    text?: string,
  ): Promise<ShareResult> {
    if (this.canShareFiles(file)) {
      try {
        await navigator.share({
          files: [file],
          title,
          text,
        });
        return { method: 'shared' };
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return { method: 'shared' };
        }
        // Fall back to direct file download if Web Share rejects
      }
    }

    this.downloadBlob(file, file.name);
    return { method: 'downloaded' };
  },

  downloadBlob(blob: Blob, filename: string): void {
    triggerBlobDownload(blob, filename);
  },
};

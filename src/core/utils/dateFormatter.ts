const dateFormatter = new Intl.DateTimeFormat('ar-YE-u-nu-latn', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

const dateTimeFormatter = new Intl.DateTimeFormat('ar-YE-u-nu-latn', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatArabicDate(timestamp: number): string {
  return dateFormatter.format(new Date(timestamp));
}

export function formatArabicDateTime(timestamp: number): string {
  return dateTimeFormatter.format(new Date(timestamp));
}

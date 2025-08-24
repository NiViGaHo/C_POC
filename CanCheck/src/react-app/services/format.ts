export function formatISOToDisplay(iso: string, fmt: string): string {
  try {
    if (!iso || typeof iso !== 'string') return '';
    const parts = iso.split('-');
    if (parts.length !== 3) return '';
    const [y, m, d] = parts;
    if (y.length !== 4 || m.length < 1 || d.length < 1) return '';
    const year = y.padStart(4, '0');
    const month = m.padStart(2, '0');
    const day = d.padStart(2, '0');

    switch (fmt) {
      case 'DD.MM.YY':
        return `${day}.${month}.${year.slice(-2)}`;
      case 'DD.MM.YYYY':
        return `${day}.${month}.${year}`;
      case 'DD/MM/YYYY':
        return `${day}/${month}/${year}`;
      case 'YYYY-MM-DD':
        return `${year}-${month}-${day}`;
      default:
        return `${year}-${month}-${day}`;
    }
  } catch {
    return '';
  }
}




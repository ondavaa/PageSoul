export async function workDetails(key) {
  if (!/^\/works\/OL[0-9]+W$/.test(key)) throw Error('work');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const r = await fetch('https://openlibrary.org' + key + '.json', { signal: controller.signal });
    if (!r.ok) throw Error('catalog');
    const info = await r.json();
    const text = typeof info.description === 'string' ? info.description : info.description?.value;
    return {
      description: text?.slice(0, 550) || '',
      subjects: (info.subjects || []).slice(0, 5),
      year: info.first_publish_date || '',
    };
  } finally {
    clearTimeout(timeout);
  }
}

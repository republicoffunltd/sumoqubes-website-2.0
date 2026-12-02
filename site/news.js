// QUBE NEWS data: news-articles.json is written by the CMS (admin.html); its format is unchanged.
// The first article in the file is the newest and goes on the giant screen.

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Titles may carry a <br> from the CMS; everything else is shown as text.
export const titleHtml = (t) => esc(t).replace(/&lt;br\s*\/?&gt;/gi, ' ');
export const plain = (html) => { const d = new DOMParser().parseFromString(html || '', 'text/html'); return (d.body.textContent || '').replace(/\s+/g, ' ').trim(); };
export const plainTitle = (t) => plain(String(t || '').replace(/<br\s*\/?>/gi, ' '));
export const excerpt = (html, n) => { const t = plain(html); return t.length > n ? t.slice(0, n).replace(/\s\S*$/, '') + '…' : t; };
export const day = (iso) => { const d = new Date(iso + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' }); };

// Article bodies are HTML written in the CMS by the team. Keep the formatting, drop anything active.
export function clean(html) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,form,link,meta').forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((el) => {
    [...el.attributes].forEach((a) => {
      const v = a.value.trim().toLowerCase();
      if (a.name.startsWith('on') || ((a.name === 'href' || a.name === 'src') && v.startsWith('javascript:'))) el.removeAttribute(a.name);
    });
    if (el.tagName === 'A') { el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener'); }
  });
  return doc.body.innerHTML;
}

export async function loadArticles() {
  let list = [];
  try {
    const res = await fetch('news-articles.json', { cache: 'no-store' });
    list = res.ok ? await res.json() : [];
  } catch (e) { console.warn('[news]', e); }
  if (list && !Array.isArray(list)) list = list.articles;
  return Array.isArray(list) ? list.filter((a) => a && a.slug && a.title) : [];
}

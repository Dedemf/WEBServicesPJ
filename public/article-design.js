(() => {
  const article = document.querySelector('#article-content');
  if (!article) return;
  const icon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  const imageIcon = icon('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 4 3 4-5 4 7"/>');
  function enhance() {
    const heading = article.querySelector('.article-heading');
    if (!heading || article.querySelector('.article-sharing')) return;
    const breadcrumbs = document.querySelector('.article-wrap > .breadcrumbs');
    if (breadcrumbs) {
      const home = breadcrumbs.querySelector('a');
      home?.insertAdjacentHTML('afterbegin', icon('<path d="m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>'));
      heading.prepend(breadcrumbs);
    }
    const meta = article.querySelectorAll('.article-meta span');
    meta[0]?.insertAdjacentHTML('afterbegin', icon('<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M8 3v4M16 3v4M4 10h16M8 14h2M14 14h2M8 17h2"/>'));
    meta[1]?.insertAdjacentHTML('afterbegin', icon('<path d="M6 3h8l4 4v14H6zM14 3v5h4"/><path d="M10 12h4M10 16h4"/>'));
    const expand = article.querySelector('.gallery-expand');
    if (expand) expand.innerHTML = `${imageIcon} Ver galería`;
    const url = encodeURIComponent(location.href);
    const title = encodeURIComponent(heading.querySelector('h1').textContent);
    const bar = document.createElement('div');
    bar.className = 'article-sharing';
    bar.setAttribute('aria-label', 'Compartir noticia');
    bar.innerHTML = `${icon('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4"/>')}<strong>Compartir en:</strong>
      <a class="article-social" href="https://www.facebook.com/sharer/sharer.php?u=${url}" target="_blank" rel="noopener" aria-label="Compartir en Facebook">f</a>
      <a class="article-social share-x" href="https://twitter.com/intent/tweet?url=${url}&text=${title}" target="_blank" rel="noopener" aria-label="Compartir en X">𝕏</a>
      <a class="article-social share-whatsapp" href="https://wa.me/?text=${title}%20${url}" target="_blank" rel="noopener" aria-label="Compartir en WhatsApp">${icon('<path d="M20 11.5a8 8 0 0 1-12 7L3 20l1.5-5A8 8 0 1 1 20 11.5Z"/><path d="m8 7 2 3-1 1 3 3 1-1 3 2"/>')}</a>
      <a class="article-social share-linkedin" href="https://www.linkedin.com/sharing/share-offsite/?url=${url}" target="_blank" rel="noopener" aria-label="Compartir en LinkedIn">in</a>`;
    article.append(bar);
    observer.disconnect();
  }
  const observer = new MutationObserver(enhance);
  observer.observe(article, {childList: true});
  enhance();
})();

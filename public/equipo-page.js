/* Integrantes activos en Nosotros, agrupados por área. */
(function () {
  const groups = document.querySelector('[data-equipo-grupos]');
  if (!groups) return;

  const status = groups.querySelector('[role="status"]');

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function profileCard(member) {
    const card = element('article', 'court-profile-card');
    const portrait = element('div', 'court-profile-portrait');
    portrait.setAttribute('aria-hidden', 'true');

    const initials = String(member.name || '').trim().split(/\s+/u).slice(0, 2)
      .map(part => Array.from(part)[0] || '').join('').toLocaleUpperCase('es');
    const fallback = element('span', '', initials || 'PJ');
    portrait.append(fallback);

    if (member.photo) {
      const image = element('img');
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        image.remove();
        fallback.hidden = false;
      }, { once: true });
      fallback.hidden = true;
      portrait.append(image);
      image.src = member.photo;
    }

    card.append(portrait, element('h4', '', member.name), element('p', 'court-profile-role', member.role));
    return card;
  }

  function renderProfiles(members) {
    const byArea = new Map();
    for (const member of members) {
      const area = String(member.area || '').trim() || 'Equipo';
      if (!byArea.has(area)) byArea.set(area, []);
      byArea.get(area).push(member);
    }

    const sections = [...byArea.keys()].sort((a, b) => a.localeCompare(b, 'es')).map(area => {
      const group = element('section', 'court-profile-group');
      const cards = element('div', 'court-profile-grid');
      cards.append(...byArea.get(area).map(profileCard));
      group.append(element('h3', '', area), cards);
      return group;
    });
    groups.replaceChildren(...sections);
  }

  fetch('api/equipo.php', { headers: { Accept: 'application/json' } })
    .then(response => {
      if (!response.ok) throw new Error('Equipo no disponible');
      return response.json();
    })
    .then(result => {
      if (!result.ok || !Array.isArray(result.data)) throw new Error('Respuesta de equipo inválida');
      if (!result.data.length) {
        status.textContent = 'El equipo se publicará próximamente.';
        return;
      }
      renderProfiles(result.data);
    })
    .catch(() => {
      status.textContent = 'No se pudo cargar el equipo. Intenta recargar la página.';
    });
})();

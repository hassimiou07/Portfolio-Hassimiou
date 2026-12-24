// Terminal de la page d'accueil : animation « apt install », carte de visite, commandes.
(() => {
  'use strict';

  const data = JSON.parse(document.getElementById('site-data').textContent);
  const P = data.profile;
  const out = document.getElementById('out');
  const screen = document.getElementById('screen');
  const form = document.getElementById('prompt');
  const input = document.getElementById('cmd');
  const skipBtn = document.getElementById('skip');
  const PS1 = 'visiteur@portfolio:~$';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // L'animation complète ne joue qu'à la première visite : ensuite, la carte s'affiche tout de suite.
  let seen = false;
  try { seen = !!sessionStorage.getItem('terminal-vu'); sessionStorage.setItem('terminal-vu', '1'); } catch (err) { /* stockage indisponible */ }
  let skipping = reduceMotion || seen;
  let booting = true;
  const pending = new Set();

  const sleep = (ms) => new Promise((resolve) => {
    if (skipping) return resolve();
    const entry = { resolve };
    entry.timer = setTimeout(() => { pending.delete(entry); resolve(); }, ms);
    pending.add(entry);
  });
  const skip = () => {
    skipping = true;
    pending.forEach((e) => { clearTimeout(e.timer); e.resolve(); });
    pending.clear();
  };

  /* ---------- Aides DOM (jamais d'innerHTML : pas d'injection possible) ---------- */
  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    Object.entries(props).forEach(([k, v]) => {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v);
    });
    kids.flat().forEach((k) => n.append(k));
    return n;
  };
  const link = (href, text, external = false) =>
    el('a', external ? { href, text, target: '_blank', rel: 'noopener' } : { href, text });
  const scrollDown = () => { screen.scrollTop = screen.scrollHeight; };
  const line = (content = '', cls = '') => {
    const d = el('div', { class: `line ${cls}`.trim() });
    d.append(content);
    out.appendChild(d);
    scrollDown();
    return d;
  };
  const gap = () => out.appendChild(el('div', { class: 'gap' }));
  const kv = (rows) => {
    const g = el('div', { class: 'kv' });
    rows.forEach(([k, v]) => g.append(el('span', { text: k }), el('span', {}, v)));
    out.appendChild(g);
    scrollDown();
  };
  const echo = (raw) => {
    out.appendChild(el('div', { class: 'line' }, el('span', { class: 'ps1', text: PS1 }), el('span', { class: 'cmd', text: raw })));
    scrollDown();
  };

  async function typeCommand(text, speed = 9) {
    const cmd = el('span', { class: 'cmd' });
    const caret = el('span', { class: 'caret' });
    out.appendChild(el('div', { class: 'line' }, el('span', { class: 'ps1', text: PS1 }), cmd, caret));
    for (const ch of text) {
      cmd.textContent += ch;
      if (!skipping) document.dispatchEvent(new CustomEvent('terminal:key', { detail: ch }));
      scrollDown();
      await sleep(speed + Math.random() * 12);
    }
    caret.remove();
  }

  const showCard = () => {
    out.appendChild(document.getElementById('card-tpl').content.cloneNode(true));
    scrollDown();
  };

  /* ---------- Animation de démarrage ---------- */
  async function boot() {
    await window.stageReady;
    await sleep(150);
    await typeCommand('sudo apt install portfolio-hassimiou');
    await sleep(100);
    const steps = [
      ['[sudo] mot de passe pour visiteur : ********', 'dim'],
      ['Lecture des listes de paquets... Fait', ''],
      ["Construction de l'arbre des dépendances... Fait", ''],
      ['Les NOUVEAUX paquets suivants seront installés :', ''],
      ['  portfolio-hassimiou', 'ok'],
      ['0 mis à jour, 1 nouvellement installés, 0 à enlever et 0 non mis à jour.', ''],
      ['Réception de 1 : hassimiou07.github.io/Portfolio-Hassimiou stable/main portfolio-hassimiou 2026.1 [42,0 ko]', 'dim'],
    ];
    for (const [text, cls] of steps) {
      line(text, cls);
      await sleep(55);
    }
    const bar = line('', 'dim');
    for (let i = 0; i <= 20; i += 1) {
      bar.textContent = `Dépaquetage de portfolio-hassimiou [${'#'.repeat(i)}${'.'.repeat(20 - i)}] ${i * 5}%`;
      scrollDown();
      await sleep(16);
    }
    line('Paramétrage de portfolio-hassimiou (2026.1) ...', '');
    await sleep(80);
    line('✔ Installation terminée.', 'ok');
    gap();
    await sleep(80);
    await typeCommand('portfolio --carte');
    await sleep(80);
    showCard();
    await sleep(80);
    line('Tapez help pour lister les commandes, exit pour quitter le terminal.', 'dim');
    gap();
  }

  /* ---------- Commandes ---------- */
  const PAGES = {
    about: 'About.html', skills: 'Projects.html', competences: 'Projects.html', projects: 'Projects.html',
    projets: 'Projects.html', pentest: 'Pentest.html', contact: 'Contact.html', cv: 'CV.html', accueil: 'index.html',
  };
  const history = [];
  let histIndex = 0;

  /* Thèmes de couleurs : mémorisés dans localStorage, appliqués sur toutes les pages */
  const THEMES = data.themes;
  const DEFAULT_THEME = THEMES.find((x) => x.default).id;
  const currentTheme = () => document.documentElement.dataset.theme || DEFAULT_THEME;
  const swatch = (x) => el('span', { class: 'swatch', style: `background: linear-gradient(135deg, ${x.hex} 50%, ${x.hex2} 50%)` });
  const setTheme = (id) => {
    const found = THEMES.find((x) => x.id === id);
    if (!found) return false;
    if (found.default) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = id;
    try {
      if (found.default) localStorage.removeItem('theme');
      else localStorage.setItem('theme', id);
    } catch (err) { /* stockage indisponible : le thème reste valable sur cette page */ }
    return true;
  };

  const commands = {
    help() {
      kv([
        ['about', 'qui je suis'],
        ['skills', 'mes technologies'],
        ['projects', 'mes compétences et mes projets'],
        ['pentest', 'ma section pentest éthique'],
        ['contact', 'me joindre'],
        ['cv', 'télécharger mon CV (PDF)'],
        ['open <page>', 'ouvrir une page : about, skills, projects, pentest, contact, cv'],
        ['ls', 'lister les sections'],
        ['theme <nom>', 'changer les couleurs du site (theme pour la liste)'],
        ['neofetch', 'réafficher la carte de visite'],
        ['clear', "effacer l'écran"],
        ['exit', 'quitter le terminal (ou touche Échap)'],
      ]);
    },
    about() {
      P.bio.forEach((t) => { line(t); gap(); });
      kv([
        ['Recherche', P.searching],
        ['Disponible', P.availability],
        ['Lieu', P.location],
      ]);
      gap();
      line(link('About.html', 'Voir la page À propos'));
    },
    skills() {
      data.skillGroups.forEach((g) => kv([[g.title, g.items.join(', ')]]));
      gap();
      line(link('Projects.html', 'Voir les compétences du BUT et leurs projets'));
    },
    projects() {
      const list = el('div', { class: 'plist' });
      data.projects.forEach((p) => {
        const label = `${p.title} : ${p.subtitle}`;
        list.append(el('div', {}, p.page ? link(p.page, label) : el('span', { text: label }), el('span', { class: 'dim', text: p.page ? '' : ` (${p.kind.toLowerCase()})` })));
      });
      out.appendChild(list);
      gap();
      line(link('Projects.html', 'Voir les compétences et tous les projets'));
    },
    pentest() {
      line("Objectif : devenir pentester éthique. Labs en environnement isolé et autorisé.");
      gap();
      const list = el('div', { class: 'plist' });
      data.projects.filter((p) => p.page.startsWith('Pentest/')).forEach((p) => list.append(el('div', {}, link(p.page, `${p.title} : ${p.subtitle}`))));
      list.append(el('div', {}, link('Pentest/methodologie.html', 'Méthodologie')), el('div', {}, link('Pentest/outils.html', 'Outils')));
      out.appendChild(list);
      gap();
      line(link('Pentest.html', 'Ouvrir la section Pentest'));
    },
    contact() {
      kv([
        ['E-mail', link(`mailto:${P.email}`, P.email)],
        ['Téléphone', link(`tel:${P.phoneHref}`, P.phone)],
        ['GitHub', link(P.github, 'github.com/hassimiou07', true)],
        ['LinkedIn', link(P.linkedin, 'Hassimiou Barry', true)],
      ]);
    },
    cv() {
      line(`Téléchargement de ${P.cv} ...`, 'ok');
      const a = el('a', { href: P.cv, download: '' });
      document.body.appendChild(a);
      a.click();
      a.remove();
      line(link('CV.html', 'Ou consulter la version web du CV'));
    },
    ls() {
      const list = el('div', { class: 'plist' });
      [['about', 'About.html'], ['projects', 'Projects.html'], ['pentest', 'Pentest.html'], ['contact', 'Contact.html']].forEach(([n, h]) => list.append(el('div', {}, link(h, `${n}/`))));
      list.append(el('div', {}, link(P.cv, 'cv.pdf')));
      out.appendChild(list);
    },
    theme(args) {
      const arg = (args[0] || '').toLowerCase();
      if (!arg || arg === 'list') {
        line('Thèmes disponibles :');
        THEMES.forEach((x) => line(el('span', {}, swatch(x), `${x.id.padEnd(8)} ${x.label}${x.id === currentTheme() ? '   <- actuel' : ''}`)));
        gap();
        line('Usage : theme <nom> · theme random · theme reset', 'dim');
        return;
      }
      let id = arg;
      if (arg === 'reset') id = DEFAULT_THEME;
      if (arg === 'random') {
        const others = THEMES.filter((x) => x.id !== currentTheme());
        id = others[Math.floor(Math.random() * others.length)].id;
      }
      if (!setTheme(id)) {
        line(`theme : « ${args[0]} » inconnu. Tapez theme pour voir la liste.`, 'err');
        return;
      }
      line(`✔ Thème « ${id} » appliqué. Il sera conservé sur les autres pages.`, 'ok');
    },
    neofetch() { showCard(); },
    whoami() { line('visiteur', 'ok'); line('Bienvenue sur mon portfolio.', 'dim'); },
    date() { line(new Date().toLocaleString('fr-FR')); },
    history() { history.forEach((h, i) => line(`${String(i + 1).padStart(3)}  ${h}`, 'dim')); },
    clear() { out.textContent = ''; },
    exit() {
      if (document.documentElement.classList.contains('is-3d')) {
        line('Retour au bureau.', 'ok');
        document.dispatchEvent(new CustomEvent('terminal:exit'));
        return;
      }
      line("Impossible de quitter ce terminal : utilisez le menu en haut pour naviguer.", 'warn');
    },
    sudo() {
      line("visiteur n'est pas dans le fichier sudoers. Cet incident sera signalé.", 'err');
      line('(Rassurez-vous : tout est public ici.)', 'dim');
    },
    echo(args) { line(args.join(' ')); },
    open(args) { navigate('open', args[0]); },
    cd(args) { navigate('cd', args[0]); },
  };

  function navigate(cmd, target) {
    const name = (target || '').replace(/\/$/, '').toLowerCase();
    if (!name) { line(`Usage : ${cmd} <page>  (about, skills, projects, pentest, contact, cv)`, 'warn'); return; }
    if (PAGES[name]) {
      line(`Ouverture de ${PAGES[name]} ...`, 'ok');
      window.location.href = PAGES[name];
    } else {
      line(`bash: ${cmd}: ${target} : aucun fichier ou dossier de ce type`, 'err');
    }
  }

  function run(raw) {
    const text = raw.trim();
    echo(raw);
    if (!text) return;
    history.push(text);
    histIndex = history.length;
    const [name, ...args] = text.split(/\s+/);
    const key = name.toLowerCase();
    const aliases = { quit: 'exit', quitter: 'exit', logout: 'exit', fermer: 'exit', projets: 'projects', competences: 'skills', aide: 'help', '?': 'help', contacts: 'contact', themes: 'theme', couleur: 'theme', couleurs: 'theme' };
    const fn = commands[aliases[key] || key];
    if (fn && Object.prototype.hasOwnProperty.call(commands, aliases[key] || key)) fn(args);
    else line(`bash: ${name} : commande introuvable. Tapez help.`, 'err');
    scrollDown();
  }

  /* ---------- Interactions ---------- */
  const bootDone = boot().then(() => {
    booting = false;
    out.setAttribute('aria-busy', 'false');
    skipBtn.hidden = true;
    form.hidden = false;
    document.dispatchEvent(new CustomEvent('terminal:ready'));
    if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    scrollDown();
  });

  skipBtn.addEventListener('click', skip);
  document.addEventListener('keydown', (e) => {
    if (booting && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.length <= 12) skip();
  });
  screen.addEventListener('click', () => {
    if (booting) { skip(); return; }
    if (!window.getSelection().toString()) input.focus({ preventScroll: true });
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value;
    input.value = '';
    run(value);
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (histIndex > 0) { histIndex -= 1; input.value = history[histIndex]; }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIndex < history.length - 1) { histIndex += 1; input.value = history[histIndex]; } else { histIndex = history.length; input.value = ''; }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const [first, second] = input.value.split(/\s+/);
      if (second === undefined) {
        const m = Object.keys(commands).filter((c) => c.startsWith(first.toLowerCase()));
        if (m.length === 1) input.value = `${m[0]} `;
      } else if (first === 'theme') {
        const names = [...THEMES.map((x) => x.id), 'random', 'reset', 'list'];
        const m = names.filter((c) => c.startsWith(second.toLowerCase()));
        if (m.length === 1) input.value = `theme ${m[0]}`;
      } else if (['open', 'cd'].includes(first)) {
        const m = Object.keys(PAGES).filter((c) => c.startsWith(second.toLowerCase()));
        if (m.length === 1) input.value = `${first} ${m[0]}`;
      }
    } else if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      commands.clear();
    }
  });
})();

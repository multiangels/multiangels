(() => {
  const COLS = { 1: 1, 2: 2, 3: 2, 4: 2, 6: 3, 9: 3 };
  const host = location.hostname;
  const $ = id => document.getElementById(id);
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids);
    return node;
  };
  const text = (tag, className, textContent) => el(tag, { className, textContent });
  const clean = list => [...new Set(list.map(s => String(s).trim().toLowerCase()).filter(s => /^[a-z0-9_]{1,25}$/.test(s)))];

  Object.assign(MultiAngelsApp.prototype, {
    async initTwitchAPI() {},

    async fetchTwitchAPI(endpoint) {
      const [resource, query] = endpoint.slice(1).split('?');
      try {
        const res = await fetch(`/api/helix?r=${resource}&${query}`);
        return res.ok ? await res.json() : null;
      } catch {
        return null;
      }
    },

    async updateAllStreamData() {
      this.streams = clean(this.streams);
      if (!this.streams.length) return;
      const query = this.streams.slice(0, 100).map(s => `user_login=${s}`).join('&');
      const data = await this.fetchTwitchAPI(`/streams?first=100&${query}`);
      if (!data) return;
      const live = new Map(data.data.map(s => [s.user_login, s]));
      if (this.polled && this.notificationPermission) {
        live.forEach((info, name) => {
          if (!this.liveStreams.has(name) && this.favorites.includes(name)) this.showNotification(name, info.title);
        });
      }
      this.polled = true;
      this.liveStreams = live;
      this.streamData = live;
      this.updateStats();
      this.render();
    },

    async setupNotifications() {
      this.notificationPermission = window.Notification?.permission === 'granted';
      this.updateNotifyButton();
    },

    async showNotification(name, title) {
      const worker = await navigator.serviceWorker?.getRegistration();
      worker?.showNotification(`${name} está AO VIVO`, { body: title, tag: name });
    },

    loadFromURL() {
      const params = new URLSearchParams(location.search);
      const layout = Number(params.get('layout'));
      this.streams = clean([...this.streams, ...(params.get('streams') || '').split(',')]);
      if (COLS[layout]) this.currentLayout = layout;
      this.currentLayout = COLS[this.currentLayout] ? Number(this.currentLayout) : 1;
      document.querySelectorAll('.layout-btn').forEach(b => b.classList.toggle('active', Number(b.dataset.layout) === this.currentLayout));
    },

    saveToStorage() {
      this.streams = clean(this.streams);
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.streams));
        localStorage.setItem(this.favoritesKey, JSON.stringify(this.favorites));
      } catch (error) {
        console.error(error);
      }
    },

    render() {
      this.renderChips();
      this.renderPlayers();
      this.renderGroups();
    },

    renderChips() {
      const action = (textContent, title, onclick) => el('button', { className: 'chip-btn', textContent, title, onclick });
      const chips = this.streams.map(name => {
        const info = this.streamData.get(name);
        const fav = this.favorites.includes(name);
        return el('div', { className: `chip${info ? ' live' : fav ? ' favorite' : ''}` },
          text('span', '', name),
          text('span', 'chip-info', info ? `${this.formatNumber(info.viewer_count)} 👁️` : ''),
          el('div', { className: 'chip-actions' },
            action(fav ? '⭐' : '☆', 'Favorito', () => this.toggleFavorite(name)),
            action('×', 'Remover', () => this.removeStream(name))));
      });
      $('streamChips').replaceChildren(...(chips.length ? chips : [text('p', '', 'Nenhum canal adicionado')]));
      $('chatChannelSelect').replaceChildren(new Option('Selecione um canal', ''), ...this.streams.map(s => new Option(s, s, false, s === this.chatChannel)));
    },

    renderPlayers() {
      if (!this.area) {
        this.area = el('div', { className: 'players-area', style: 'align-content:start' });
        this.chat = el('div', { className: 'chat-container' });
        $('playerGrid').replaceChildren(this.area, this.chat);
      }
      const chatOn = this.showChat && this.streams.includes(this.chatChannel);
      const channel = chatOn ? this.chatChannel : '';
      $('playerGrid').className = `player-grid${chatOn ? ' with-chat' : ''}`;
      this.chat.hidden = !chatOn;
      if (this.chat.dataset.channel !== channel) {
        this.chat.dataset.channel = channel;
        this.chat.replaceChildren(...(chatOn ? [
          el('div', { className: 'chat-header' }, text('h3', '', `💬 Chat: ${channel}`)),
          el('iframe', { className: 'chat-frame', title: `Chat de ${channel}`, src: `https://www.twitch.tv/embed/${channel}/chat?parent=${host}&darkpopout` })
        ] : []));
      }
      const wanted = this.streams.slice(0, this.currentLayout);
      const cols = COLS[this.currentLayout];
      this.area.style.gridTemplateColumns = `repeat(auto-fill, minmax(min(100%, max(300px, calc((100% - ${cols - 1}rem) / ${cols}))), 1fr))`;
      const mounted = new Map([...this.area.querySelectorAll('[data-channel]')].map(n => [n.dataset.channel, n]));
      mounted.forEach((node, name) => wanted.includes(name) || node.remove());
      this.area.querySelector('.empty-state')?.remove();
      if (!wanted.length) this.area.append(el('p', { className: 'empty-state', style: 'grid-column:1/-1', textContent: 'Adicione canais da Twitch para começar' }));
      wanted.forEach((name, i) => {
        const node = mounted.get(name) ?? this.area.appendChild(this.createPlayer(name, i > 0));
        const info = this.streamData.get(name);
        const bar = node.firstChild;
        node.style.order = i;
        node.style.gridColumn = this.currentLayout === 3 && i === 0 ? '1 / -1' : '';
        bar.style.display = info ? '' : 'none';
        bar.firstChild.textContent = info?.title ?? '';
        bar.lastChild.textContent = info ? `👁️ ${this.formatNumber(info.viewer_count)}` : '';
      });
    },

    createPlayer(name, muted) {
      const node = el('div', { className: 'player-wrapper' },
        el('div', { className: 'stream-info-bar' }, el('div', { className: 'stream-title' }), el('div', { className: 'viewer-count' })),
        el('iframe', { src: `https://player.twitch.tv/?channel=${name}&parent=${host}&muted=${muted}`, title: `Live de ${name}`, allow: 'autoplay; fullscreen' }));
      node.dataset.channel = name;
      return node;
    },

    renderGroups() {
      const cards = Object.entries(this.groups).map(([name, channels]) => el('div', { className: 'group-card' },
        text('h4', '', `📁 ${name}`),
        text('div', 'stream-count', `${channels.length} canais`),
        el('button', { className: 'btn btn-primary btn-small', textContent: 'Carregar', onclick: () => this.loadGroup(name) }),
        el('button', { className: 'btn btn-danger btn-small', textContent: 'Deletar', onclick: () => this.deleteGroup(name) })));
      $('groupList').replaceChildren(...(cards.length ? cards : [text('p', '', 'Nenhum grupo criado')]));
    },

    async loadMedia(kind) {
      const channel = $(`${kind}ChannelInput`).value.trim().toLowerCase();
      if (!clean([channel]).length) return this.showToast('Canal inválido', 'error');
      const vod = kind === 'vod';
      this.showLoading();
      const items = await (vod ? this.getVODs(channel) : this.getClips(channel));
      this.hideLoading();
      const cards = items.map(item => el('button', {
        className: `${kind}-card`,
        style: 'color:inherit;font:inherit;text-align:left',
        onclick: () => vod ? this.playVOD(item.id, item.title) : this.playClip(item.id, item.title)
      },
        el('img', { className: `${kind}-thumbnail`, alt: '', loading: 'lazy', src: item.thumbnail_url.replace('%{width}', 320).replace('%{height}', 180) }),
        el('div', { className: `${kind}-info` },
          text('div', `${kind}-title`, item.title),
          text('div', `${kind}-meta`, `👁️ ${this.formatNumber(item.view_count)} · ⏱️ ${vod ? item.duration : `${item.duration}s`}`))));
      $(`${kind}Grid`).replaceChildren(...(cards.length ? cards : [text('p', '', 'Nada encontrado')]));
    },

    loadVODs() {
      return this.loadMedia('vod');
    },

    loadClips() {
      return this.loadMedia('clip');
    }
  });
})();

/* ============================================
   青龙屿 · 归墟七章 — 核心渲染引擎
   ============================================ */

(function() {
  'use strict';

  /* ---- 状态 ---- */
  const STORAGE_KEY = 'guixu_progress';
  const POV_KEY = 'guixu_pov_revealed';
  const DEBUG = location.search.includes('debug');
  const state = {
    manifest: null,
    currentVol: null,
    currentPov: 'all',
    readSections: {},
    loaded: {},
    povRevealed: {},
    debug: DEBUG
  };

  /* ---- DOM 引用 ---- */
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const header = $('#app-header');
  const headerTitle = $('#header-title');
  const sidebar = $('#sidebar');
  const volList = $('#volume-list');
  const main = $('#main-content');
  const cover = $('#cover-section');
  const volIndex = $('#volume-index');
  const tooltip = $('#tooltip');
  const noteToast = $('#note-toast');
  const menuBtn = $('#menu-toggle');
  const progressText = $('#progress-text');
  const progressFill = $('#progress-fill');
  const resetBtn = $('#reset-progress');

  /* ---- 进度持久化 ---- */
  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) { return {}; }
  }

  function saveProgress(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function loadPovRevealed() {
    try { return JSON.parse(localStorage.getItem(POV_KEY)) || {}; } catch (e) { return {}; }
  }
  function savePovRevealed(data) {
    try { localStorage.setItem(POV_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function updateProgressDisplay() {
    const prog = loadProgress();
    let read = 0, total = 0;
    if (state.manifest) {
      state.manifest.volumes.forEach(v => {
        v.sections.forEach(s => {
          total++;
          if (prog[s.id]) read++;
        });
      });
    }
    const pct = total ? Math.round(read / total * 100) : 0;
    progressText.textContent = total ? `${read}/${total} 节` : '—';
    progressFill.style.width = pct + '%';
  }

  /* ---- 渲染侧栏 ---- */
  function renderSidebar() {
    if (!state.manifest) return;
    const m = state.manifest;
    let html = '';
    m.volumes.forEach(v => {
      const cls = state.currentVol && state.currentVol.id === v.id ? ' current' : '';
      html += '<a class="vol-link' + cls + '" data-vol="' + v.id + '">' +
        '<span class="vol-link-num">卷之' + v.numShort + '</span>' +
        '<span class="vol-link-title">' + v.title + '</span>' +
        '</a>';
    });
    volList.innerHTML = html;
    $('#sidebar-home').onclick = () => navigateHome();
    volList.querySelectorAll('.vol-link').forEach(el => {
      el.onclick = () => navigateVol(el.dataset.vol);
    });
  }

  /* ---- 加载 manifest ---- */
  function loadManifest() {
    return new Promise((resolve, reject) => {
      if (window.GUIXU_MANIFEST) {
        state.manifest = window.GUIXU_MANIFEST;
        updateProgressDisplay();
        renderSidebar();
        renderHome();
        resolve();
        return;
      }
      // Fallback to fetch for server environments
      fetch('_shared/manifest.json')
        .then(r => r.json())
        .then(m => {
          state.manifest = m;
          updateProgressDisplay();
          renderSidebar();
          renderHome();
          resolve();
        })
        .catch(err => {
          console.error('Manifest load failed:', err);
          reject(err);
        });
    });
  }

  /* ---- 首页 ---- */
  function renderHome() {
    state.currentVol = null;
    if (!state.manifest) return;
    const m = state.manifest;
    headerTitle.textContent = m.title;
    updateProgressDisplay();
    cover.style.display = 'flex';
    volIndex.style.display = 'block';
    main.querySelectorAll('.volume-content').forEach(el => el.remove());
    document.querySelectorAll('.time-indicator').forEach(el => el.remove());

    let html = '<h2 class="index-title">正 篇</h2><div class="vol-grid">';
    state.manifest.volumes.forEach(v => {
      html += '<a class="vol-card" data-vol="' + v.id + '">' +
        '<span class="vol-card-num">卷之' + v.numShort + '</span>' +
        '<span class="vol-card-title">' + v.title + '</span>' +
        '<span class="vol-card-sub">' + v.subtitle + '</span>' +
        '</a>';
    });
    html += '</div>';
    volIndex.innerHTML = html;
    volIndex.querySelectorAll('.vol-card').forEach(el => {
      el.onclick = () => navigateVol(el.dataset.vol);
    });
    window.scrollTo(0, 0);
  }

  /* ---- 导航 ---- */
  function navigateHome() {
    history.pushState({ page: 'home' }, '', '#');
    renderHome();
    sidebar.classList.add('collapsed');
  }

  function navigateVol(volId) {
    const vol = state.manifest.volumes.find(v => v.id === volId);
    if (!vol) return;
    state.currentVol = vol;
    history.pushState({ page: 'vol', vol: volId }, '', '#vol-' + volId);

    headerTitle.textContent = '卷之' + vol.numShort + ' · ' + vol.title;
    cover.style.display = 'none';
    volIndex.style.display = 'none';
    sidebar.classList.add('collapsed');
    updateProgressDisplay();
    renderSidebar();

    loadVolumeContent(vol);
  }

  /* ---- 加载卷内容 ---- */
  function loadVolumeContent(vol) {
    main.querySelectorAll('.volume-content').forEach(el => el.remove());

    const wrapper = document.createElement('div');
    wrapper.className = 'volume-content';
    wrapper.innerHTML = '<div class="loading">载入中……</div>';
    main.appendChild(wrapper);

    const key = vol.id;
    const data = window.GUIXU_DATA || {};

    // Already loaded
    if (data[key]) {
      renderVolume(vol, wrapper, data[key]);
      window.scrollTo(0, 0);
      return;
    }

    // Load via script tag (works with file:// protocol)
    const script = document.createElement('script');
    script.src = 'content/' + key + '/content-data.js';
    script.onload = function() {
      const d = (window.GUIXU_DATA || {})[key];
      if (d) {
        renderVolume(vol, wrapper, d);
        window.scrollTo(0, 0);
      } else {
        wrapper.innerHTML = '<div class="loading">内容加载失败</div>';
      }
    };
    script.onerror = function() {
      wrapper.innerHTML = '<div class="loading">内容加载失败</div>';
    };
    document.head.appendChild(script);
  }

  /* ---- 渲染卷 ---- */
  function renderVolume(vol, wrapper, html) {
    const theme = vol.theme || 'sea';
    const themeColor = 'var(--' + theme + ')';

    const prog = loadProgress();
    let content = '';

    /* cover */
    content += '<section class="cover vol-cover">';
    if (vol.constellation) {
      content += '<div class="constellation" style="color:var(--muted)">' + vol.constellation + '</div>';
    }
    content += '<h1 style="color:' + themeColor + '">' + vol.title + '</h1>';
    content += '<div class="vol-title">卷之' + vol.numShort + ' · ' + vol.subtitle + '</div>';
    if (vol.epigraph) {
      content += '<div class="epigraph">' + vol.epigraph.replace(/\n/g, '<br>') + '</div>';
    }
    content += '</section>';

    /* vol-nav */
    content += '<nav class="vol-nav">';
    state.manifest.volumes.forEach(v => {
      const cls = v.id === vol.id ? ' class="current"' : '';
      content += '<a' + cls + ' data-vol="' + v.id + '">卷之' + v.numShort + '</a>';
    });
    content += '</nav>';

    /* POV tabs — removed: notes auto-display when clues collected */

    /* recap */
    if (vol.recap) {
      content += '<div class="recap"><span class="recap-label" style="color:' + themeColor + '">前情提要</span>' + vol.recap + '</div>';
    }

    /* narrative */
    content += '<div class="narrative-body">';
    content += html;
    content += '</div>';

    /* footer */
    content += '<div class="volume-footer">';
    content += '<div class="next-vol">—— 卷' + vol.num + ' · 终 ——</div>';
    if (vol.preview) {
      content += '<div class="next-title" style="color:' + themeColor + '">' + vol.preview + '</div>';
    }
    content += '</div>';

    wrapper.innerHTML = content;

    /* post-render hooks */
    initVolNav(wrapper, vol);
    initTimeIndicator(wrapper, vol);
    initCharTags(wrapper);
    initClues(wrapper, vol, prog);
    initReadingProgressSimple(wrapper, vol, prog);
    initNoteUnlocking(wrapper, vol, prog);
    updateProgressDisplay();
  }

  /* ---- vol-nav 点击 ---- */
  function initVolNav(wrapper, vol) {
    wrapper.querySelectorAll('.vol-nav a').forEach(a => {
      a.onclick = function(e) {
        e.preventDefault();
        const vid = this.dataset.vol;
        if (vid && vid !== vol.id) navigateVol(vid);
      };
    });
  }

  /* ---- char-tags ---- */
  function initCharTags(wrapper) {
    wrapper.querySelectorAll('.char-tag').forEach(tag => {
      tag.onclick = function(e) {
        e.preventDefault();
        const pid = this.dataset.pid;
        if (pid) {
          window.open('characters/index.html#' + pid, '_blank');
        }
      };
    });
  }

  /* ---- clues / investigation mode ---- */
  function initClues(wrapper, vol, prog) {
    const allClues = wrapper.querySelectorAll('.clue');
    const allSections = vol.sections.length;
    const clueMap = {};       // sectionId → primary clues
    const nestedMap = {};    // sectionId → nested clues (inside POV notes)
    const collectedKey = 'guixu_clues_' + vol.id;
    
    const collected = DEBUG ? autoCollectAll(allClues) : loadCollectedClues(collectedKey);

    allClues.forEach((clue, idx) => {
      const section = clue.closest('.section');
      const sid = section ? section.dataset.sectionId : null;
      if (!sid) return;

      if (!clue.dataset.clueId) {
        clue.dataset.clueId = vol.id + '-c' + (idx + 1);
      }

      // Check if this clue is inside a perspective-note
      const isNested = !!clue.closest('.perspective-note');
      if (isNested) clue.dataset.nested = 'true';

      if (DEBUG) {
        clue.classList.add('collected');
        clue.classList.remove('reading-mode', 'investigate-mode');
      } else {
        clue.classList.add('reading-mode');
        if (collected[clue.dataset.clueId]) {
          clue.classList.add('collected');
        }
      }

      if (isNested) {
        if (!nestedMap[sid]) nestedMap[sid] = [];
        nestedMap[sid].push(clue);
      } else {
        if (!clueMap[sid]) clueMap[sid] = [];
        clueMap[sid].push(clue);
      }
    });

    wrapper._clueMap = clueMap;
    wrapper._nestedMap = nestedMap;
    wrapper._collectedKey = collectedKey;

    const allRead = allSections > 0 && Object.values(vol.sections).length >= allSections;
    buildInvestPanel(wrapper, vol, clueMap, collected, allRead);
  }

  function loadCollectedClues(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; } catch(e) { return {}; }
  }

  function autoCollectAll(clues) {
    const map = {};
    clues.forEach(c => { if (c.dataset.clueId) map[c.dataset.clueId] = true; });
    return map;
  }

  function saveCollectedClues(key, data) {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch(e) {}
  }

  function buildInvestPanel(wrapper, vol, clueMap, collected, allRead) {
    document.querySelectorAll('.invest-panel').forEach(el => el.remove());
    document.querySelectorAll('.clue-sidebar').forEach(el => el.remove());
    document.querySelectorAll('.clue-sidebar-toggle').forEach(el => el.remove());

    // ---- Bottom panel ----

    const panel = document.createElement('div');
    panel.className = 'invest-panel';
    panel.innerHTML = 
      '<span class="panel-title">调查笔记</span>' +
      '<div class="panel-clues" id="invest-clue-list"></div>' +
      '<button class="panel-toggle' + (wrapper._investMode ? ' active' : '') + '" id="invest-toggle">' +
        (wrapper._investMode ? '退出调查' : '调查模式') +
      '</button>';
    document.body.appendChild(panel);

    const clueList = panel.querySelector('#invest-clue-list');
    const toggleBtn = panel.querySelector('#invest-toggle');

    // Render collected clue chips
    function renderChips() {
      let html = '';
      Object.keys(clueMap).forEach(sid => {
        clueMap[sid].forEach(clue => {
          const cid = clue.dataset.clueId;
          if (collected[cid]) {
            html += '<span class="panel-clue-chip collected">' + (clue.textContent || '线索') + '</span>';
          }
        });
      });
      if (!html) html = '<span class="panel-clue-chip">尚未收集线索</span>';
      clueList.innerHTML = html;
    }
    renderChips();

    // Toggle investigation mode
    toggleBtn.onclick = function() {
      const mode = !wrapper._investMode;
      wrapper._investMode = mode;

      // Only allow if all sections read
      if (mode) {
        const readSections = loadProgress();
        const readCount = vol.sections.filter(s => readSections[s.id || (vol.id + '-s' + s.num)]).length;
        // Count from prog
        const prog = loadProgress();
        const totalRead = vol.sections.filter(s => prog[vol.id + '-s' + s.num]).length;
        if (totalRead < vol.sections.length) {
          showToast('请先读完本卷的全部章节');
          wrapper._investMode = false;
          this.classList.remove('active');
          return;
        }
      }

      this.textContent = mode ? '退出调查' : '调查模式';
      this.classList.toggle('active', mode);
      panel.classList.toggle('visible', mode || Object.keys(collected).length > 0);

      // Update sidebar toggle visibility
      if (wrapper._updateToggleVis) wrapper._updateToggleVis();

      // Update clue classes (primary + nested in unlocked notes)
      Object.values(clueMap).forEach(arr => arr.forEach(clue => {
        clue.classList.remove('reading-mode', 'investigate-mode');
        if (mode) {
          // In investigation mode: nested clues only interactive if their parent note is unlocked
          if (clue.dataset.nested) {
            const parentNote = clue.closest('.perspective-note');
            if (parentNote && parentNote.classList.contains('unlocked')) {
              clue.classList.add(collected[clue.dataset.clueId] ? 'collected' : 'investigate-mode');
            } else {
              clue.classList.add('reading-mode'); // still hidden, not interactive
            }
          } else {
            clue.classList.add(collected[clue.dataset.clueId] ? 'collected' : 'investigate-mode');
          }
        } else {
          clue.classList.add(collected[clue.dataset.clueId] ? 'collected' : 'reading-mode');
        }
      }));
    };

    // Show panel if has collected clues or in investigate mode
    if (wrapper._investMode || Object.keys(collected).length > 0) {
      panel.classList.add('visible');
      if (wrapper._investMode) {
        toggleBtn.textContent = '退出调查';
        toggleBtn.classList.add('active');
      }
    }

    wrapper._investPanel = panel;

    // ---- Clue sidebar ----
    const sideToggle = document.createElement('button');
    sideToggle.className = 'clue-sidebar-toggle';
    sideToggle.textContent = '☰';
    sideToggle.title = '线索清单';
    document.body.appendChild(sideToggle);

    const sidebar = document.createElement('div');
    sidebar.className = 'clue-sidebar';
    sidebar.innerHTML = '<h3>线索清单</h3><div id="clue-sidebar-list"></div>';
    document.body.appendChild(sidebar);
    const sidebarList = sidebar.querySelector('#clue-sidebar-list');

    function renderSidebarClues() {
      let html = '';
      const volSections = vol.sections;
      volSections.forEach((sec, si) => {
        const sid = vol.id + '-s' + (si + 1);
        const secClues = clueMap[sid];
        if (!secClues || secClues.length === 0) return;
        html += '<div style="font-size:0.62rem;color:var(--muted);margin:0.6rem 0 0.3rem;opacity:0.5">' + 
          sec.title + ' · ' + sec.time.split('·')[1].trim() + '</div>';
        secClues.forEach(clue => {
          const cid = clue.dataset.clueId;
          const isCollected = !!collected[cid];
          html += '<span class="clue-item' + (isCollected ? ' collected' : '') + 
            '" data-target="' + cid + '">' +
            (isCollected ? '<span class="clue-label">✓</span>' : '<span class="clue-label">○</span>') +
            (clue.textContent || '线索') + '</span>';
        });
      });
      if (!html) html = '<div class="clue-empty">本卷暂无线索</div>';
      sidebarList.innerHTML = html;

      // Click to scroll
      sidebarList.querySelectorAll('.clue-item').forEach(item => {
        item.onclick = function() {
          const cid = item.dataset.target;
          const clue = wrapper.querySelector('.clue[data-clue-id="' + cid + '"]');
          if (clue) {
            clue.scrollIntoView({ behavior: 'smooth', block: 'center' });
            // Brief highlight pulse
            clue.style.boxShadow = '0 0 12px rgba(201,168,76,0.5)';
            setTimeout(() => { clue.style.boxShadow = ''; }, 1500);
          }
        };
      });
    }
    renderSidebarClues();

    // Toggle button
    let sidebarOpen = false;
    sideToggle.onclick = function() {
      sidebarOpen = !sidebarOpen;
      sidebar.classList.toggle('visible', sidebarOpen);
      sideToggle.textContent = sidebarOpen ? '✕' : '☰';
      if (sidebarOpen) {
        sideToggle.classList.add('visible');
        renderSidebarClues(); // refresh on open
      }
    };

    // Show toggle when investigation mode active or clues collected
    function updateToggleVisibility() {
      const show = wrapper._investMode || Object.keys(collected).length > 0;
      sideToggle.classList.toggle('visible', show);
    }
    updateToggleVisibility();

    wrapper._clueSidebar = sidebar;
    wrapper._clueSidebarToggle = sideToggle;
    wrapper._renderSidebarClues = renderSidebarClues;
    wrapper._updateToggleVis = updateToggleVisibility;

    // ---- Clue click handler + tooltip ----
    Object.values(clueMap).forEach(arr => arr.forEach(clue => {
      // Tooltip on hover (investigation mode only)
      clue.addEventListener('mouseenter', function() {
        if (!wrapper._investMode) return;
        tooltip.textContent = collected[clue.dataset.clueId] 
          ? '已收集 · ' + (clue.textContent || '')
          : '点击收集线索';
        tooltip.classList.add('show');
      });
      clue.addEventListener('mousemove', function(e) {
        tooltip.style.left = (e.clientX + 15) + 'px';
        tooltip.style.top = (e.clientY - 30) + 'px';
      });
      clue.addEventListener('mouseleave', function() {
        tooltip.classList.remove('show');
      });

      clue.onclick = function() {
        if (!wrapper._investMode) return;
        const cid = clue.dataset.clueId;
        if (collected[cid]) return; // already collected

        collected[cid] = true;
        clue.classList.remove('investigate-mode');
        clue.classList.add('collected');
        saveCollectedClues(wrapper._collectedKey, collected);
        panel.classList.add('visible');
        renderChips();

        // Refresh sidebar
        if (wrapper._renderSidebarClues) wrapper._renderSidebarClues();
        if (wrapper._updateToggleVis) wrapper._updateToggleVis();

        // Check if any section fully collected → unlock notes
        checkSectionUnlocks(wrapper, vol, clueMap, collected);
      };
    }));
  }

  function checkSectionUnlocks(wrapper, vol, clueMap, collected) {
    const povRevealed = loadPovRevealed();
    const volKey = vol.id;
    let anyUnlocked = false;

    Object.keys(clueMap).forEach(sid => {
      const sectionClues = clueMap[sid];
      // Only check PRIMARY (non-nested) clues for initial unlock
      const primaryClues = sectionClues.filter(c => !c.dataset.nested);
      const allPrimaryCollected = primaryClues.length > 0 && primaryClues.every(c => collected[c.dataset.clueId]);
      if (!allPrimaryCollected) return;

      const section = wrapper.querySelector('.section[data-section-id="' + sid + '"]');
      if (!section) return;

      // Unlock shallow POV notes (those without data-layer="deep")
      const shallowNotes = section.querySelectorAll('.perspective-note:not([data-layer="deep"])');
      shallowNotes.forEach(note => {
        if (!note.classList.contains('unlocked')) {
          note.classList.add('unlocked', 'visible');
          note.style.display = 'block';
          anyUnlocked = true;
          const pov = note.dataset.pov;
          if (pov) {
            if (!povRevealed[volKey]) povRevealed[volKey] = {};
            povRevealed[volKey][pov] = true;
          }
        }
      });

      // Expose nested clues in unlocked notes for investigation
      if (wrapper._investMode) {
        const nestedClues = section.querySelectorAll('.perspective-note.unlocked .clue');
        nestedClues.forEach(c => {
          c.classList.remove('reading-mode');
          c.classList.add('investigate-mode');
        });
      }

      // Check if ALL clues (primary + nested) are collected → unlock deep notes
      const allClues = sectionClues;
      const allCollected = allClues.length > 0 && allClues.every(c => collected[c.dataset.clueId]);
      if (allCollected) {
        const deepNotes = section.querySelectorAll('.perspective-note[data-layer="deep"]');
        deepNotes.forEach(note => {
          if (!note.classList.contains('unlocked')) {
            note.classList.add('unlocked', 'visible');
            note.style.display = 'block';
            anyUnlocked = true;
          }
        });
      }
    });

    if (anyUnlocked) {
      savePovRevealed(povRevealed);
      showToast('✦ 解锁了新的视角片段');
    }
  }

  function showToast(msg) {
    const toast = document.createElement('div');
    toast.className = 'pov-toast';
    toast.innerHTML = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 100);
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 600); }, 4000);
  }

  /* ---- OLD CLUES (removed) ---- */

  /* ---- simple reading progress (no auto-unlock) ---- */
  function initReadingProgressSimple(wrapper, vol, prog) {
    const sections = wrapper.querySelectorAll('.section');
    const progressBar = document.createElement('div');
    progressBar.className = 'section-progress-bar';
    progressBar.innerHTML = '<div class="section-progress-fill"></div>';
    wrapper.insertBefore(progressBar, wrapper.firstChild);
    const fillEl = progressBar.querySelector('.section-progress-fill');

    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const sid = entry.target.dataset.sectionId;
        if (!sid) return;
        if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
          prog[sid] = true;
          saveProgress(prog);
          updateProgressDisplay();
        }
      });
      let count = 0;
      sections.forEach(s => { if (prog[s.dataset.sectionId]) count++; });
      fillEl.style.width = (count / sections.length * 100) + '%';
    }, { threshold: [0.5] });

    sections.forEach(s => {
      if (!s.dataset.sectionId) return;
      observer.observe(s);
    });
  }

  /* ---- POV reveal toast ---- */
  function showPovToast(povCode, sectionTime) {
    const ch = (state.manifest && state.manifest.characters) 
      ? state.manifest.characters[povCode] : null;
    if (!ch) return;

    const timeStr = sectionTime || '';
    
    const toast = document.createElement('div');
    toast.className = 'pov-toast';
    toast.innerHTML = '<span class="pov-toast-icon">✦</span> 发现「' + ch.name + '」的记忆片段' +
      (timeStr ? '<span class="pov-toast-time">' + timeStr + '</span>' : '');
    toast.onclick = function() {
      const bar = document.querySelector('#pov-bar-el');
      if (bar) {
        const tab = bar.querySelector('.pov-tab[data-pov="' + povCode + '"]');
        if (tab) tab.click();
      }
      toast.remove();
    };
    document.body.appendChild(toast);
    setTimeout(() => { toast.classList.add('show'); }, 100);
    setTimeout(() => { toast.classList.remove('show'); setTimeout(() => toast.remove(), 600); }, 7000);
  }

  /* ---- note unlocking ---- */
  function initNoteUnlocking(wrapper, vol, prog) {
    const notes = wrapper.querySelectorAll('.perspective-note');
    const povRevealed = loadPovRevealed();
    const volKey = vol.id;

    if (DEBUG) {
      // Debug: unlock all, reveal all POV tabs
      notes.forEach(note => {
        note.classList.add('unlocked', 'visible');
        note.classList.remove('locked');
        note.style.display = 'block';
        const pov = note.dataset.pov;
        if (pov && (!povRevealed[volKey] || !povRevealed[volKey][pov])) {
          if (!povRevealed[volKey]) povRevealed[volKey] = {};
          povRevealed[volKey][pov] = true;
        }
      });
      savePovRevealed(povRevealed);

      // Add prerequisite labels
      if (wrapper._clueMap) {
        notes.forEach(note => {
          const sid = note.dataset.sectionId;
          const clues = wrapper._clueMap[sid];
          if (clues && clues.length) {
            const label = document.createElement('div');
            label.className = 'note-debug-label';
            label.textContent = '前置线索：';
            clues.forEach((clue, i) => {
              const span = document.createElement('span');
              span.className = 'debug-clue-link';
              span.textContent = (clue.textContent || '线索').slice(0, 12);
              span.title = '点击跳转至线索位置';
              span.dataset.target = clue.dataset.clueId;
              span.onclick = function(e) {
                e.stopPropagation();
                const target = wrapper.querySelector('.clue[data-clue-id="' + this.dataset.target + '"]');
                if (target) {
                  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  target.style.boxShadow = '0 0 16px rgba(201,168,76,0.7)';
                  setTimeout(() => { target.style.boxShadow = ''; }, 2000);
                }
              };
              label.appendChild(span);
              if (i < clues.length - 1) {
                label.appendChild(document.createTextNode(' · '));
              }
            });
            note.insertBefore(label, note.firstChild);
          }
        });
      }
      return;
    }

    // Normal mode
    notes.forEach(note => {
      note.style.display = 'none';
      note.classList.remove('visible', 'unlocked');
      note.classList.add('locked');
    });

    const collected = loadCollectedClues('guixu_clues_' + vol.id);
    if (wrapper._clueMap && Object.keys(collected).length > 0) {
      checkSectionUnlocks(wrapper, vol, wrapper._clueMap, collected);
    }
  }

  /* ---- time indicator ---- */
  function shichenMarksHTML() {
    const names = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    let html = '';
    const r = 82; // outside the 150px clock face
    names.forEach((name, i) => {
      const angleDeg = i * 30; // 子 at 0° (top), 丑 30°, etc.
      const rad = angleDeg * Math.PI / 180;
      const x = 75 + r * Math.sin(rad);
      const y = 75 - r * Math.cos(rad);
      let cls = 'time-label-mark';
      if (i === 0) cls += ' midnight';   // 子
      if (i === 6) cls += ' noon';        // 午
      if (i === 3) cls += ' dawn';        // 卯
      if (i === 9) cls += ' dusk';        // 酉
      html += '<span class="' + cls + '" style="left:' + x + 'px;top:' + y + 'px">' + name + '</span>';
    });
    return html;
  }

  function shichenToAngle(hour) {
    const map = {
      '子时': 0, '丑时': 30, '寅时': 60, '卯时': 90,
      '辰时': 120, '巳时': 150, '午时': 180, '未时': 210,
      '申时': 240, '酉时': 270, '戌时': 300, '亥时': 330
    };
    const match = hour.match(/(子|丑|寅|卯|辰|巳|午|未|申|酉|戌|亥)时/);
    if (!match) return 90;
    let angle = map[match[0]] || 90;
    if (hour.includes('末')) angle += 12;
    else if (hour.includes('初')) angle -= 6;
    // Handle ranges like "未时至酉时" → use midpoint
    if (hour.match(/时.*至.*时/)) {
      const m2 = hour.match(/至.*?(子|丑|寅|卯|辰|巳|午|未|申|酉|戌|亥)时/);
      if (m2) {
        const end = map[m2[1]+'时'] || angle;
        angle = (angle + end) / 2;
      }
    }
    return angle;
  }

  function initTimeIndicator(wrapper, vol) {
    // Remove any existing
    document.querySelectorAll('.time-indicator').forEach(el => el.remove());
    
    const indicator = document.createElement('div');
    indicator.className = 'time-indicator';
    indicator.innerHTML = '<span class="time-label">当前时间</span>';
    document.body.appendChild(indicator);

    const sections = wrapper.querySelectorAll('.section');
    const observer = new IntersectionObserver((entries) => {
      let activeTime = '';
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.3) {
          const timeEl = entry.target.querySelector('.section-time');
          if (timeEl) activeTime = timeEl.textContent;
        }
      });
      if (activeTime) {
        const parts = activeTime.split(' · ');
        const datePart = parts[0] || '';
        const hourPart = parts[1] || '';
        const angle = shichenToAngle(hourPart);

        indicator.innerHTML =
          '<div class="time-face" style="--hand-angle:' + angle + 'deg">' +
            shichenMarksHTML() +
          '</div>' +
          '<div class="time-info">' +
            '<span class="time-date">' + datePart + '</span>' +
            '<span class="time-hour">' + hourPart + '</span>' +
            '<span class="time-label">当前时间</span>' +
          '</div>';
        indicator.classList.add('visible');
      }
    }, { threshold: [0.3] });

    sections.forEach(s => {
      if (!s.dataset.sectionId) return;
      observer.observe(s);
    });

    // Hide when scrolling above all sections
    const coverCheck = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
          indicator.classList.remove('visible');
        }
      });
    }, { threshold: [0.5] });
    const coverEl = wrapper.querySelector('.vol-cover');
    if (coverEl) coverCheck.observe(coverEl);
  }

  /* ---- debug editor ---- */
  function initDebugEditor() {
    const API = '/api';
    let currentVol = null;
    let selectionToolbar = null;

    function getCurrentVolId() {
      if (state.currentVol) return state.currentVol.id;
      const hash = location.hash;
      const m = hash.match(/vol-(vol-\d+)/);
      return m ? m[1] : null;
    }

    /* ===== Floating selection toolbar ===== */
    function createSelectionToolbar() {
      if (selectionToolbar) return selectionToolbar;
      selectionToolbar = document.createElement('div');
      selectionToolbar.className = 'selection-toolbar';
      selectionToolbar.innerHTML = `
        <button class="sel-btn sel-btn-clue">🔍 标记线索</button>
        <button class="sel-btn sel-btn-require">🔗 设为前置</button>
        <button class="sel-btn sel-btn-note">📝 新建标注</button>
      `;
      document.body.appendChild(selectionToolbar);

      selectionToolbar.querySelector('.sel-btn-clue').onclick = function() {
        const sel = window.getSelection();
        const text = sel.toString().trim();
        if (!text) return;
        var anchorNode = sel.anchorNode;
        var pEl = anchorNode ? anchorNode.parentElement : null;
        while (pEl && pEl.tagName !== 'P') pEl = pEl.parentElement;
        var paragraphText = pEl ? pEl.innerHTML : text;
        var section = anchorNode ? anchorNode.parentElement.closest('.section') : null;
        var sid = section ? section.dataset.sectionId : '';
        var volId = getCurrentVolId();
        hideSelectionToolbar();
        showEditor('标记线索 — 在段落中包裹 <span class="clue">文本</span>', [
          { label: '选中文本（参考）', value: text, key: 'selected', readonly: true, small: true },
          { label: '段落内容（直接编辑：把想标记的文字用 <span class="clue"> 和 </span> 包起来）', value: paragraphText, key: 'html', textarea: true },
        ], function(data) {
          var clueId = volId + '-c-' + Date.now();
          // Auto-wrap if user hasn't manually added clue span yet
          var html = data.html;
          if (html.indexOf('<span class="clue"') === -1) {
            html = html.replace(text, '<span class="clue" data-clue-id="' + clueId + '">' + text + '</span>');
          }
          // Ensure auto-generated clue-id if missing
          if (html.indexOf('data-clue-id') === -1 && html.indexOf('class="clue"') !== -1) {
            html = html.replace('class="clue"', 'class="clue" data-clue-id="' + clueId + '"');
          }
          postAPI('/save-paragraph', {
            vol: volId, sectionId: sid,
            searchText: text, paragraphHtml: html
          }).then(() => location.reload());
        });
      };

      selectionToolbar.querySelector('.sel-btn-require').onclick = function() {
        const sel = window.getSelection();
        const text = sel.toString().trim();
        if (!text) return;
        var section = sel.anchorNode ? sel.anchorNode.parentElement.closest('.section') : null;
        var sid = section ? section.dataset.sectionId : '';
        // Find all clue IDs in this section
        var clueIds = [];
        if (section) {
          section.querySelectorAll('.clue').forEach(function(c) {
            if (c.dataset.clueId) clueIds.push(c.dataset.clueId);
          });
        }
        hideSelectionToolbar();
        showEditor('设为前置线索 — 选中的视角标注将依赖此线索解锁', [
          { label: '章节', value: sid, key: 'sid', readonly: true },
          { label: '选中文本（将作为线索）', value: text, key: 'selected', readonly: true },
          { label: '目标标注章节', value: sid, key: 'targetSid' },
          { label: '目标标注序号（0开始）', value: '0', key: 'noteIndex' }
        ], function(data) {
          // First wrap the selected text as a clue, then set it as prerequisite
          var volId = getCurrentVolId();
          postAPI('/wrap-and-link', {
            vol: volId, sectionId: data.sid,
            wrapText: data.selected,
            targetSectionId: data.targetSid,
            targetNoteIndex: parseInt(data.noteIndex || '0')
          }).then(() => location.reload());
        });
      };

      selectionToolbar.querySelector('.sel-btn-note').onclick = function() {
        var section = window.getSelection().anchorNode ? 
          window.getSelection().anchorNode.parentElement.closest('.section') : null;
        var sid = section ? section.dataset.sectionId : '';
        var volId = getCurrentVolId();
        hideSelectionToolbar();
        showEditor('新建视角标注', [
          { label: '标签', value: '角色名 · 标题', key: 'label' },
          { label: 'POV代码', value: 'yuanze', key: 'pov', small: true },
          { label: '内容', value: '角色内心文本...', key: 'content', textarea: true },
          { label: '深层标注', value: false, key: 'deep', checkbox: true }
        ], function(data) {
          postAPI('/save-note', {
            vol: volId, sectionId: sid, pov: data.pov,
            label: data.label, content: data.content,
            noteIndex: -1, deep: data.deep === 'true' || data.deep === true
          }).then(() => location.reload());
        });
      };

      return selectionToolbar;
    }

    function showSelectionToolbar(x, y) {
      var tb = createSelectionToolbar();
      tb.style.left = x + 'px';
      tb.style.top = (y - 50) + 'px';
      tb.classList.add('visible');
    }

    function hideSelectionToolbar() {
      if (selectionToolbar) selectionToolbar.classList.remove('visible');
    }

    document.addEventListener('mouseup', function(e) {
      setTimeout(function() {
        const sel = window.getSelection();
        const text = sel.toString().trim();
        if (text && text.length >= 1 && text.length < 200) {
          const range = sel.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          showSelectionToolbar(
            rect.left + rect.width / 2 - 120,
            rect.top + window.scrollY
          );
        } else {
          hideSelectionToolbar();
        }
      }, 100);
    });

    document.addEventListener('mousedown', function(e) {
      if (selectionToolbar && !selectionToolbar.contains(e.target)) {
        hideSelectionToolbar();
      }
    });

    /* ===== Edit buttons on existing clues ===== */
    function addEditButtons() {
      document.querySelectorAll('.clue').forEach(clue => {
        if (clue.dataset._hasEditBtn) return;
        clue.dataset._hasEditBtn = '1';
        const btn = document.createElement('span');
        btn.className = 'debug-edit-btn';
        btn.textContent = '✎';
        btn.title = '编辑线索';
        btn.onclick = function(e) {
          e.stopPropagation(); e.preventDefault();
          const text = clue.textContent;
          const id = clue.dataset.clueId || '';
          const sid = clue.closest('.section') ? clue.closest('.section').dataset.sectionId : '';
          showEditor('编辑线索', [
            { label: '线索文本', value: text, key: 'text' },
            { label: '线索ID', value: id, key: 'id', readonly: true, small: true },
            { label: '所属章节', value: sid, key: 'sid', readonly: true, small: true }
          ], function(data) {
            const volId = getCurrentVolId();
            postAPI('/save-clue', {
              vol: volId, sectionId: data.sid,
              oldText: text, newText: data.text
            }).then(() => location.reload());
          }, function() {
            // Remove: unwrap the clue span, keeping text
            if (confirm('移除线索标记，文本内容保留？')) {
              const volId = getCurrentVolId();
              postAPI('/remove-clue', {
                vol: volId, sectionId: sid,
                clueId: id, innerText: text
              }).then(() => location.reload());
            }
          });
        };
        clue.appendChild(btn);
      });
    }

    /* Edit buttons on POV notes */
    function addNoteEditButtons() {
      document.querySelectorAll('.perspective-note').forEach((note, idx) => {
        if (note.dataset._hasEditBtn) return;
        note.dataset._hasEditBtn = '1';
        const btn = document.createElement('span');
        btn.className = 'debug-edit-btn note-edit-btn';
        btn.textContent = '✎';
        btn.title = '编辑标注';
        btn.onclick = function(e) {
          e.stopPropagation(); e.preventDefault();
          const label = note.querySelector('.note-label');
          const labelText = label ? label.textContent : '';
          const pov = note.dataset.pov || '';
          const sid = note.dataset.sectionId || '';
          const deep = note.dataset.layer === 'deep';
          // Extract content (everything after note-label span)
          let content = note.innerHTML;
          if (label) content = content.replace(label.outerHTML, '').trim();
          showEditor('编辑视角标注', [
            { label: 'POV代码', value: pov, key: 'pov' },
            { label: '标签', value: labelText, key: 'label', placeholder: '角色名 · 标题' },
            { label: '内容(HTML)', value: content, key: 'content', textarea: true },
            { label: '深层标注', value: deep, key: 'deep', checkbox: true },
            { label: '标注序号', value: idx, key: 'noteIndex', readonly: true, hidden: true }
          ], function(data) {
            const volId = getCurrentVolId();
            postAPI('/save-note', {
              vol: volId, sectionId: sid, pov: data.pov,
              label: data.label, content: data.content,
              noteIndex: parseInt(data.noteIndex || '0'), deep: data.deep === 'true' || data.deep === true
            }).then(() => location.reload());
          }, null, {
            clueList: getSectionClues(sid),
            sectionId: sid
          });
        };
        note.appendChild(btn);
        note.style.position = note.style.position || 'relative';
      });
    }

    /* Add clue button */
    document.getElementById('debug-add-clue-btn').onclick = function() {
      const sel = window.getSelection().toString().trim();
      const volId = getCurrentVolId();
      var anchorNode = window.getSelection().anchorNode;
      // Find the closest <p> parent
      var pEl = anchorNode ? anchorNode.parentElement : null;
      while (pEl && pEl.tagName !== 'P') pEl = pEl.parentElement;
      var paragraphText = pEl ? pEl.innerHTML : sel;
      var section = anchorNode ? anchorNode.parentElement.closest('.section') : null;
      var sid = section ? section.dataset.sectionId : '';
      
      showEditor('添加线索 — 在下方段落中手动包裹 <span class="clue">文本</span>', [
        { label: '所属章节', value: sid, key: 'sid', readonly: true },
        { label: '选中文本（供参考）', value: sel, key: 'selected', readonly: true },
        { label: '段落HTML（手动包裹线索）', value: paragraphText, key: 'html', textarea: true },
        { label: '线索ID（可选）', value: '', key: 'clueId' }
      ], function(data) {
        postAPI('/add-clue', {
          vol: volId, sectionId: data.sid,
          paragraphHtml: data.html, searchText: data.selected, clueId: data.clueId
        }).then(() => location.reload());
      });
    };

    /* Add note button */
    document.getElementById('debug-add-note-btn').onclick = function() {
      const volId = getCurrentVolId();
      var sids = [];
      document.querySelectorAll('.section').forEach(function(s) {
        sids.push(s.dataset.sectionId || '');
      });
      showEditor('添加视角标注', [
        { label: '章节ID', value: sids.join(', '), key: 'sid', placeholder: 'vol-1-s1' },
        { label: 'POV代码', value: 'yuanze', key: 'pov', placeholder: 'yuanze/huijin/shouzheng/bochuan' },
        { label: '标签', value: '角色名 · 标题', key: 'label' },
        { label: '内容', value: '角色内心文本...', key: 'content', textarea: true },
        { label: '深层标注', value: false, key: 'deep', checkbox: true },
        { label: '标注序号(-1=新增)', value: -1, key: 'noteIndex', hidden: true }
      ], function(data) {
        postAPI('/save-note', {
          vol: volId, sectionId: data.sid, pov: data.pov,
          label: data.label, content: data.content,
          noteIndex: -1, deep: data.deep === 'true' || data.deep === true
        }).then(() => location.reload());
      });
    };

    /* Regenerate all button */
    document.getElementById('debug-regen-btn').onclick = function() {
      if (confirm('将重新生成全部 content-data.js 和 manifest-data.js，继续？')) {
        postAPI('/regenerate-all', {}).then(r => {
          alert('已重生 ' + JSON.stringify(r.results));
          location.reload();
        });
      }
    };

    /* Get all clues in a section */
    function getSectionClues(sid) {
      var section = document.querySelector('.section[data-section-id="' + sid + '"]');
      if (!section) return [];
      var clues = [];
      section.querySelectorAll('.clue').forEach(function(c) {
        clues.push({ text: c.textContent.trim(), id: c.dataset.clueId || '' });
      });
      return clues;
    }

    /* Re-add buttons after content loads */
    const origRenderVolume = renderVolume;
    // Use MutationObserver instead of patching
    setInterval(function() {
      currentVol = getCurrentVolId();
      if (currentVol) {
        addEditButtons();
        addNoteEditButtons();
      }
    }, 2000);

    /* API helper */
    function postAPI(path, data) {
      return fetch(API + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      }).then(r => r.json()).then(r => {
        if (r.error) throw new Error(r.error);
        return r;
      }).catch(function(e) {
        alert('API错误: ' + e.message + '\n请确保使用了 server.py 启动服务器');
        throw e;
      });
    }

    /* Editor modal */
    function showEditor(title, fields, onSave, onRemove, extras) {
      // Remove existing
      document.querySelectorAll('.debug-editor-overlay').forEach(e => e.remove());
      
      var overlay = document.createElement('div');
      overlay.className = 'debug-editor-overlay';
      
      var html = '<div class="debug-editor"><h3>' + title + '</h3>';
      fields.forEach(function(f) {
        if (f.hidden) return;
        html += '<label>' + f.label;
        if (f.checkbox) {
          html += '<input type="checkbox" data-key="' + f.key + '"' + (f.value ? ' checked' : '') + '>';
        } else if (f.textarea) {
          html += '<textarea data-key="' + f.key + '" rows="6" placeholder="' + (f.placeholder || '') + '">' + (f.value || '') + '</textarea>';
        } else {
          html += '<input type="text" data-key="' + f.key + '" value="' + (f.value || '') + '" placeholder="' + (f.placeholder || '') + '"' + (f.readonly ? ' readonly' : '') + (f.small ? ' style="max-width:120px"' : '') + '>';
        }
        html += '</label>';
      });
      
      if (extras && extras.clueList && extras.clueList.length > 0) {
        html += '<div class="debug-clue-list"><span style="font-size:0.65rem;color:var(--muted);display:block;margin-bottom:0.3rem">本章节线索（点击 ✕ 移除）</span>';
        extras.clueList.forEach(function(c) {
          html += '<div class="debug-clue-chip-removable"><span>' + (c.text || '线索').slice(0, 24) + '</span><button class="debug-clue-remove-chip" data-clue-id="' + (c.id || '') + '" data-clue-text="' + (c.text || '') + '">✕</button></div>';
        });
        html += '</div>';
      }
      
      html += '<div class="debug-editor-actions">';
      if (onRemove) html += '<button class="debug-editor-remove">移除线索</button>';
      html += '<button class="debug-editor-save">保存</button><button class="debug-editor-cancel">取消</button>';
      html += '</div>';
      html += '</div>';
      overlay.innerHTML = html;
      document.body.appendChild(overlay);
      
      overlay.querySelector('.debug-editor-save').onclick = function() {
        var data = {};
        fields.forEach(function(f) {
          var el = overlay.querySelector('[data-key="' + f.key + '"]');
          if (el) {
            data[f.key] = f.checkbox ? el.checked : el.value;
          } else {
            data[f.key] = f.value;
          }
        });
        overlay.remove();
        onSave(data);
      };
      overlay.querySelector('.debug-editor-cancel').onclick = function() { overlay.remove(); };
      overlay.querySelectorAll('.debug-clue-remove-chip').forEach(function(btn) {
        btn.onclick = function(e) {
          e.stopPropagation();
          if (confirm('移除线索 "' + (this.dataset.clueText || '').slice(0, 20) + '"？文本保留')) {
            postAPI('/remove-clue', {
              vol: getCurrentVolId(),
              sectionId: (extras && extras.sectionId) || '',
              clueId: this.dataset.clueId,
              innerText: this.dataset.clueText
            }).then(function() { location.reload(); });
          }
        };
      });
      var removeBtn = overlay.querySelector('.debug-editor-remove');
      if (removeBtn && onRemove) {
        removeBtn.onclick = function() { overlay.remove(); onRemove(); };
      }
      overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    }
  }
  menuBtn.onclick = function() {
    sidebar.classList.toggle('collapsed');
  };

  document.addEventListener('click', function(e) {
    if (!sidebar.classList.contains('collapsed') &&
        !sidebar.contains(e.target) &&
        e.target !== menuBtn) {
      sidebar.classList.add('collapsed');
    }
  });

  /* ---- 重置进度 ---- */
  resetBtn.onclick = function() {
    if (confirm('确定要重置所有阅读进度、线索和视角解锁吗？')) {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(POV_KEY);
      // Clear all clue keys
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('guixu_clues_')) localStorage.removeItem(k);
      }
      updateProgressDisplay();
      navigateHome();
    }
  };

  /* ---- history ---- */
  window.addEventListener('popstate', function(e) {
    if (e.state && e.state.page === 'vol' && e.state.vol) {
      navigateVol(e.state.vol);
    } else {
      navigateHome();
    }
  });

  /* ---- 启动 ---- */
  function bootstrap() {
    if (DEBUG) {
      const bar = document.createElement('div');
      bar.className = 'debug-bar';
      bar.innerHTML = '调试模式：全部线索已高亮 · 全部视角已解锁 · 标注前置线索 <span style="margin-left:1rem;opacity:0.6">|</span> <button id="debug-add-clue-btn" style="background:none;border:1px solid var(--accent);color:var(--accent);cursor:pointer;padding:0.1rem 0.4rem;border-radius:2px;font-size:0.6rem">+ 添加线索</button> <button id="debug-add-note-btn" style="background:none;border:1px solid var(--accent2);color:var(--accent2);cursor:pointer;padding:0.1rem 0.4rem;border-radius:2px;font-size:0.6rem">+ 添加标注</button> <button id="debug-regen-btn" style="background:none;border:1px solid var(--muted);color:var(--muted);cursor:pointer;padding:0.1rem 0.4rem;border-radius:2px;font-size:0.6rem">↻ 全部重生</button>';
      document.body.appendChild(bar);
      document.body.style.paddingTop = '84px';
      initDebugEditor();
    }
    // Handle static fallback links first (before manifest loads)
    document.querySelectorAll('#vol-grid-static .vol-card').forEach(card => {
      card.onclick = function(e) {
        e.preventDefault();
        const href = this.getAttribute('href');
        const m = href && href.match(/vol-(vol-\d+)$/);
        if (m) {
          const volId = m[1];
          if (state.manifest) {
            navigateVol(volId);
          } else {
            // Manifest not loaded yet - wait and retry via hash
            location.hash = '#vol-' + volId;
            loadManifest().then(() => navigateVol(volId));
          }
        }
      };
    });

    const hash = location.hash;
    const volMatch = hash.match(/^#vol-(vol-\d+)$/);
    loadManifest().then(() => {
      if (volMatch) {
        const volId = volMatch[1];
        const vol = state.manifest.volumes.find(v => v.id === volId);
        if (vol) {
          navigateVol(volId);
        } else {
          navigateHome();
        }
      } else {
        navigateHome();
      }
    });
  }

  bootstrap();
})();

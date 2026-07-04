/* 青龙屿 · 4th — 解析器引擎 */

(function() {
  const DEBUG = location.search.includes('debug');
  const API = '/api/content/';
  const CK = '4th_clues_';
  const STORE = { manifest: null, current: null, collected: {} };

  const $ = s => document.querySelector(s);
  const main = $('#main-content');
  const cover = $('#cover-section');
  const volIndex = $('#volume-index');
  const headerTitle = $('#header-title');
  const sidebar = $('#sidebar');
  const volList = $('#volume-list');
  const tooltip = $('#tooltip');

  /* ---- manifest ---- */
  fetch('/api/manifest').then(r => r.json()).then(m => {
    STORE.manifest = m;
    renderSidebar();
    renderHome();
  });

  function renderSidebar() {
    let h = '';
    STORE.manifest.volumes.forEach(v => {
      h += '<a class="vol-link" data-vid="' + v.id + '">卷之' + v.num + ' · ' + v.title + '</a>';
    });
    volList.innerHTML = h;
    $('#sidebar-home').onclick = navigateHome;
    volList.querySelectorAll('.vol-link').forEach(a => a.onclick = () => navigateVol(a.dataset.vid));
  }

  function renderHome() {
    cover.style.display = 'flex';
    volIndex.style.display = 'block';
    main.querySelectorAll('.vol-content').forEach(e => e.remove());
    let h = '';
    STORE.manifest.volumes.forEach(v => {
      h += '<a class="vol-card" data-vid="' + v.id + '">卷之' + v.num + ' · ' + v.title + '</a>';
    });
    volIndex.innerHTML = h;
    volIndex.querySelectorAll('.vol-card').forEach(c => c.onclick = () => navigateVol(c.dataset.vid));
  }

  function navigateHome() {
    STORE.current = null;
    history.pushState({}, '', '#');
    renderHome();
    sidebar.classList.add('collapsed');
  }

  function navigateVol(vid) {
    const v = STORE.manifest.volumes.find(x => x.id === vid);
    if (!v) return;
    STORE.current = v;
    // Grab anchor BEFORE pushState overwrites the hash
    const anchor = location.hash.split('__')[1] || '';
    history.pushState({}, '', '#vol-' + vid);
    headerTitle.textContent = '卷之' + v.num + ' · ' + v.title;
    cover.style.display = 'none';
    volIndex.style.display = 'none';
    sidebar.classList.add('collapsed');
    main.querySelectorAll('.vol-content').forEach(e => e.remove());

    const w = document.createElement('div'); w.className = 'vol-content';
    w.innerHTML = '<div class="loading">载入中……</div>';
    main.appendChild(w);

    // Load collected state
    const ck = CK + vid;
    try { STORE.collected = JSON.parse(localStorage.getItem(ck)) || {}; } catch(e) { STORE.collected = {}; }

    fetch(API + vid).then(r => r.json()).then(data => {
      if (data.error) { w.innerHTML = '<div class="loading">内容加载失败</div>'; return; }
      renderVolume(v, data, w);
      // Scroll to target after render (anchor captured before pushState)
      if (anchor) {
        setTimeout(function() {
          if (anchor.startsWith('cid-')) {
            var cid = decodeURIComponent(anchor.slice(4));
            var el = w.querySelector('.clue[data-cid="' + cid + '"]');
            if (el) { el.scrollIntoView({behavior:'smooth',block:'center'}); el.style.boxShadow='0 0 12px rgba(201,168,76,0.5)'; setTimeout(function(){el.style.boxShadow='';},2000); }
          } else {
            var el = document.getElementById(anchor);
            if (el) el.scrollIntoView({behavior:'smooth',block:'start'});
          }
        }, 300);
      }
    }).catch(() => { w.innerHTML = '<div class="loading">加载失败</div>'; });
  }

  function renderVolume(vol, data, w) {
    const theme = vol.theme || 'sea';
    const tc = 'var(--' + theme + ')';
    let h = '';

    // Cover
    h += '<div class="vol-cover">';
    if (vol.constellation) h += '<div class="constellation">' + vol.constellation + '</div>';
    h += '<h1 style="color:' + tc + '">' + vol.title + '</h1>';
    h += '<div class="vol-title">卷之' + vol.num + '</div>';
    if (data.meta.epigraph) h += '<div class="epigraph">' + data.meta.epigraph + '</div>';
    h += '</div>';

    // Vol nav
    h += '<nav class="vol-nav">';
    STORE.manifest.volumes.forEach(v => {
      h += '<a' + (v.id === vol.id ? ' class="current"' : '') + ' data-vid="' + v.id + '">卷之' + v.num + '</a>';
    });
    h += '</nav>';

    // Sections
    let allSectionClues = [];
    data.sections.forEach(sec => {
      var secId = 'sec-' + sec.title.replace(/[^a-zA-Z\u4e00-\u9fff]/g,'_');
      h += '<div class="section" id="' + secId + '">';
      h += '<div class="section-header"><span class="section-title" style="color:' + tc + '">' + sec.title + '</span><span class="section-time">' + sec.time + '</span></div>';
      h += '<div class="section-body">';

      sec.blocks.forEach(block => {
        let html = block.html;
        // Replace {/c} markers (should already be processed by server, but just in case)
        html = html.replace(/\{\/c\}/g, '');
        h += html + '\n';
      });

      // Collect clues for this section
      if (sec.clues) sec.clues.forEach(c => allSectionClues.push(c));

      h += '</div></div>';
    });

    // Footer
    h += '<div class="volume-footer">—— 卷' + vol.num + ' · 终 ——</div>';

    w.innerHTML = h;

    // Post-render: init clues, cond blocks, nav
    initCluesAndConds(w, allSectionClues);
    initVolNav(w, vol);
    initTooltip(w);
    initTimeIndicator(w);
    if (DEBUG) initDebugTools(w, vol);
  }

  function initCluesAndConds(w, allClues) {
    // Clues
    w.querySelectorAll('.clue').forEach(clue => {
      const cid = clue.dataset.cid;
      if (!cid) return;
      if (DEBUG || STORE.collected[cid]) {
        clue.classList.add('collected');
      } else {
        clue.classList.add('collectable');
      }
      clue.onclick = function(e) {
        e.preventDefault();
        if (STORE.collected[cid]) return;
        STORE.collected[cid] = true;
        clue.classList.add('collected');
        clue.classList.remove('collectable');
        saveCollected();
        checkCondBlocks(w);
        showToast('✦ 收集线索：' + cid);
      };
    });

    // Cond blocks
    checkCondBlocks(w);
  }

  function checkCondBlocks(w) {
    w.querySelectorAll('.cond').forEach(block => {
      const reqs = (block.dataset.req || '').split(',').map(s => s.trim()).filter(Boolean);
      const all = reqs.every(id => STORE.collected[id]);
      if (all) {
        block.classList.add('visible');
        // Also activate nested clues
        block.querySelectorAll('.clue').forEach(c => {
          const cid = c.dataset.cid;
          if (cid && STORE.collected[cid]) c.classList.add('collected');
        });
      } else {
        block.classList.remove('visible');
      }
    });
  }

  function saveCollected() {
    if (!STORE.current) return;
    localStorage.setItem(CK + STORE.current.id, JSON.stringify(STORE.collected));
  }

  function initVolNav(w, vol) {
    w.querySelectorAll('.vol-nav a').forEach(a => {
      a.onclick = () => { const vid = a.dataset.vid; if (vid && vid !== vol.id) navigateVol(vid); };
    });
  }

  function initTooltip(w) {
    w.querySelectorAll('.clue').forEach(clue => {
      clue.addEventListener('mouseenter', () => { tooltip.innerHTML = clue.classList.contains('collected') ? '已收集' : '点击收集'; tooltip.classList.add('show'); });
      clue.addEventListener('mousemove', e => { tooltip.style.left = (e.clientX+15)+'px'; tooltip.style.top = (e.clientY-30)+'px'; });
      clue.addEventListener('mouseleave', () => tooltip.classList.remove('show'));
    });
  }

  /* ---- time indicator ---- */
  function shichenMarksHTML() {
    var names = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    var h = '';
    var r = 82;
    names.forEach(function(name, i) {
      var angleDeg = i * 30;
      var rad = angleDeg * Math.PI / 180;
      var x = 75 + r * Math.sin(rad);
      var y = 75 - r * Math.cos(rad);
      var cls = 'time-label-mark';
      if (i === 0) cls += ' midnight';
      if (i === 6) cls += ' noon';
      if (i === 3) cls += ' dawn';
      if (i === 9) cls += ' dusk';
      h += '<span class="' + cls + '" style="left:' + x + 'px;top:' + y + 'px">' + name + '</span>';
    });
    return h;
  }

  function shichenToAngle(hour) {
    var map = {
      '子时': 0, '丑时': 30, '寅时': 60, '卯时': 90,
      '辰时': 120, '巳时': 150, '午时': 180, '未时': 210,
      '申时': 240, '酉时': 270, '戌时': 300, '亥时': 330
    };
    var match = hour.match(/(子|丑|寅|卯|辰|巳|午|未|申|酉|戌|亥)时/);
    if (!match) return 90;
    var angle = map[match[0]] || 90;
    if (hour.indexOf('末') >= 0) angle += 12;
    else if (hour.indexOf('初') >= 0) angle -= 6;
    if (hour.match(/时.*至.*时/)) {
      var m2 = hour.match(/至.*?(子|丑|寅|卯|辰|巳|午|未|申|酉|戌|亥)时/);
      if (m2) {
        var end = map[m2[1] + '时'] || angle;
        angle = (angle + end) / 2;
      }
    }
    return angle;
  }

  function initTimeIndicator(w) {
    document.querySelectorAll('.time-indicator').forEach(function(el) { el.remove(); });

    var indicator = document.createElement('div');
    indicator.className = 'time-indicator';
    indicator.innerHTML = '<span class="time-label">当前时间</span>';
    document.body.appendChild(indicator);

    var sections = w.querySelectorAll('.section');
    var observer = new IntersectionObserver(function(entries) {
      var activeTime = '';
      entries.forEach(function(entry) {
        if (entry.isIntersecting && entry.intersectionRatio > 0.3) {
          var timeEl = entry.target.querySelector('.section-time');
          if (timeEl) activeTime = timeEl.textContent;
        }
      });
      if (activeTime) {
        var parts = activeTime.split(' · ');
        var datePart = parts[0] || '';
        var hourPart = parts[1] || '';
        var angle = shichenToAngle(hourPart);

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

    sections.forEach(function(s) { observer.observe(s); });

    var coverCheck = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        if (entry.isIntersecting && entry.intersectionRatio > 0.5) {
          indicator.classList.remove('visible');
        }
      });
    }, { threshold: [0.5] });
    var coverEl = w.querySelector('.vol-cover');
    if (coverEl) coverCheck.observe(coverEl);
  }

  function showToast(msg) {
    const t = $('#note-toast');
    t.textContent = msg; t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2500);
  }

  /* ---- sidebar ---- */
  $('#menu-toggle').onclick = () => sidebar.classList.toggle('collapsed');
  document.addEventListener('click', e => {
    if (!sidebar.classList.contains('collapsed') && !sidebar.contains(e.target) && e.target !== $('#menu-toggle'))
      sidebar.classList.add('collapsed');
  });
  $('#reset-progress').onclick = () => {
    if (confirm('重置所有进度？')) { localStorage.clear(); location.reload(); }
  };

  /* ---- history ---- */
  window.addEventListener('popstate', () => {
    const m = location.hash.match(/vol-(vol-\d+)/);
    if (m) navigateVol(m[1]); else navigateHome();
  });

  /* ---- bootstrap ---- */
  const hash = location.hash;
  const m = hash.match(/vol-(vol-\d+)/);
  if (m) {
    const check = setInterval(() => {
      if (STORE.manifest) { clearInterval(check); navigateVol(m[1]); }
    }, 100);
  }

    /* ---- debug tools ---- */
  function initDebugTools(w, vol) {
    // Collect all clue IDs on the page
    function getAllClueIds() {
      var ids = [];
      w.querySelectorAll('.clue[data-cid]').forEach(function(c) {
        var id = c.dataset.cid;
        if (ids.indexOf(id) === -1) ids.push(id);
      });
      return ids;
    }

    // Add edit buttons to cond blocks
    w.querySelectorAll('.cond').forEach(function(block) {
      if (block.querySelector('.cond-edit-btn')) return;
      var btn = document.createElement('span');
      btn.className = 'cond-edit-btn';
      btn.textContent = '✎';
      btn.title = '编辑前置线索';
      btn.onclick = function(e) {
        e.stopPropagation(); e.preventDefault();
        var currentReqs = (block.dataset.req || '').split(',').map(function(s){return s.trim();});
        
        // Fetch all clues from all volumes
        var overlay = document.createElement('div');
        overlay.className = 'cond-edit-overlay';
        overlay.innerHTML = '<div class="cond-edit-panel"><h3>选择前置线索（加载中…）</h3></div>';
        document.body.appendChild(overlay);
        
        var vols = ['vol-1','vol-2','vol-3','vol-4','vol-5','vol-6','vol-7','vol-8','vol-9','vol-10'];
        var allClues = {}; // volId → [clueIds]
        var loaded = 0;
        vols.forEach(function(vid) {
          fetch('/api/content/' + vid).then(function(r){return r.json()}).then(function(data){
            if (data.error) { loaded++; return; }
            var ids = [];
            data.sections.forEach(function(sec) {
              sec.clues.forEach(function(c) { if (ids.indexOf(c) === -1) ids.push(c); });
            });
            allClues[vid] = ids;
            loaded++;
            if (loaded === 10) renderPanel();
          }).catch(function(){ loaded++; if (loaded === 10) renderPanel(); });
        });
        
        function renderPanel() {
          var html = '<h3>选择前置线索</h3><div class="cond-edit-list">';
          var volTitles = {'vol-1':'卷一·归途','vol-2':'卷二·暴雪','vol-3':'卷三·角木蛟','vol-4':'卷四·亢金龙','vol-5':'卷五·氐土貉','vol-6':'卷六·房日兔','vol-7':'卷七·围炉','vol-8':'卷八·心月狐','vol-9':'卷九·尾火虎','vol-10':'卷十·箕水豹'};
          vols.forEach(function(vid) {
            var ids = allClues[vid];
            if (!ids || ids.length === 0) return;
            html += '<div class="cond-edit-vol">' + (volTitles[vid]||vid) + '</div>';
            ids.forEach(function(cid) {
              var checked = currentReqs.indexOf(cid) !== -1 ? ' checked' : '';
              html += '<label class="cond-edit-item"><input type="checkbox" value="' + cid + '"' + checked + '> ' + cid + '</label>';
            });
          });
          html += '</div><div class="cond-edit-actions"><button class="cond-edit-save">保存</button><button class="cond-edit-remove">移除</button><button class="cond-edit-cancel">取消</button></div>';
          overlay.querySelector('.cond-edit-panel').innerHTML = html;
          
          overlay.querySelector('.cond-edit-save').onclick = function() {
            var selected = [];
            overlay.querySelectorAll('input:checked').forEach(function(cb) { selected.push(cb.value); });
            fetch('/api/edit-cond', {
              method:'POST', headers:{'Content-Type':'application/json'},
              body: JSON.stringify({vol:vol.id, oldReq:block.dataset.req||'', newReq:selected.join(',')})
            }).then(function(r){return r.json()}).then(function(d){
              overlay.remove();
              if (d.ok) location.reload(); else alert(d.error);
            });
          };
          overlay.querySelector('.cond-edit-remove').onclick = function() {
            if (confirm('移除此条件块？')) {
              overlay.remove();
              fetch('/api/remove-cond', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body: JSON.stringify({vol:vol.id, req:block.dataset.req||''})
              }).then(function(r){return r.json()}).then(function(d){
                if(d.ok) location.reload(); else alert(d.error);
              });
            }
          };
          overlay.querySelector('.cond-edit-cancel').onclick = function() { overlay.remove(); };
          overlay.onclick = function(ev) { if (ev.target === overlay) overlay.remove(); };
        }
      };
      block.appendChild(btn);
    });
    var toolbar = document.createElement('div');
    toolbar.className = 'sel-toolbar';
    toolbar.innerHTML = '<button class="sel-btn" data-action="mark">🔍 标记线索</button><button class="sel-btn" data-action="wrap">📦 设为条件块</button>';
    document.body.appendChild(toolbar);

    var selText = '', selRect = null;

    document.addEventListener('mouseup', function(e) {
      setTimeout(function() {
        var sel = window.getSelection();
        var t = sel.toString().trim();
        if (t && t.length >= 1 && t.length < 200) {
          selText = t;
          var r = sel.getRangeAt(0).getBoundingClientRect();
          selRect = r;
          toolbar.style.left = (r.left + r.width/2 - 80) + 'px';
          toolbar.style.top = (r.top + window.scrollY - 45) + 'px';
          toolbar.classList.add('visible');
        } else {
          hideToolbar();
        }
      }, 100);
    });

    document.addEventListener('mousedown', function(e) {
      if (!toolbar.contains(e.target)) hideToolbar();
    });

    function hideToolbar() { toolbar.classList.remove('visible'); }

    toolbar.querySelector('[data-action="mark"]').onclick = function() {
      if (!selText) return;
      hideToolbar();
      var sec = window.getSelection().anchorNode.parentElement.closest('.section');
      var secTitle = sec ? sec.querySelector('.section-title') : null;
      var sn = secTitle ? secTitle.textContent : '';
      if (confirm('标记 "' + selText + '" 为线索？')) {
        fetch('/api/mark-clue', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({vol:vol.id, section:sn, text:selText})
        }).then(r => r.json()).then(d => {
          if (d.ok) location.reload(); else alert(d.error);
        });
      }
    };

    toolbar.querySelector('[data-action="wrap"]').onclick = function() {
      if (!selText) return;
      hideToolbar();
      var sec = window.getSelection().anchorNode.parentElement.closest('.section');
      var clues = [];
      if (sec) sec.querySelectorAll('.clue').forEach(function(c) {
        if (c.dataset.cid) clues.push(c.dataset.cid);
      });
      var ids = prompt('需要哪些线索ID？（逗号分隔）', clues.join(','));
      if (ids) {
        fetch('/api/wrap-d', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({vol:vol.id, clueIds:ids, text:selText})
        }).then(r => r.json()).then(d => {
          if (d.ok) location.reload(); else alert(d.error);
        });
      }
    };

    // Right-click on clue to remove + add visible X button
    w.querySelectorAll('.clue').forEach(function(clue) {
      // Right-click
      clue.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        if (confirm('移除线索标记 "' + (clue.dataset.cid || '') + '"？')) {
          fetch('/api/unmark-clue', {
            method: 'POST', headers: {'Content-Type':'application/json'},
            body: JSON.stringify({vol:vol.id, text:clue.dataset.cid})
          }).then(r => r.json()).then(d => {
            if (d.ok) location.reload(); else alert(d.error);
          });
        }
      });
      // Visible X button
      if (!clue.querySelector('.clue-remove-btn')) {
        var xBtn = document.createElement('span');
        xBtn.className = 'clue-remove-btn';
        xBtn.textContent = '✕';
        xBtn.title = '移除线索标记';
        xBtn.onclick = function(e) {
          e.stopPropagation(); e.preventDefault();
          if (confirm('移除线索标记 "' + (clue.dataset.cid || '') + '"？')) {
            fetch('/api/unmark-clue', {
              method: 'POST', headers: {'Content-Type':'application/json'},
              body: JSON.stringify({vol:vol.id, text:clue.dataset.cid})
            }).then(r => r.json()).then(d => {
              if (d.ok) location.reload(); else alert(d.error);
            });
          }
        };
        clue.appendChild(xBtn);
      }
    });
  }
})();

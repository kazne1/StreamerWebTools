(() => {
  // --- DOM要素 ---
  const controlPanel = document.getElementById('controlPanel');
  const openPanelBtn = document.getElementById('openPanelBtn');
  const closePanelBtn = document.getElementById('closePanelBtn');
  const panelBackdrop = document.getElementById('panelBackdrop');

  // カスタム分割モード・ポップオーバー要素
  const splitModeBtn = document.getElementById('splitModeBtn');
  const splitModeLabel = document.getElementById('splitModeLabel');
  const splitModePopover = document.getElementById('splitModePopover');
  const modeOptionBtns = splitModePopover.querySelectorAll('.mode-option-btn');
  const modeValueInput = document.getElementById('modeValueInput');
  const modeValueUnit = document.getElementById('modeValueUnit');

  const animSeqBtn = document.getElementById('animSeqBtn');
  const animAllBtn = document.getElementById('animAllBtn');
  const divideBtn = document.getElementById('divideBtn');
  const resetBtn = document.getElementById('resetBtn');
  const copyResultBtn = document.getElementById('copyResultBtn');

  const memberInput = document.getElementById('memberInput');
  const addMemberBtn = document.getElementById('addMemberBtn');
  const clearAllBtn = document.getElementById('clearAllBtn');
  const poolZone = document.getElementById('poolZone');
  const poolCountBadge = document.getElementById('poolCountBadge');
  const leaderCountBadge = document.getElementById('leaderCountBadge');
  const groupsContainer = document.getElementById('groupsContainer');
  const toast = document.getElementById('toast');

  // --- 状態管理 ---
  let members = []; // { id, name, isLeader, groupIndex: null | number | 'overflow' }
  let groups = [];  // { name: string, color: object }
  let splitMode = 'groupCount'; // 'groupCount' | 'maxSize' | 'even'
  let animMode = 'all';  // 'sequential' | 'all'
  let isAnimating = false;
  let nextId = 1;
  let dragState = null;

  const TEAM_COLORS = [
    { border: 'rgba(0, 191, 255, 0.5)',   badge: 'bg-sky-500/20 text-sky-400 border-sky-400/35', dot: '#00bfff' },
    { border: 'rgba(244, 63, 94, 0.5)',   badge: 'bg-rose-500/20 text-rose-400 border-rose-400/35', dot: '#f43f5e' },
    { border: 'rgba(34, 197, 94, 0.5)',   badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-400/35', dot: '#22c55e' },
    { border: 'rgba(250, 204, 21, 0.5)',  badge: 'bg-amber-500/20 text-amber-400 border-amber-400/35', dot: '#facc15' },
    { border: 'rgba(168, 85, 247, 0.5)',  badge: 'bg-purple-500/20 text-purple-400 border-purple-400/35', dot: '#a855f7' },
    { border: 'rgba(249, 115, 22, 0.5)',  badge: 'bg-orange-500/20 text-orange-400 border-orange-400/35', dot: '#f97316' },
    { border: 'rgba(20, 184, 166, 0.5)',  badge: 'bg-teal-500/20 text-teal-400 border-teal-400/35', dot: '#14b8a6' },
    { border: 'rgba(236, 72, 153, 0.5)',  badge: 'bg-pink-500/20 text-pink-400 border-pink-400/35', dot: '#ec4899' }
  ];

  // --- 分割モード・ポップオーバー制御（OBS対話モード対応） ---
  function setSplitMode(mode) {
    splitMode = mode;
    modeOptionBtns.forEach((btn) => {
      const isActive = btn.dataset.mode === mode;
      btn.classList.toggle('active', isActive);
      if (isActive) {
        splitModeLabel.textContent = btn.dataset.label;
      }
    });
    modeValueUnit.textContent = splitMode === 'maxSize' ? '人/組' : 'チーム';
    splitModePopover.classList.add('hidden');
    splitModeBtn.setAttribute('aria-expanded', 'false');
    renderAll();
  }

  splitModeBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = splitModePopover.classList.contains('hidden');
    splitModePopover.classList.toggle('hidden', !willOpen);
    splitModeBtn.setAttribute('aria-expanded', String(willOpen));
  });

  modeOptionBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setSplitMode(btn.dataset.mode);
    });
  });

  document.addEventListener('click', (e) => {
    if (!splitModePopover.contains(e.target) && !splitModeBtn.contains(e.target)) {
      splitModePopover.classList.add('hidden');
      splitModeBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // --- コントロールパネル開閉（OBS 800x600 / スマホ対応） ---
  function setPanelOpen(isOpen) {
    if (isOpen) {
      controlPanel.classList.remove('hidden');
      controlPanel.classList.add('flex');
      panelBackdrop.classList.remove('hidden');
    } else {
      controlPanel.classList.add('hidden');
      controlPanel.classList.remove('flex');
      panelBackdrop.classList.add('hidden');
    }
    openPanelBtn.setAttribute('aria-expanded', String(isOpen));
  }

  openPanelBtn.addEventListener('click', () => {
    const isCurrentlyOpen = !controlPanel.classList.contains('hidden') && window.innerWidth < 1024;
    setPanelOpen(!isCurrentlyOpen);
  });
  closePanelBtn.addEventListener('click', () => setPanelOpen(false));
  panelBackdrop.addEventListener('click', () => setPanelOpen(false));

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024) {
      panelBackdrop.classList.add('hidden');
      openPanelBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // --- トースト ---
  let toastTimer = null;
  function showToast(msg, isWarning = false) {
    toast.textContent = msg;
    toast.classList.toggle('bg-emerald-500/90', !isWarning);
    toast.classList.toggle('bg-amber-500/90', isWarning);
    toast.classList.remove('opacity-0', 'translate-y-2');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
    }, 2400);
  }

  // --- ユーティリティ ---
  function indexToAlpha(idx) {
    let result = '';
    let n = idx;
    while (n >= 0) {
      result = String.fromCharCode((n % 26) + 65) + result;
      n = Math.floor(n / 26) - 1;
    }
    return result;
  }

  function sortMembersInGroup(list) {
    return list.slice().sort((a, b) => {
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return a.name.localeCompare(b.name, 'ja');
    });
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function autoResizeTextarea(el) {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  }

  function setAnimMode(mode) {
    animMode = mode;
    const isSeq = mode === 'sequential';
    animSeqBtn.classList.toggle('active', isSeq);
    animAllBtn.classList.toggle('active', !isSeq);
  }

  // --- メンバー追加 ---
  function addMembersFromText(text) {
    const names = text
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);
    if (names.length === 0) return 0;

    const existingNames = new Set(members.map(m => m.name));
    let addedCount = 0;
    const duplicates = [];

    names.forEach(name => {
      if (existingNames.has(name)) {
        duplicates.push(name);
        return;
      }
      existingNames.add(name);
      members.push({
        id: nextId++,
        name,
        isLeader: false,
        groupIndex: null
      });
      addedCount++;
    });

    if (duplicates.length > 0) {
      const preview = duplicates.slice(0, 2).join('、');
      const suffix = duplicates.length > 2 ? ` ほか${duplicates.length - 2}件` : '';
      showToast(`同一名のためスキップしました: ${preview}${suffix}`, true);
    }

    renderAll();
    return addedCount;
  }

  function toggleLeader(id) {
    if (isAnimating) return;
    const m = members.find(x => x.id === id);
    if (!m) return;
    m.isLeader = !m.isLeader;
    renderAll();
  }

  function removeMember(id) {
    if (isAnimating) return;
    members = members.filter(x => x.id !== id);
    renderAll();
  }

  // --- 待機枠のインライン編集 ---
  function openInlineMemberEditor() {
    if (isAnimating) return;
    const existing = poolZone.querySelector('.inline-editor-chip');
    if (existing) {
      const ta = existing.querySelector('textarea');
      if (ta) ta.focus();
      return;
    }

    const emptyHint = poolZone.querySelector('.empty-hint');
    if (emptyHint) emptyHint.remove();

    const wrapper = document.createElement('div');
    wrapper.className = 'inline-editor-chip flex items-start gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold min-w-[150px] max-w-full';

    const editor = document.createElement('textarea');
    editor.rows = 1;
    editor.placeholder = '名前 (改行で複数)';
    editor.className = 'bg-transparent text-sm font-bold focus:outline-none resize-none leading-5 min-w-[120px] max-w-[320px] max-h-[120px] overflow-y-auto';

    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      const text = editor.value;
      wrapper.remove();
      if (text.trim().length > 0) {
        const added = addMembersFromText(text);
        if (added > 0) {
          SWT.sound.init();
          SWT.sound.play('switch');
        }
      } else {
        renderAll();
      }
    };

    editor.addEventListener('input', () => autoResizeTextarea(editor));
    editor.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (e.key === 'Escape') {
        committed = true;
        wrapper.remove();
        renderAll();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
        e.preventDefault();
        commit();
      }
    });
    editor.addEventListener('blur', commit);
    wrapper.addEventListener('click', (e) => e.stopPropagation());

    wrapper.appendChild(editor);
    poolZone.appendChild(wrapper);
    editor.focus();
  }

  // --- Pointer Events によるカスタムドラッグ（OBS対話モード・スマホ対応） ---
  function startPointerDrag(e, member, sourceEl) {
    const rect = sourceEl.getBoundingClientRect();

    // ドラッグ中も色・透明度を変更しないゴースト要素を生成
    const ghost = sourceEl.cloneNode(true);
    ghost.classList.add('flying-chip');
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    document.body.appendChild(ghost);

    dragState = {
      memberId: member.id,
      ghost,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      currentZoneEl: null
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
  }

  function onPointerMove(e) {
    if (!dragState) return;

    dragState.ghost.style.left = `${e.clientX - dragState.offsetX}px`;
    dragState.ghost.style.top = `${e.clientY - dragState.offsetY}px`;

    const elUnderPointer = document.elementFromPoint(e.clientX, e.clientY);
    const zoneEl = elUnderPointer ? elUnderPointer.closest('.drop-zone') : null;

    if (dragState.currentZoneEl !== zoneEl) {
      if (dragState.currentZoneEl) {
        dragState.currentZoneEl.classList.remove('drag-over');
      }
      if (zoneEl) {
        zoneEl.classList.add('drag-over');
      }
      dragState.currentZoneEl = zoneEl;
    }
  }

  function onPointerUp() {
    if (!dragState) return;

    const { memberId, ghost, currentZoneEl } = dragState;

    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerUp);

    ghost.remove();
    document.querySelectorAll('.drop-zone').forEach(z => z.classList.remove('drag-over'));
    dragState = null;

    if (currentZoneEl) {
      const zoneAttr = currentZoneEl.dataset.zone;
      const targetZone = zoneAttr === 'pool'
        ? null
        : zoneAttr === 'overflow'
          ? 'overflow'
          : Number(zoneAttr);

      const m = members.find(x => x.id === memberId);
      if (m && m.groupIndex !== targetZone) {
        m.groupIndex = targetZone;
        SWT.sound.init();
        SWT.sound.play('switch');
        renderAll();
      }
    }
  }

  // --- チップ生成 ---
  function createChipElement(member) {
    const el = document.createElement('div');
    el.className = `member-chip flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold cursor-grab active:cursor-grabbing ${member.isLeader ? 'is-leader' : ''}`;
    el.dataset.memberId = String(member.id);
    el.addEventListener('click', (e) => e.stopPropagation());

    const leaderBtn = document.createElement('button');
    leaderBtn.type = 'button';
    leaderBtn.title = member.isLeader ? 'リーダーを解除' : 'リーダーに設定';
    leaderBtn.className = `text-base leading-none transition-opacity cursor-pointer ${member.isLeader ? 'opacity-100' : 'opacity-30 hover:opacity-80'}`;
    leaderBtn.textContent = '👑';
    leaderBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleLeader(member.id);
    });

    const nameSpan = document.createElement('span');
    nameSpan.className = 'max-w-[180px] truncate';
    nameSpan.textContent = member.name;

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.title = '削除';
    delBtn.className = 'ml-0.5 opacity-55 hover:opacity-100 hover:text-rose-400 text-base leading-none cursor-pointer';
    delBtn.textContent = '×';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      removeMember(member.id);
    });

    el.appendChild(leaderBtn);
    el.appendChild(nameSpan);
    el.appendChild(delBtn);

    el.addEventListener('pointerdown', (e) => {
      if (isAnimating) return;
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      startPointerDrag(e, member, el);
    });

    return el;
  }

  // --- 全体描画 ---
  function renderAll() {
    const total = members.length;
    const leaderCount = members.filter(m => m.isLeader).length;
    poolCountBadge.textContent = `${total}名`;
    leaderCountBadge.textContent = `👑 ${leaderCount}名`;

    // 待機枠描画
    poolZone.innerHTML = '';
    const poolMembers = members.filter(m => m.groupIndex === null);
    if (poolMembers.length === 0 && groups.length === 0) {
      poolZone.innerHTML = '<div class="empty-hint text-sm opacity-60 w-full text-center py-3 pointer-events-none">ここをクリックしてメンバーを直接追加、または上の入力欄から追加してください</div>';
    } else if (poolMembers.length === 0) {
      poolZone.innerHTML = '<div class="empty-hint text-sm opacity-60 w-full text-center py-1.5 pointer-events-none">待機中のメンバーはいません（クリックで追加 / ドラッグで戻す）</div>';
    } else {
      sortMembersInGroup(poolMembers).forEach(m => {
        poolZone.appendChild(createChipElement(m));
      });
    }

    // グループカード描画
    groupsContainer.innerHTML = '';
    if (groups.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'col-span-full glass-panel rounded-2xl p-6 text-center text-sm opacity-70';
      empty.textContent = '「START」を押すとここにチームカードが表示されます（小さい画面は右上の「設定」からメンバー登録）';
      groupsContainer.appendChild(empty);
      return;
    }

    groups.forEach((g, idx) => {
      const card = document.createElement('div');
      card.className = 'glass-panel rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 min-h-[120px]';
      card.style.borderColor = g.color.border;

      const gMembers = sortMembersInGroup(members.filter(m => m.groupIndex === idx));

      const header = document.createElement('div');
      header.className = 'flex items-center justify-between gap-2';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'flex items-center gap-2 flex-1 min-w-0';

      const dot = document.createElement('span');
      dot.className = 'w-2.5 h-2.5 rounded-full shrink-0';
      dot.style.backgroundColor = g.color.dot;

      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = g.name;
      nameInput.className = 'team-name-input text-base font-black w-full min-w-0';
      nameInput.addEventListener('input', (e) => {
        groups[idx].name = e.target.value;
      });

      nameWrap.appendChild(dot);
      nameWrap.appendChild(nameInput);

      const countBadge = document.createElement('span');
      countBadge.className = `text-xs font-bold px-2 py-0.5 rounded-full border shrink-0 ${g.color.badge}`;
      countBadge.textContent = `${gMembers.length}名`;

      header.appendChild(nameWrap);
      header.appendChild(countBadge);

      const listZone = document.createElement('div');
      listZone.className = 'drop-zone flex-1 flex flex-col gap-1.5 bg-slate-500/10 border border-slate-500/30 rounded-xl p-2 transition-colors';
      listZone.dataset.zone = String(idx);

      gMembers.forEach(m => {
        listZone.appendChild(createChipElement(m));
      });

      card.appendChild(header);
      card.appendChild(listZone);
      groupsContainer.appendChild(card);
    });

    // 最大人数モードの「余り / 待機枠」表示
    const overflowMembers = sortMembersInGroup(members.filter(m => m.groupIndex === 'overflow'));
    if (splitMode === 'maxSize' && groups.length > 0) {
      const card = document.createElement('div');
      card.className = 'glass-panel rounded-2xl p-2.5 sm:p-3 flex flex-col gap-2 min-h-[120px]';

      const header = document.createElement('div');
      header.className = 'flex items-center justify-between gap-2';
      header.innerHTML = `
        <div class="flex items-center gap-2">
          <span class="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
          <span class="text-base font-black opacity-85">余り / 待機</span>
        </div>
        <span class="text-xs font-bold px-2 py-0.5 rounded-full border bg-slate-500/20 border-slate-500/30">${overflowMembers.length}名</span>
      `;

      const listZone = document.createElement('div');
      listZone.className = 'drop-zone flex-1 flex flex-col gap-1.5 bg-slate-500/10 border border-slate-500/30 rounded-xl p-2 transition-colors';
      listZone.dataset.zone = 'overflow';

      overflowMembers.forEach(m => {
        listZone.appendChild(createChipElement(m));
      });

      card.appendChild(header);
      card.appendChild(listZone);
      groupsContainer.appendChild(card);
    }
  }

  // --- グループ分け計算 & アニメーション実行 ---
  async function executeDivide() {
    if (isAnimating || members.length === 0) return;
    SWT.sound.init();

    if (window.innerWidth < 1024) {
      setPanelOpen(false);
    }

    const mode = splitMode;
    const val = Math.max(1, parseInt(modeValueInput.value, 10) || 1);
    modeValueInput.value = val;

    const firstRects = new Map();
    document.querySelectorAll('.member-chip').forEach(el => {
      firstRects.set(Number(el.dataset.memberId), el.getBoundingClientRect());
    });

    const groupCount = mode === 'maxSize'
      ? Math.max(1, Math.floor(members.length / val))
      : Math.min(val, members.length);

    groups = [];
    for (let i = 0; i < groupCount; i++) {
      groups.push({
        name: `Team ${indexToAlpha(i)}`,
        color: TEAM_COLORS[i % TEAM_COLORS.length]
      });
    }

    members.forEach(m => { m.groupIndex = null; });

    const leaders = shuffle(members.filter(m => m.isLeader));
    const normals = shuffle(members.filter(m => !m.isLeader));
    const assignments = [];
    const counts = new Array(groupCount).fill(0);
    let cursor = 0;

    const assign = (m) => {
      if (mode === 'maxSize') {
        let placed = false;
        for (let tries = 0; tries < groupCount; tries++) {
          const gIdx = (cursor + tries) % groupCount;
          if (counts[gIdx] < val) {
            counts[gIdx]++;
            assignments.push({ member: m, target: gIdx });
            cursor = (gIdx + 1) % groupCount;
            placed = true;
            break;
          }
        }
        if (!placed) assignments.push({ member: m, target: 'overflow' });
      } else {
        const gIdx = cursor % groupCount;
        counts[gIdx]++;
        assignments.push({ member: m, target: gIdx });
        cursor++;
      }
    };

    leaders.forEach(assign);
    normals.forEach(assign);

    isAnimating = true;
    divideBtn.disabled = true;

    if (animMode === 'all') {
      assignments.forEach(a => { a.member.groupIndex = a.target; });
      renderAll();
      SWT.sound.play('switch');

      const animPromises = [];
      document.querySelectorAll('.member-chip').forEach(el => {
        const id = Number(el.dataset.memberId);
        const first = firstRects.get(id);
        if (!first || (first.width === 0 && first.height === 0)) return;
        const last = el.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;

        el.style.transform = `translate(${dx}px, ${dy}px)`;
        el.style.transition = 'none';
        void el.offsetWidth;
        el.style.transition = 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = '';

        animPromises.push(new Promise(resolve => {
          setTimeout(() => {
            el.style.transition = '';
            resolve();
          }, 580);
        }));
      });

      await Promise.all(animPromises);
    } else {
      renderAll();
      const orderedAssignments = shuffle(assignments);

      for (const a of orderedAssignments) {
        const sourceEl = document.querySelector(`.member-chip[data-member-id="${a.member.id}"]`);
        const firstRect = sourceEl ? sourceEl.getBoundingClientRect() : firstRects.get(a.member.id);

        a.member.groupIndex = a.target;
        renderAll();

        const targetEl = document.querySelector(`.member-chip[data-member-id="${a.member.id}"]`);
        if (firstRect && (firstRect.width > 0 || firstRect.height > 0) && targetEl) {
          const lastRect = targetEl.getBoundingClientRect();
          targetEl.style.visibility = 'hidden';

          const ghost = targetEl.cloneNode(true);
          ghost.style.visibility = 'visible';
          ghost.classList.add('flying-chip');
          ghost.style.left = `${firstRect.left}px`;
          ghost.style.top = `${firstRect.top}px`;
          ghost.style.width = `${firstRect.width}px`;
          document.body.appendChild(ghost);

          const dx = lastRect.left - firstRect.left;
          const dy = lastRect.top - firstRect.top;

          void ghost.offsetWidth;
          ghost.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
          ghost.style.transform = `translate(${dx}px, ${dy}px)`;

          await new Promise(resolve => setTimeout(resolve, 240));
          ghost.remove();
          targetEl.style.visibility = 'visible';
        }

        SWT.sound.play('switch');
        await new Promise(resolve => setTimeout(resolve, 45));
      }
    }

    isAnimating = false;
    divideBtn.disabled = false;
  }

  // --- イベントリスナー ---
  animSeqBtn.addEventListener('click', () => setAnimMode('sequential'));
  animAllBtn.addEventListener('click', () => setAnimMode('all'));
  divideBtn.addEventListener('click', executeDivide);

  resetBtn.addEventListener('click', () => {
    if (isAnimating) return;
    members.forEach(m => { m.groupIndex = null; });
    groups = [];
    renderAll();
  });

  addMemberBtn.addEventListener('click', () => {
    addMembersFromText(memberInput.value);
    memberInput.value = '';
    autoResizeTextarea(memberInput);
    memberInput.focus();
  });

  memberInput.addEventListener('input', () => autoResizeTextarea(memberInput));

  memberInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) {
      e.preventDefault();
      addMembersFromText(memberInput.value);
      memberInput.value = '';
      autoResizeTextarea(memberInput);
    }
  });

  poolZone.addEventListener('click', openInlineMemberEditor);

  clearAllBtn.addEventListener('click', () => {
    if (isAnimating) return;
    members = [];
    groups = [];
    renderAll();
    memberInput.focus();
  });

  copyResultBtn.addEventListener('click', () => {
    if (groups.length === 0) {
      showToast('まだグループ分けされていません', true);
      return;
    }
    const lines = [];
    groups.forEach((g, idx) => {
      const list = sortMembersInGroup(members.filter(m => m.groupIndex === idx))
        .map(m => (m.isLeader ? `👑${m.name}` : m.name));
      lines.push(`【${g.name}】 (${list.length}名)`);
      lines.push(list.join(', ') || 'なし');
      lines.push('');
    });
    const overflow = sortMembersInGroup(members.filter(m => m.groupIndex === 'overflow'))
      .map(m => (m.isLeader ? `👑${m.name}` : m.name));
    if (overflow.length > 0) {
      lines.push(`【余り / 待機】 (${overflow.length}名)`);
      lines.push(overflow.join(', '));
    }
    const text = lines.join('\n').trim();
    navigator.clipboard.writeText(text)
      .then(() => showToast('グループ分け結果をコピーしました！'))
      .catch(() => showToast('コピーに失敗しました', true));
  });

  // 初期サンプルメンバー
  addMembersFromText('Alice\nBob\nCharlie\nDave\nEve\nFrank\nGrace\nHeidi\nJon\nKazne');
  setSplitMode('groupCount');
})();
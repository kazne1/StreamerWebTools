(() => {
  // DOM要素
  const canvas = document.getElementById('rouletteCanvas');
  const ctx = canvas.getContext('2d');
  const pointerEl = document.getElementById('pointer');
  

  // パネル開閉要素（OBS・スマホ用）
  const controlPanel = document.getElementById('controlPanel');
  const openPanelBtn = document.getElementById('openPanelBtn');
  const closePanelBtn = document.getElementById('closePanelBtn');
  const panelBackdrop = document.getElementById('panelBackdrop');

  // タブ要素
  const tabSettingsBtn = document.getElementById('tabSettingsBtn');
  const tabHistoryBtn = document.getElementById('tabHistoryBtn');
  const tabSettingsPanel = document.getElementById('tabSettingsPanel');
  const tabHistoryPanel = document.getElementById('tabHistoryPanel');

  // 設定要素（固有機能のみ）
  const itemsInput = document.getElementById('itemsInput');
  const itemsLabel = document.getElementById('itemsLabel');
  const weightHint = document.getElementById('weightHint');
  const weightEnabledToggle = document.getElementById('weightEnabledToggle');
  const clearBtn = document.getElementById('clearBtn');
  const spinBtn = document.getElementById('spinBtn');
  const shuffleBtn = document.getElementById('shuffleBtn');
  const copyUrlBtn = document.getElementById('copyUrlBtn');
  const removeWinnerToggle = document.getElementById('removeWinnerToggle');
  const undoRemoveBtn = document.getElementById('undoRemoveBtn');

  // 結果・バッジ・履歴要素
  //const resultDisplay = document.getElementById('resultDisplay');
  //const resultText = document.getElementById('resultText');
  //const resultProb = document.getElementById('resultProb');
  const resultDisplayDesktop = document.getElementById('resultDisplayDesktop');
  const resultTextDesktop = document.getElementById('resultTextDesktop');
  const resultProbDesktop = document.getElementById('resultProbDesktop');
  //const totalWeightBadge = document.getElementById('totalWeightBadge');
  const itemCountEl = document.getElementById('itemCount');
  const historyCountBadge = document.getElementById('historyCountBadge');
  const historyTotalLabel = document.getElementById('historyTotalLabel');
  const historyEmpty = document.getElementById('historyEmpty');
  const historyList = document.getElementById('historyList');
  const copyHistoryBtn = document.getElementById('copyHistoryBtn');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const toast = document.getElementById('toast');

  // モダンなカラーパレット
  const COLORS = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#f43f5e',
    '#f97316', '#eab308', '#22c55e', '#14b8a6',
    '#06b6d4', '#6366f1'
  ];

  // 状態管理
  let items = [];
  let history = [];
  let removedHistory = []; // 除外した項目の復元用スタック { raw, index }
  let totalWeight = 0;
  let currentAngle = 0;
  let isSpinning = false;
  let lastTickIndex = -1;
  let toastTimer = null;
  

  // --- コントロールパネル開閉（OBS 800x600 / スマホ対応） ---
  function setPanelOpen(isOpen) {
    if (!controlPanel || !panelBackdrop || !openPanelBtn) return;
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

  if (openPanelBtn) {
    openPanelBtn.addEventListener('click', () => {
      const isCurrentlyOpen = !controlPanel.classList.contains('hidden') && window.innerWidth < 1024;
      setPanelOpen(!isCurrentlyOpen);
    });
  }
  if (closePanelBtn) closePanelBtn.addEventListener('click', () => setPanelOpen(false));
  if (panelBackdrop) panelBackdrop.addEventListener('click', () => setPanelOpen(false));

  window.addEventListener('resize', () => {
    if (window.innerWidth >= 1024 && panelBackdrop && openPanelBtn) {
      panelBackdrop.classList.add('hidden');
      openPanelBtn.setAttribute('aria-expanded', 'false');
    }
  });

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 2400);
  }

  function switchTab(target) {
    const isSettings = target === 'settings';
    tabSettingsBtn.classList.toggle('active', isSettings);
    tabSettingsBtn.setAttribute('aria-selected', String(isSettings));
    tabHistoryBtn.classList.toggle('active', !isSettings);
    tabHistoryBtn.setAttribute('aria-selected', String(!isSettings));

    tabSettingsPanel.classList.toggle('hidden', !isSettings);
    tabHistoryPanel.classList.toggle('hidden', isSettings);
  }

  tabSettingsBtn.addEventListener('click', () => switchTab('settings'));
  tabHistoryBtn.addEventListener('click', () => switchTab('history'));

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[m]));
  }

  function formatTime(date) {
    const pad = n => String(n).padStart(2, '0');
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
  }

  function addHistoryEntry(winner, prob, useWeight) {
    history.unshift({
      time: formatTime(new Date()),
      label: winner.label,
      color: winner.color,
      prob,
      weight: winner.weight,
      useWeight
    });
    renderHistory();
  }

  function updateUndoRemoveUI() {
    if (!undoRemoveBtn) return;
    const isEnabled = removeWinnerToggle.checked;
    undoRemoveBtn.classList.toggle('hidden', !isEnabled);
    undoRemoveBtn.disabled = removedHistory.length === 0;
  }

  function renderHistory() {
    const count = history.length;
    historyCountBadge.textContent = String(count);
    historyTotalLabel.textContent = `${count}件`;

    const hasItems = count > 0;
    historyEmpty.classList.toggle('hidden', hasItems);
    historyList.classList.toggle('hidden', !hasItems);
    copyHistoryBtn.disabled = !hasItems;
    clearHistoryBtn.disabled = !hasItems;

    historyList.innerHTML = '';
    history.forEach((entry) => {
      const li = document.createElement('li');
      li.className = 'flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-500/10 border border-slate-500/20 text-xs';
      const subText = entry.useWeight
        ? `確率 ${entry.prob}% (重み ${entry.weight})`
        : `確率 ${entry.prob}%`;

      li.innerHTML = `
        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${entry.color}"></span>
        <div class="flex-1 min-w-0">
          <div class="font-bold truncate">${escapeHtml(entry.label)}</div>
          <div class="text-[11px] opacity-70 mt-0.5">${subText}</div>
        </div>
        <span class="font-mono text-[11px] opacity-70 shrink-0">${entry.time}</span>
      `;
      historyList.appendChild(li);
    });
  }

  function triggerPointerTick() {
    if (!pointerEl) return;
    pointerEl.classList.remove('tick');
    void pointerEl.offsetWidth;
    pointerEl.classList.add('tick');
    setTimeout(() => pointerEl.classList.remove('tick'), 65);
  }

  function parseItemsFromInput() {
    const useWeight = weightEnabledToggle.checked;
    const lines = itemsInput.value.split('\n');
    const parsed = [];

    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) return;

      let label = line;
      let weight = 1;

      if (useWeight) {
        const normalized = line.replace('：', ':');
        const lastColonIdx = normalized.lastIndexOf(':');
        if (lastColonIdx !== -1) {
          const possibleLabel = normalized.slice(0, lastColonIdx).trim();
          const possibleWeight = parseFloat(normalized.slice(lastColonIdx + 1).trim());
          if (possibleLabel.length > 0 && !isNaN(possibleWeight) && possibleWeight > 0) {
            label = possibleLabel;
            weight = possibleWeight;
          }
        }
      }

      parsed.push({
        label,
        weight,
        raw: line,
        color: COLORS[parsed.length % COLORS.length]
      });
    });

    items = parsed;
    totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    updateStatsUI();
  }

  function updateStatsUI() {
    const useWeight = weightEnabledToggle.checked;
    itemCountEl.textContent = `${items.length}件`;

    if (useWeight) {
      totalWeightBadge.classList.remove('hidden');
      const formattedTotal = Number.isInteger(totalWeight) ? totalWeight : totalWeight.toFixed(1);
      totalWeightBadge.textContent = `合計重み: ${formattedTotal}`;
      itemsLabel.innerHTML = '項目リスト（<code class="accent-text bg-slate-500/15 px-1 rounded">項目名:数値</code> で重み付け）';
      if (weightHint) weightHint.classList.remove('hidden');
    } else {
      totalWeightBadge.classList.add('hidden');
      itemsLabel.textContent = '項目リスト（1行に1項目）';
      if (weightHint) weightHint.classList.add('hidden');
    }
  }

  function loadFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const data = params.get('items');
    const w = params.get('w');

    if (data) {
      try {
        const decoded = decodeURIComponent(escape(atob(data)));
        itemsInput.value = decoded;
      } catch (e) {
        console.warn('URLパラメータの復元に失敗しました');
      }
    }
    if (w === '1') {
      weightEnabledToggle.checked = true;
    } else if (w === '0') {
      weightEnabledToggle.checked = false;
    }
  }

  function getIndexAtPointer(angle) {
    if (items.length === 0 || totalWeight <= 0) return -1;
    const twoPi = Math.PI * 2;
    const normalizedAngle = ((angle % twoPi) + twoPi) % twoPi;
    const pointerAngle = (twoPi - normalizedAngle) % twoPi;

    let accumAngle = 0;
    for (let i = 0; i < items.length; i++) {
      const sliceAngle = (items[i].weight / totalWeight) * twoPi;
      accumAngle += sliceAngle;
      if (pointerAngle < accumAngle) {
        return i;
      }
    }
    return items.length - 1;
  }

  function drawWheel() {
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width / 2 - 10;

    ctx.clearRect(0, 0, width, height);

    if (items.length === 0 || totalWeight <= 0) {
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('項目を入力してください', centerX, centerY);
      return;
    }

    let startAngle = currentAngle;
    const twoPi = Math.PI * 2;

    items.forEach((item) => {
      const sliceAngle = (item.weight / totalWeight) * twoPi;
      const endAngle = startAngle + sliceAngle;

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.arc(centerX, centerY, radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.stroke();

      if (sliceAngle > 0.08) {
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(startAngle + sliceAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';

        const fontSize = Math.max(14, Math.min(26, sliceAngle * 42));
        ctx.font = `800 ${fontSize}px 'Noto Sans JP', sans-serif`;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 5;

        const maxLen = sliceAngle < 0.25 ? 6 : 11;
        const label = item.label.length > maxLen ? item.label.slice(0, maxLen - 1) + '…' : item.label;
        ctx.fillText(label, radius - 28, 0);
        ctx.restore();
      }

      startAngle = endAngle;
    });

    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, twoPi);
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(centerX, centerY, 28, 0, twoPi);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function hideResult() {
    if (!resultDisplay) return;
    resultDisplay.classList.add('invisible', 'opacity-0');
    resultDisplay.classList.remove('animate-pop-in');
  }

  function spin() {
    if (isSpinning || items.length < 2) return;

    if (window.SWT?.sound) SWT.sound.init();
    isSpinning = true;
    spinBtn.disabled = true;
    hideResult();

    const duration = 5000;
    const startAngle = currentAngle;
    const extraRotation = (Math.PI * 2) * (6 + Math.random() * 4);
    const targetAngle = startAngle + extraRotation;
    const startTime = performance.now();

    lastTickIndex = getIndexAtPointer(currentAngle);

    function animate(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easedProgress = easeOutQuart(progress);

      currentAngle = startAngle + (targetAngle - startAngle) * easedProgress;
      drawWheel();

      const currentIndex = getIndexAtPointer(currentAngle);
      if (currentIndex !== lastTickIndex && currentIndex !== -1) {
        lastTickIndex = currentIndex;
        if (window.SWT?.sound) SWT.sound.play('tick');
        triggerPointerTick();
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        isSpinning = false;
        spinBtn.disabled = false;
        showWinner();
      }
    }

    requestAnimationFrame(animate);
  }

  function showWinner() {
    const winningIndex = getIndexAtPointer(currentAngle);
    if (winningIndex === -1) return;

    const winner = items[winningIndex];
    const useWeight = weightEnabledToggle.checked;
    const prob = ((winner.weight / totalWeight) * 100).toFixed(1);
    const probLabel = useWeight
      ? `当選確率: ${prob}% (重み: ${winner.weight})`
      : `当選確率: ${prob}%`;

    if (resultText) resultText.textContent = winner.label;
    if (resultProb) resultProb.textContent = probLabel;

    if (resultDisplay) {
      resultDisplay.classList.remove('invisible', 'opacity-0');
      void resultDisplay.offsetWidth;
      resultDisplay.classList.add('animate-pop-in');
    }

    addHistoryEntry(winner, prob, useWeight);

    if (window.SWT?.sound) SWT.sound.play('win');
    if (window.SWT?.effects) SWT.effects.fireworks();

    if (removeWinnerToggle.checked) {
      setTimeout(() => {
        if (isSpinning) return;
        const [removedItem] = items.splice(winningIndex, 1);
        if (removedItem) {
          removedHistory.push({ raw: removedItem.raw, index: winningIndex });
          updateUndoRemoveUI();
        }
        itemsInput.value = items.map(it => it.raw).join('\n');
        parseItemsFromInput();
        drawWheel();
      }, 1200);
    }
  }

  function copyText(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text)
        .then(() => showToast(message))
        .catch(() => fallbackCopy(text, message));
    } else {
      fallbackCopy(text, message);
    }
  }

  function fallbackCopy(text, message) {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
      document.execCommand('copy');
      showToast(message);
    } catch (err) {
      console.warn('コピーに失敗しました');
    }
    document.body.removeChild(tempInput);
  }

  // イベントリスナー
  function refresh() {
    if (isSpinning) return;
    parseItemsFromInput();
    drawWheel();
  }

  itemsInput.addEventListener('input', refresh);
  weightEnabledToggle.addEventListener('change', refresh);
  removeWinnerToggle.addEventListener('change', updateUndoRemoveUI);

  if (undoRemoveBtn) {
    undoRemoveBtn.addEventListener('click', () => {
      if (isSpinning || removedHistory.length === 0) return;
      const lastRemoved = removedHistory.pop();
      const lines = itemsInput.value.split('\n').map(l => l.trim()).filter(Boolean);
      const insertIndex = Math.min(Math.max(0, lastRemoved.index), lines.length);
      lines.splice(insertIndex, 0, lastRemoved.raw);
      itemsInput.value = lines.join('\n');
      updateUndoRemoveUI();
      refresh();
      showToast(`「${lastRemoved.raw}」を元に戻しました`);
    });
  }

  clearBtn.addEventListener('click', () => {
    if (isSpinning) return;
    itemsInput.value = '';
    removedHistory = [];
    updateUndoRemoveUI();
    hideResult();
    refresh();
    itemsInput.focus();
  });

  spinBtn.addEventListener('click', spin);

  shuffleBtn.addEventListener('click', () => {
    if (isSpinning) return;
    const lines = itemsInput.value.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return;
    for (let i = lines.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lines[i], lines[j]] = [lines[j], lines[i]];
    }
    itemsInput.value = lines.join('\n');
    refresh();
  });

  copyUrlBtn.addEventListener('click', () => {
    const encoded = btoa(unescape(encodeURIComponent(itemsInput.value)));
    const accent = window.SWT?.theme ? SWT.theme.getAccentColor() : '';
    const w = weightEnabledToggle.checked ? '1' : '0';
    const sound = window.SWT?.sound?.isEnabled() ? '1' : '0';
    const transparent = window.SWT?.theme?.isTransparent() ? '&transparent=1' : '';
    const url = `${window.location.origin}${window.location.pathname}?items=${encodeURIComponent(encoded)}&accent=${encodeURIComponent(accent)}&w=${w}&sound=${sound}${transparent}`;
    copyText(url, '設定URLをクリップボードにコピーしました！');
  });

  copyHistoryBtn.addEventListener('click', () => {
    if (history.length === 0) return;
    const text = history
      .map(entry => `[${entry.time}] ${entry.label} (${entry.prob}%)`)
      .join('\n');
    copyText(text, '履歴をクリップボードにコピーしました！');
  });

  clearHistoryBtn.addEventListener('click', () => {
    history = [];
    renderHistory();
    showToast('履歴をクリアしました');
  });

  // 初期化
  loadFromUrl();
  refresh();
  renderHistory();
  updateUndoRemoveUI();
})();
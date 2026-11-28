const DEFAULT_SUPABASE = {
      url: '',
      anonKey: '',
      table: 'english_notebook_pages'
    };

    const CFG_KEY = 'en_notebook_supabase_cfg_v1';
    const FC_PROGRESS_KEY = 'en_notebook_flashcard_progress_v1';
    const FC_TABLE = 'flashcard_progress';

    const SAMPLE_PAGES_PERSONAL = [
      {
        id: 'page-b1-present-perfect',
        profile: 'personal',
        title: 'B1 Grammar: Present Perfect (have/has + V3/ed)',
        font: "'Mali', 'Be Vietnam Pro', sans-serif",
        line_height: 1.95,
        content: `
          <p><b>1. Cấu trúc cốt lõi:</b> <span class="hl-blue">S + have / has + V3/ed</span> (nhấn vào từ gạch chấm xanh bên dưới để xem nghĩa nhanh).</p>
          <blockquote>We <span class="vocab-term" data-word="have deployed" data-pos="have + V3/ed" data-meaning="đã triển khai (kết quả còn ảnh hưởng hiện tại)" data-note="Dùng với chủ ngữ số nhiều (We/They/You/I)">have deployed</span> two session hosts for the virtual desktop environment.</blockquote>
          <p><b>2. Phân biệt nhanh với Simple Past:</b></p>
          <ul>
            <li><span class="wavy-yellow">Present Perfect</span>: Hành động xảy ra trong quá khứ nhưng <span class="hl-yellow">không nêu rõ thời điểm</span> hoặc <span class="hl-green">vẫn còn kết quả ở hiện tại</span>.</li>
            <li><span class="wavy-pink">Simple Past</span>: Hành động đã chấm dứt hoàn toàn tại một mốc thời gian xác định (yesterday, last week, in 2025...).</li>
          </ul>
          <p><b>3. Từ vựng B1 trong công việc IT:</b></p>
          <ul>
            <li><span class="vocab-term" data-word="troubleshoot" data-pos="v /ˈtrʌb.əl.ʃuːt/" data-meaning="khắc phục sự cố, tìm nguyên nhân lỗi" data-note="V3/ed: troubleshot">troubleshoot</span>: The admin has <span class="wavy-cyan">already troubleshot</span> the network connection.</li>
            <li><span class="vocab-term" data-word="maintenance" data-pos="n /ˈmeɪn.tən.əns/" data-meaning="việc bảo trì, bảo dưỡng hệ thống" data-note="scheduled maintenance: bảo trì định kỳ">maintenance</span>: The building power <span class="hl-pink">maintenance</span> takes place this Sunday afternoon.</li>
          </ul>
        `
      },
      {
        id: 'page-b1-workplace-vocab',
        profile: 'personal',
        title: 'B1 Vocabulary: Workplace & Daily Communication',
        font: "'Patrick Hand', 'Be Vietnam Pro', cursive",
        line_height: 2.05,
        content: `
          <p>Ghi chú các cụm từ thực tế dùng trong thông báo nội bộ và giao tiếp hằng ngày:</p>
          <ul>
            <li><span class="vocab-term" data-word="in advance" data-pos="idiom" data-meaning="trước (về mặt thời gian)" data-note="VD: notify everyone in advance">in advance</span>: Please save all your work <span class="hl-yellow">in advance</span> before the scheduled power outage.</li>
            <li><span class="vocab-term" data-word="postpone" data-pos="v /pəʊstˈpəʊn/" data-meaning="trì hoãn, dời lại lịch" data-note="Đồng nghĩa: put off">postpone</span>: They decided to <span class="wavy-green">postpone</span> the server migration until next week.</li>
            <li><span class="vocab-term" data-word="accomplish" data-pos="v /əˈkʌm.plɪʃ/" data-meaning="hoàn thành, đạt được mục tiêu" data-note="Danh từ: accomplishment">accomplish</span>: She <span class="hl-blue">has accomplished</span> all her weekly training goals.</li>
          </ul>
        `
      }
    ];

    let currentProfile = 'personal';
    let pages = [];
    let activePageId = null;
    let savedRange = null;
    let activeVocabSpan = null;
    let deferredInstallPrompt = null;

    let fcCards = [];
    let fcFilter = 'all';
    let fcIndex = 0;
    let fcFlipped = false;
    let fcCloudSyncAvailable = true;

    const pageListEl = document.getElementById('pageList');
    const searchInputEl = document.getElementById('searchInput');
    const pageTitleInputEl = document.getElementById('pageTitleInput');
    const editorEl = document.getElementById('notebookEditor');
    const fontSelectEl = document.getElementById('fontSelect');
    const lhSliderEl = document.getElementById('lhSlider');
    const lhInputEl = document.getElementById('lhInput');
    const lhBadgeEl = document.getElementById('lhBadge');
    const pageStatusTextEl = document.getElementById('pageStatusText');
    const dbStatusDotEl = document.getElementById('dbStatusDot');
    const dbStatusLabelEl = document.getElementById('dbStatusLabel');
    const toastEl = document.getElementById('toast');

    const flashcardModal = document.getElementById('flashcardModal');
    const fcContentArea = document.getElementById('fcContentArea');
    const fcProgressCounter = document.getElementById('fcProgressCounter');
    const fcReviewCount = document.getElementById('fcReviewCount');
    const fcMasteredCount = document.getElementById('fcMasteredCount');

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(showToast._t);
      showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2800);
    }

    function getSupabaseCfg() {
      try {
        const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
        return {
          url: (saved.url || DEFAULT_SUPABASE.url || '').replace(/\/+$/, ''),
          anonKey: saved.anonKey || DEFAULT_SUPABASE.anonKey || '',
          table: saved.table || DEFAULT_SUPABASE.table || 'english_notebook_pages'
        };
      } catch (e) {
        return { ...DEFAULT_SUPABASE };
      }
    }

    function isSupabaseConfigured() {
      const cfg = getSupabaseCfg();
      return Boolean(cfg.url && cfg.anonKey && cfg.table);
    }

    function setDbStatus(state, label) {
      dbStatusDotEl.className = 'db-dot' + (state === 'connected' ? ' connected' : state === 'error' ? ' error' : '');
      dbStatusLabelEl.textContent = label;
    }

    function sbHeaders(extra = {}) {
      const cfg = getSupabaseCfg();
      return {
        'apikey': cfg.anonKey,
        'Authorization': `Bearer ${cfg.anonKey}`,
        'Content-Type': 'application/json',
        ...extra
      };
    }

    function sbEndpoint(query = '') {
      const cfg = getSupabaseCfg();
      return `${cfg.url}/rest/v1/${cfg.table}${query ? '?' + query : ''}`;
    }

    function fcEndpoint(query = '') {
      const cfg = getSupabaseCfg();
      return `${cfg.url}/rest/v1/${FC_TABLE}${query ? '?' + query : ''}`;
    }

    async function fetchPagesFromSupabase(profile) {
      currentProfile = profile;
      updateProfileUI();

      if (!isSupabaseConfigured()) {
        setDbStatus('pending', 'Chưa cấu hình Supabase');
        pages = [];
        activePageId = null;
        renderPageList();
        editorEl.innerHTML = '<p>Nhấn vào <b>Chưa kết nối Supabase</b> ở góc trên bên trái để nhập Project URL và Anon Key.</p>';
        pageTitleInputEl.value = 'Chưa kết nối Database';
        pageStatusTextEl.textContent = 'Chế độ lưu trữ: Supabase PostgreSQL (Chưa kết nối)';
        document.getElementById('supabaseModal').classList.add('visible');
        return;
      }

      try {
        setDbStatus('pending', 'Đang tải từ Supabase...');
        const url = sbEndpoint(`profile=eq.${encodeURIComponent(profile)}&order=updated_at.desc`);
        const res = await fetch(url, { headers: sbHeaders() });
        if (!res.ok) {
          const errText = await res.text();
          throw new Error(errText || `HTTP ${res.status}`);
        }
        const rows = await res.json();
        pages = Array.isArray(rows) ? rows : [];
        setDbStatus('connected', `Supabase • ${pages.length} trang`);

        if (pages.length === 0) {
          await createNewPage(true);
          return;
        }

        if (!activePageId || !pages.some(p => p.id === activePageId)) {
          activePageId = pages[0].id;
        }
        renderPageList();
        loadActivePage();
      } catch (err) {
        console.error(err);
        setDbStatus('error', 'Lỗi kết nối Supabase');
        showToast('Lỗi tải dữ liệu Supabase: Kiểm tra URL, Key hoặc bảng SQL');
      }
    }

    async function upsertPageToSupabase(pageObj) {
      if (!isSupabaseConfigured()) return false;
      try {
        const payload = {
          id: pageObj.id,
          profile: pageObj.profile || currentProfile,
          title: pageObj.title || 'Không tiêu đề',
          font: pageObj.font || "'Mali', 'Be Vietnam Pro', sans-serif",
          line_height: Number(pageObj.line_height || 1.95),
          content: pageObj.content || '',
          updated_at: new Date().toISOString()
        };

        const res = await fetch(sbEndpoint('on_conflict=id'), {
          method: 'POST',
          headers: sbHeaders({
            'Prefer': 'resolution=merge-duplicates,return=representation'
          }),
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errText = await res.text();
          throw new Error(errText || `HTTP ${res.status}`);
        }

        const updatedRows = await res.json();
        if (updatedRows && updatedRows[0]) {
          const idx = pages.findIndex(p => p.id === pageObj.id);
          if (idx >= 0) pages[idx] = updatedRows[0];
        }

        const label = currentProfile === 'personal' ? 'Cá nhân' : 'Khách';
        setDbStatus('connected', `Supabase • ${pages.length} trang`);
        pageStatusTextEl.textContent = `Supabase (${label}) • Đã lưu lúc ${new Date().toLocaleTimeString('vi-VN', {hour:'2-digit', minute:'2-digit', second:'2-digit'})}`;
        return true;
      } catch (err) {
        console.error(err);
        setDbStatus('error', 'Lỗi lưu Supabase');
        showToast('Không lưu được lên Supabase!');
        return false;
      }
    }

    async function deletePageFromSupabase(id) {
      if (!isSupabaseConfigured()) return false;
      try {
        const res = await fetch(sbEndpoint(`id=eq.${encodeURIComponent(id)}`), {
          method: 'DELETE',
          headers: sbHeaders()
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return true;
      } catch (err) {
        console.error(err);
        showToast('Lỗi khi xóa trang trên Supabase');
        return false;
      }
    }

    function updateProfileUI() {
      document.getElementById('btnProfilePersonal').classList.toggle('active', currentProfile === 'personal');
      document.getElementById('btnProfileGuest').classList.toggle('active', currentProfile === 'guest');
    }

    function getActivePage() {
      return pages.find(p => p.id === activePageId) || pages[0];
    }

    function formatDateVN(isoStr) {
      if (!isoStr) return '';
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    }

    function renderPageList() {
      const q = searchInputEl.value.trim().toLowerCase();
      pageListEl.innerHTML = '';

      const filtered = pages.filter(p => {
        if (!q) return true;
        const plain = (p.content || '').replace(/<[^>]+>/g, ' ').toLowerCase();
        return (p.title || '').toLowerCase().includes(q) || plain.includes(q);
      });

      filtered.forEach(page => {
        const item = document.createElement('div');
        item.className = 'page-item' + (page.id === activePageId ? ' active' : '');
        item.innerHTML = `
          <div class="page-item-info">
            <div class="page-item-title">${escapeHtml(page.title || 'Không tiêu đề')}</div>
            <div class="page-item-meta">
              <span>${formatDateVN(page.updated_at)}</span>
              <span>•</span>
              <span>${Number(page.line_height || 1.95).toFixed(2)}x</span>
            </div>
          </div>
          <div class="page-item-actions">
            <button class="icon-mini-btn" data-action="duplicate" title="Nhân đôi trang">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
            </button>
            <button class="icon-mini-btn danger" data-action="delete" title="Xóa trang">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
            </button>
          </div>
        `;

        item.addEventListener('click', async (e) => {
          const btn = e.target.closest('button');
          if (btn) {
            e.stopPropagation();
            const act = btn.dataset.action;
            if (act === 'duplicate') await duplicatePage(page.id);
            if (act === 'delete') await deletePage(page.id);
            return;
          }
          await syncCurrentPageToDB();
          activePageId = page.id;
          renderPageList();
          loadActivePage();
          document.getElementById('sidebar').classList.remove('open');
        });

        pageListEl.appendChild(item);
      });
    }

    function loadActivePage() {
      const page = getActivePage();
      if (!page) return;
      pageTitleInputEl.value = page.title || '';
      editorEl.innerHTML = page.content || '<p><br></p>';

      const font = page.font || "'Mali', 'Be Vietnam Pro', sans-serif";
      fontSelectEl.value = font;
      document.documentElement.style.setProperty('--editor-font', font);

      const lh = Number(page.line_height || 1.95);
      applyPageLineHeight(lh, false);
      hidePopover();

      const label = currentProfile === 'personal' ? 'Cá nhân' : 'Khách';
      pageStatusTextEl.textContent = `Supabase (${label}) • Đã đồng bộ`;
    }

    async function syncCurrentPageToDB() {
      const page = getActivePage();
      if (!page || !isSupabaseConfigured()) return;
      page.title = pageTitleInputEl.value.trim() || 'Không tiêu đề';
      page.content = editorEl.innerHTML;
      page.updated_at = new Date().toISOString();
      await upsertPageToSupabase(page);
    }

    async function createNewPage(isInitial = false) {
      if (!isSupabaseConfigured()) {
        document.getElementById('supabaseModal').classList.add('visible');
        return;
      }
      if (!isInitial) await syncCurrentPageToDB();

      const newPage = {
        id: 'page-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        profile: currentProfile,
        title: isInitial ? 'Ghi chú tiếng Anh đầu tiên' : `Ghi chú mới (${pages.length + 1})`,
        font: fontSelectEl.value,
        line_height: Number(lhInputEl.value || 1.95),
        content: '<p>Nhập từ vựng, cấu trúc câu hoặc đoạn văn tiếng Anh tại đây...</p>',
        updated_at: new Date().toISOString()
      };

      pages.unshift(newPage);
      activePageId = newPage.id;
      await upsertPageToSupabase(newPage);
      renderPageList();
      loadActivePage();
      if (!isInitial) {
        pageTitleInputEl.focus();
        pageTitleInputEl.select();
      }
    }

    async function duplicatePage(id) {
      await syncCurrentPageToDB();
      const src = pages.find(p => p.id === id);
      if (!src) return;
      const copy = {
        ...JSON.parse(JSON.stringify(src)),
        id: 'page-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        profile: currentProfile,
        title: src.title + ' (Bản sao)',
        updated_at: new Date().toISOString()
      };
      pages.unshift(copy);
      activePageId = copy.id;
      await upsertPageToSupabase(copy);
      renderPageList();
      loadActivePage();
      showToast('Đã nhân đôi trang trên Supabase');
    }

    async function deletePage(id) {
      if (pages.length <= 1) {
        showToast('Cần giữ lại ít nhất 1 trang ghi chú');
        return;
      }
      const ok = await deletePageFromSupabase(id);
      if (!ok) return;
      pages = pages.filter(p => p.id !== id);
      if (activePageId === id) {
        activePageId = pages[0].id;
      }
      setDbStatus('connected', `Supabase • ${pages.length} trang`);
      renderPageList();
      loadActivePage();
      showToast('Đã xóa trang khỏi Supabase');
    }

    function applyPageLineHeight(val, shouldSave = true) {
      const clamped = Math.min(3.0, Math.max(1.2, Number(val) || 1.95));
      const fixed = Number(clamped.toFixed(2));
      document.documentElement.style.setProperty('--page-line-height', fixed);
      lhSliderEl.value = fixed;
      lhInputEl.value = fixed.toFixed(2);
      lhBadgeEl.textContent = fixed.toFixed(2) + 'x';

      document.querySelectorAll('.preset-pill').forEach(btn => {
        btn.classList.toggle('active', Math.abs(Number(btn.dataset.lh) - fixed) < 0.02);
      });

      if (shouldSave) {
        const page = getActivePage();
        if (page) {
          page.line_height = fixed;
          scheduleAutoSave();
          renderPageList();
        }
      }
    }

    function getSelectedBlockElement() {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return null;
      let node = sel.anchorNode;
      while (node && node !== editorEl) {
        if (node.nodeType === 1 && ['P', 'DIV', 'BLOCKQUOTE', 'LI'].includes(node.tagName)) {
          return node;
        }
        node = node.parentNode;
      }
      return null;
    }

    document.getElementById('btnApplyBlockLh').addEventListener('click', () => {
      const block = getSelectedBlockElement();
      if (!block) {
        showToast('Đặt con trỏ vào đoạn văn cần chỉnh giãn dòng');
        return;
      }
      const val = Number(lhInputEl.value || 1.95).toFixed(2);
      block.style.lineHeight = val;
      block.setAttribute('data-line-height', val);
      scheduleAutoSave();
      showToast(`Đã đặt giãn dòng ${val}x cho đoạn đang chọn`);
    });

    document.getElementById('btnResetBlockLh').addEventListener('click', () => {
      const block = getSelectedBlockElement();
      if (!block) {
        showToast('Đặt con trỏ vào đoạn văn cần reset');
        return;
      }
      block.style.removeProperty('line-height');
      block.removeAttribute('data-line-height');
      scheduleAutoSave();
      showToast('Đã đưa đoạn về giãn dòng chung của trang');
    });

    function saveSelectionRange() {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        if (editorEl.contains(range.commonAncestorContainer)) {
          savedRange = range.cloneRange();
        }
      }
    }

    function restoreSelectionRange() {
      if (!savedRange) return false;
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRange);
      return true;
    }

    function wrapSelectionWithSpan(className, attrs = {}) {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount || sel.isCollapsed) {
        showToast('Hãy bôi đen từ hoặc cụm từ trước');
        return null;
      }
      const range = sel.getRangeAt(0);
      if (!editorEl.contains(range.commonAncestorContainer)) {
        showToast('Vùng chọn phải nằm trong trang ghi chú');
        return null;
      }

      const span = document.createElement('span');
      if (className) span.className = className;
      Object.entries(attrs).forEach(([k, v]) => span.setAttribute(k, v));

      try {
        range.surroundContents(span);
      } catch (e) {
        const fragment = range.extractContents();
        span.appendChild(fragment);
        range.insertNode(span);
      }

      sel.removeAllRanges();
      scheduleAutoSave();
      return span;
    }

    document.querySelectorAll('[data-hl]').forEach(btn => {
      btn.addEventListener('mousedown', e => e.preventDefault());
      btn.addEventListener('click', () => wrapSelectionWithSpan(btn.dataset.hl));
    });

    document.querySelectorAll('[data-wavy]').forEach(btn => {
      btn.addEventListener('mousedown', e => e.preventDefault());
      btn.addEventListener('click', () => wrapSelectionWithSpan(btn.dataset.wavy));
    });

    document.querySelectorAll('[data-cmd]').forEach(btn => {
      btn.addEventListener('mousedown', e => e.preventDefault());
      btn.addEventListener('click', () => {
        document.execCommand(btn.dataset.cmd, false, null);
        scheduleAutoSave();
      });
    });

    fontSelectEl.addEventListener('change', () => {
      const font = fontSelectEl.value;
      document.documentElement.style.setProperty('--editor-font', font);
      const page = getActivePage();
      if (page) {
        page.font = font;
        scheduleAutoSave();
      }
    });

    document.getElementById('btnApplyFontSelection').addEventListener('mousedown', e => e.preventDefault());
    document.getElementById('btnApplyFontSelection').addEventListener('click', () => {
      const span = wrapSelectionWithSpan('');
      if (span) {
        span.style.fontFamily = fontSelectEl.value;
        scheduleAutoSave();
        showToast('Đã đổi font cho vùng chọn');
      }
    });

    document.getElementById('btnClearMark').addEventListener('mousedown', e => e.preventDefault());
    document.getElementById('btnClearMark').addEventListener('click', () => {
      const sel = window.getSelection();
      if (!sel || !sel.rangeCount) return;
      let node = sel.anchorNode;
      while (node && node !== editorEl) {
        if (node.nodeType === 1 && node.tagName === 'SPAN' && !node.classList.contains('vocab-term')) {
          const parent = node.parentNode;
          while (node.firstChild) parent.insertBefore(node.firstChild, node);
          parent.removeChild(node);
          scheduleAutoSave();
          showToast('Đã gỡ đánh dấu');
          return;
        }
        node = node.parentNode;
      }
      showToast('Đặt con trỏ vào chữ đã highlight/gạch sóng để gỡ');
    });

    const vocabModal = document.getElementById('vocabModal');
    const vocabWordInput = document.getElementById('vocabWordInput');
    const vocabPosInput = document.getElementById('vocabPosInput');
    const vocabMeaningInput = document.getElementById('vocabMeaningInput');
    const vocabNoteInput = document.getElementById('vocabNoteInput');
    let editingExistingVocab = false;

    document.getElementById('btnAddMeaning').addEventListener('mousedown', e => {
      e.preventDefault();
      saveSelectionRange();
    });

    document.getElementById('btnAddMeaning').addEventListener('click', async () => {
      const sel = window.getSelection();
      const text = sel ? sel.toString().trim() : '';
      if (!text) {
        showToast('Hãy bôi đen từ hoặc cụm từ tiếng Anh cần gán nghĩa');
        return;
      }
      saveSelectionRange();
      editingExistingVocab = false;
      vocabWordInput.value = text;
      vocabPosInput.value = '';
      vocabMeaningInput.value = '';
      vocabNoteInput.value = '';
      setIpaStatus('', 'Đang tự động tra phiên âm IPA...');
      vocabModal.classList.add('visible');
      setTimeout(() => vocabMeaningInput.focus(), 50);
      await autoFillVocabIpa(text, false);
    });

    document.getElementById('btnFetchIpaNow').addEventListener('click', async () => {
      await autoFillVocabIpa(vocabWordInput.value, true);
    });

    document.getElementById('btnModalSpeakUs').addEventListener('click', () => {
      speakEnglishWord(vocabWordInput.value, 'en-US');
    });

    document.getElementById('btnModalSpeakUk').addEventListener('click', () => {
      speakEnglishWord(vocabWordInput.value, 'en-GB');
    });

    document.getElementById('btnPopSpeak').addEventListener('click', () => {
      if (!activeVocabSpan) return;
      const word = activeVocabSpan.getAttribute('data-word') || activeVocabSpan.textContent.trim();
      speakEnglishWord(word, 'en-US');
    });

    document.getElementById('btnSaveVocab').addEventListener('click', () => {
      const meaning = vocabMeaningInput.value.trim();
      if (!meaning) {
        showToast('Vui lòng nhập nghĩa tiếng Việt');
        vocabMeaningInput.focus();
        return;
      }

      if (editingExistingVocab && activeVocabSpan) {
        activeVocabSpan.setAttribute('data-pos', vocabPosInput.value.trim());
        activeVocabSpan.setAttribute('data-meaning', meaning);
        activeVocabSpan.setAttribute('data-note', vocabNoteInput.value.trim());
        scheduleAutoSave();
        showPopoverForSpan(activeVocabSpan);
        showToast('Đã cập nhật giải nghĩa');
      } else {
        restoreSelectionRange();
        const span = wrapSelectionWithSpan('vocab-term', {
          'data-word': vocabWordInput.value.trim(),
          'data-pos': vocabPosInput.value.trim(),
          'data-meaning': meaning,
          'data-note': vocabNoteInput.value.trim()
        });
        if (span) showToast('Đã gắn nghĩa tiếng Việt');
      }
      vocabModal.classList.remove('visible');
    });

    document.getElementById('btnCloseVocabModal').addEventListener('click', () => vocabModal.classList.remove('visible'));
    document.getElementById('btnCancelVocab').addEventListener('click', () => vocabModal.classList.remove('visible'));

    const meaningPopover = document.getElementById('meaningPopover');
    function showPopoverForSpan(span) {
      activeVocabSpan = span;
      const word = span.getAttribute('data-word') || span.textContent.trim();
      const pos = span.getAttribute('data-pos') || '';
      const meaning = span.getAttribute('data-meaning') || '';
      const note = span.getAttribute('data-note') || '';

      document.getElementById('popWord').textContent = word;
      const posEl = document.getElementById('popPos');
      if (pos) {
        posEl.textContent = pos;
        posEl.style.display = 'inline-block';
      } else {
        posEl.style.display = 'none';
      }

      document.getElementById('popMeaning').textContent = meaning;
      const noteEl = document.getElementById('popNote');
      if (note) {
        noteEl.textContent = '💡 ' + note;
        noteEl.style.display = 'block';
      } else {
        noteEl.style.display = 'none';
      }

      const rect = span.getBoundingClientRect();
      meaningPopover.classList.add('visible');

      const popW = 310;
      let left = Math.min(Math.max(12, rect.left), window.innerWidth - popW - 12);
      let top = rect.bottom + 8;
      if (top + 180 > window.innerHeight) {
        top = Math.max(12, rect.top - 175);
      }

      meaningPopover.style.left = left + 'px';
      meaningPopover.style.top = top + 'px';
    }

    function hidePopover() {
      meaningPopover.classList.remove('visible');
    }

    editorEl.addEventListener('click', (e) => {
      const term = e.target.closest('.vocab-term');
      if (term) {
        e.stopPropagation();
        showPopoverForSpan(term);
      } else {
        hidePopover();
      }
    });

    document.getElementById('btnClosePopover').addEventListener('click', hidePopover);

    document.getElementById('btnEditVocab').addEventListener('click', () => {
      if (!activeVocabSpan) return;
      editingExistingVocab = true;
      vocabWordInput.value = activeVocabSpan.getAttribute('data-word') || activeVocabSpan.textContent.trim();
      vocabPosInput.value = activeVocabSpan.getAttribute('data-pos') || '';
      vocabMeaningInput.value = activeVocabSpan.getAttribute('data-meaning') || '';
      vocabNoteInput.value = activeVocabSpan.getAttribute('data-note') || '';
      setIpaStatus(vocabPosInput.value.trim() ? 'ok' : '', vocabPosInput.value.trim() ? 'Đã có phiên âm/loại từ' : 'Có thể bấm Tra lại IPA');
      hidePopover();
      vocabModal.classList.add('visible');
      setTimeout(() => vocabMeaningInput.focus(), 50);
    });

    document.getElementById('btnRemoveVocab').addEventListener('click', () => {
      if (!activeVocabSpan) return;
      const parent = activeVocabSpan.parentNode;
      while (activeVocabSpan.firstChild) {
        parent.insertBefore(activeVocabSpan.firstChild, activeVocabSpan);
      }
      parent.removeChild(activeVocabSpan);
      activeVocabSpan = null;
      hidePopover();
      scheduleAutoSave();
      showToast('Đã gỡ nhãn giải nghĩa');
    });

    // ==========================================
    // 5B. CHỨC NĂNG FLASHCARD TỪ VỰNG (ĐỒNG BỘ SUPABASE)
    // ==========================================
    function loadFlashcardProgressMap() {
      try {
        return JSON.parse(localStorage.getItem(FC_PROGRESS_KEY) || '{}');
      } catch (e) {
        return {};
      }
    }

    function saveFlashcardProgressMap(map) {
      try {
        localStorage.setItem(FC_PROGRESS_KEY, JSON.stringify(map));
      } catch (e) {}
    }

    async function fetchFlashcardProgressFromSupabase(profile, pageId) {
      if (!isSupabaseConfigured() || !fcCloudSyncAvailable) return null;
      try {
        const q = `profile=eq.${encodeURIComponent(profile)}&page_id=eq.${encodeURIComponent(pageId)}`;
        const res = await fetch(fcEndpoint(q), { headers: sbHeaders() });
        if (!res.ok) {
          if (res.status === 404) {
            fcCloudSyncAvailable = false;
          }
          return null;
        }
        const rows = await res.json();
        if (!Array.isArray(rows)) return null;
        const map = {};
        rows.forEach(r => {
          if (r && r.card_id) {
            map[r.card_id] = {
              status: r.status || 'review',
              review_count: Number(r.review_count || 0)
            };
          }
        });
        return map;
      } catch (e) {
        return null;
      }
    }

    async function upsertFlashcardProgressToSupabase(card, reviewCount = 1) {
      if (!isSupabaseConfigured() || !fcCloudSyncAvailable) return false;
      const page = getActivePage();
      try {
        const payload = {
          card_id: card.id,
          profile: currentProfile,
          page_id: page ? page.id : 'default',
          status: card.status || 'review',
          review_count: reviewCount,
          updated_at: new Date().toISOString()
        };
        const res = await fetch(fcEndpoint('on_conflict=card_id'), {
          method: 'POST',
          headers: sbHeaders({
            'Prefer': 'resolution=merge-duplicates,return=representation'
          }),
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          if (res.status === 404) fcCloudSyncAvailable = false;
          return false;
        }
        return true;
      } catch (e) {
        return false;
      }
    }

    async function resetFlashcardProgressOnSupabaseForPage(pageId) {
      if (!isSupabaseConfigured() || !fcCloudSyncAvailable) return false;
      try {
        const q = `profile=eq.${encodeURIComponent(currentProfile)}&page_id=eq.${encodeURIComponent(pageId)}`;
        const res = await fetch(fcEndpoint(q), {
          method: 'DELETE',
          headers: sbHeaders()
        });
        if (!res.ok) {
          if (res.status === 404) fcCloudSyncAvailable = false;
          return false;
        }
        return true;
      } catch (e) {
        return false;
      }
    }

    function extractContextSentence(span) {
      const block = span.closest('p, li, blockquote, div');
      if (!block) return '';
      const clone = block.cloneNode(true);
      return clone.textContent.replace(/\s+/g, ' ').trim();
    }

    async function buildFlashcardsFromCurrentPage() {
      const page = getActivePage();
      const pageId = page ? page.id : 'default';
      const pageKey = `${currentProfile}:${pageId}`;
      const localMap = loadFlashcardProgressMap();
      const cloudMap = await fetchFlashcardProgressFromSupabase(currentProfile, pageId);

      if (cloudMap) {
        Object.entries(cloudMap).forEach(([k, v]) => {
          localMap[k] = v.status;
        });
        saveFlashcardProgressMap(localMap);
      }

      const spans = Array.from(editorEl.querySelectorAll('.vocab-term'));
      const seen = new Map();
      spans.forEach((span, idx) => {
        const word = (span.getAttribute('data-word') || span.textContent || '').trim();
        const meaning = (span.getAttribute('data-meaning') || '').trim();
        if (!word || !meaning) return;

        const pos = (span.getAttribute('data-pos') || '').trim();
        const note = (span.getAttribute('data-note') || '').trim();
        const context = extractContextSentence(span);
        const cardId = `${pageKey}::${word.toLowerCase()}::${meaning.toLowerCase()}`;

        const cloudEntry = cloudMap ? cloudMap[cardId] : null;
        const resolvedStatus = cloudEntry ? cloudEntry.status : (localMap[cardId] || 'review');
        const resolvedCount = cloudEntry ? cloudEntry.review_count : 0;

        if (!seen.has(cardId)) {
          seen.set(cardId, {
            id: cardId,
            order: idx,
            word,
            pos,
            meaning,
            note,
            context: context !== word ? context : '',
            status: resolvedStatus,
            reviewCount: resolvedCount
          });
        }
      });

      fcCards = Array.from(seen.values());
      fcIndex = 0;
      fcFlipped = false;
    }

    function getFilteredFlashcards() {
      if (fcFilter === 'mastered') return fcCards.filter(c => c.status === 'mastered');
      if (fcFilter === 'review') return fcCards.filter(c => c.status !== 'mastered');
      return fcCards;
    }

    const ipaCache = new Map();
    let activeAudioEl = null;

    function setIpaStatus(type, text) {
      const badge = document.getElementById('ipaLookupStatus');
      if (!badge) return;
      badge.className = 'ipa-status-badge' + (type === 'ok' ? ' ok' : type === 'warn' ? ' warn' : '');
      badge.textContent = text;
    }

    function normalizeLookupWord(raw) {
      const cleaned = String(raw || '')
        .trim()
        .replace(/^[“"'‘’(\[\s]+|[”"'’)\],.?!;:\s]+$/g, '');
      const firstToken = cleaned.split(/\s+/)[0].replace(/[^A-Za-z'-]/g, '');
      return {
        full: cleaned,
        token: firstToken.toLowerCase(),
        isPhrase: cleaned.includes(' ')
      };
    }

    async function lookupWordPhonetics(rawWord) {
      const info = normalizeLookupWord(rawWord);
      if (!info.token) {
        return { pos: '', phonetic: '', combined: '', audioUrl: '', source: 'none' };
      }

      if (ipaCache.has(info.token)) {
        return ipaCache.get(info.token);
      }

      try {
        const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(info.token)}`);
        if (!res.ok) {
          const fallback = { pos: '', phonetic: '', combined: '', audioUrl: '', source: 'not-found' };
          ipaCache.set(info.token, fallback);
          return fallback;
        }

        const data = await res.json();
        const entry = Array.isArray(data) ? data[0] : null;
        if (!entry) {
          const fallback = { pos: '', phonetic: '', combined: '', audioUrl: '', source: 'not-found' };
          ipaCache.set(info.token, fallback);
          return fallback;
        }

        const phonetics = Array.isArray(entry.phonetics) ? entry.phonetics : [];
        const usPhon = phonetics.find(p => p.text && (p.audio || '').includes('-us')) || phonetics.find(p => p.text);
        const ukPhon = phonetics.find(p => p.text && (p.audio || '').includes('-uk'));
        const phoneticText = (usPhon && usPhon.text) || entry.phonetic || (ukPhon && ukPhon.text) || '';

        const meanings = Array.isArray(entry.meanings) ? entry.meanings : [];
        const posShortMap = {
          noun: 'n',
          verb: 'v',
          adjective: 'adj',
          adverb: 'adv',
          preposition: 'prep',
          conjunction: 'conj',
          pronoun: 'pron',
          interjection: 'interj'
        };
        const firstPosRaw = (meanings[0] && meanings[0].partOfSpeech) ? meanings[0].partOfSpeech.toLowerCase() : '';
        const posShort = info.isPhrase ? 'phrase' : (posShortMap[firstPosRaw] || firstPosRaw || '');

        const audioEntry = phonetics.find(p => p.audio && p.audio.trim()) || {};
        const audioUrl = audioEntry.audio || '';

        const parts = [];
        if (posShort) parts.push(posShort);
        if (phoneticText) parts.push(phoneticText);
        const combined = parts.join(' ');

        const result = {
          pos: posShort,
          phonetic: phoneticText,
          combined,
          audioUrl,
          source: 'dictionaryapi'
        };

        ipaCache.set(info.token, result);
        return result;
      } catch (e) {
        return { pos: '', phonetic: '', combined: '', audioUrl: '', source: 'error' };
      }
    }

    async function autoFillVocabIpa(rawWord, forceOverwrite = false) {
      const info = normalizeLookupWord(rawWord);
      if (!info.token) {
        setIpaStatus('warn', 'Không nhận diện được chữ tiếng Anh');
        return;
      }

      setIpaStatus('', info.isPhrase ? `Đang tra IPA từ đầu "${info.token}"...` : `Đang tra IPA cho "${info.token}"...`);
      const res = await lookupWordPhonetics(rawWord);

      if (res.combined) {
        if (forceOverwrite || !vocabPosInput.value.trim()) {
          vocabPosInput.value = res.combined;
        }
        setIpaStatus('ok', res.phonetic ? `Đã tìm thấy: ${res.phonetic}` : `Loại từ: ${res.pos}`);
        document.getElementById('ipaAudioHint').textContent = res.audioUrl ? 'Có sẵn audio từ điển' : 'Dùng giọng đọc trình duyệt';
      } else if (res.source === 'not-found') {
        setIpaStatus('warn', `Chưa có IPA trong từ điển cho "${info.token}"`);
      } else {
        setIpaStatus('warn', 'Không thể tra IPA lúc này (có thể nhập tay)');
      }
    }

    function speakEnglishWord(word, accent = 'en-US') {
      const text = String(word || '').trim();
      if (!text) return;

      if (activeAudioEl) {
        activeAudioEl.pause();
        activeAudioEl = null;
      }

      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = accent;
        utter.rate = 0.92;

        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const matchedVoice = voices.find(v => v.lang && v.lang.toLowerCase().replace('_', '-') === accent.toLowerCase())
          || voices.find(v => v.lang && v.lang.toLowerCase().startsWith(accent.slice(0, 2).toLowerCase()));
        if (matchedVoice) {
          utter.voice = matchedVoice;
        }

        utter.onerror = async () => {
          const info = await lookupWordPhonetics(text);
          if (info.audioUrl) {
            activeAudioEl = new Audio(info.audioUrl);
            activeAudioEl.play().catch(() => {});
          }
        };

        window.speechSynthesis.speak(utter);
      } else {
        lookupWordPhonetics(text).then(info => {
          if (info.audioUrl) {
            activeAudioEl = new Audio(info.audioUrl);
            activeAudioEl.play().catch(() => {});
          }
        });
      }
    }

    function renderFlashcardModal() {
      const total = fcCards.length;
      const mastered = fcCards.filter(c => c.status === 'mastered').length;
      const review = total - mastered;

      fcReviewCount.textContent = `Cần ôn: ${review}`;
      fcMasteredCount.textContent = `Đã thuộc: ${mastered}`;

      const list = getFilteredFlashcards();
      if (list.length === 0) {
        fcProgressCounter.textContent = `0 / 0`;
        const emptyMsg = total === 0
          ? 'Trang hiện tại chưa có từ vựng nào được gán nghĩa tiếng Việt. Hãy bôi đen từ trong bài rồi bấm <b>Gán nghĩa VN</b>.'
          : 'Không có thẻ nào trong bộ lọc này. Hãy chuyển sang tab <b>Tất cả</b> hoặc <b>Đặt lại</b> trạng thái.';
        fcContentArea.innerHTML = `<div class="fc-empty-state">${emptyMsg}</div>`;
        return;
      }

      if (fcIndex >= list.length) fcIndex = 0;
      if (fcIndex < 0) fcIndex = list.length - 1;

      const card = list[fcIndex];
      fcProgressCounter.textContent = `Thẻ ${fcIndex + 1} / ${list.length}`;

      fcContentArea.innerHTML = `
        <div class="fc-stage">
          <div class="fc-card ${fcFlipped ? 'flipped' : ''}" id="fcFlipCard" title="Nhấn để lật thẻ">
            <div class="fc-face fc-face-front">
              <div class="fc-face-label">
                <span>Mặt trước • Tiếng Anh</span>
                <span class="fc-pill ${card.status === 'mastered' ? 'mastered' : 'review'}">${card.status === 'mastered' ? 'Đã thuộc' : 'Cần ôn'}</span>
              </div>
              <div class="fc-word-main">
                <div class="fc-word-en">${escapeHtml(card.word)}</div>
                ${card.pos ? `<span class="fc-pos">${escapeHtml(card.pos)}</span>` : ''}
              </div>
              <div class="fc-hint-footer">Nhấn vào thẻ hoặc phím Space để xem nghĩa tiếng Việt</div>
            </div>

            <div class="fc-face fc-face-back">
              <div class="fc-face-label">
                <span>Mặt sau • Nghĩa tiếng Việt</span>
                <span>${escapeHtml(card.word)}</span>
              </div>
              <div style="margin: 12px 0;">
                <div class="fc-meaning-vi">${escapeHtml(card.meaning)}</div>
                ${card.context ? `<div class="fc-context-box">${escapeHtml(card.context)}</div>` : ''}
                ${card.note ? `<div class="fc-note-box">💡 ${escapeHtml(card.note)}</div>` : ''}
              </div>
              <div class="fc-hint-footer">Đánh dấu mức độ nhớ bên dưới để tiếp tục</div>
            </div>
          </div>
        </div>

        <div class="fc-actions-grid">
          <button class="fc-rate-btn again" id="btnFcMarkReview">Cần ôn lại</button>
          <button class="fc-rate-btn flip" id="btnFcToggleFlip">${fcFlipped ? 'Xem mặt trước' : 'Lật thẻ'}</button>
          <button class="fc-rate-btn know" id="btnFcMarkMastered">Đã thuộc</button>
        </div>

        <div class="fc-nav-row">
          <div class="fc-speak-group">
            <button class="btn-subtle" id="btnFcSpeakUs" title="Nghe phát âm giọng Mỹ (en-US)">🔊 US</button>
            <button class="btn-subtle" id="btnFcSpeakUk" title="Nghe phát âm giọng Anh (en-GB)">🔊 UK</button>
          </div>
          <div style="display:flex; gap:8px;">
            <button class="btn-subtle" id="btnFcPrev">← Trước</button>
            <button class="btn-subtle" id="btnFcNext">Sau →</button>
          </div>
        </div>
      `;

      document.getElementById('fcFlipCard').addEventListener('click', () => {
        fcFlipped = !fcFlipped;
        renderFlashcardModal();
      });

      document.getElementById('btnFcToggleFlip').addEventListener('click', () => {
        fcFlipped = !fcFlipped;
        renderFlashcardModal();
      });

      document.getElementById('btnFcMarkReview').addEventListener('click', () => {
        setCardStatus(card.id, 'review');
      });

      document.getElementById('btnFcMarkMastered').addEventListener('click', () => {
        setCardStatus(card.id, 'mastered');
      });

      document.getElementById('btnFcSpeakUs').addEventListener('click', () => {
        speakEnglishWord(card.word, 'en-US');
      });

      document.getElementById('btnFcSpeakUk').addEventListener('click', () => {
        speakEnglishWord(card.word, 'en-GB');
      });

      document.getElementById('btnFcPrev').addEventListener('click', () => {
        fcFlipped = false;
        fcIndex = (fcIndex - 1 + list.length) % list.length;
        renderFlashcardModal();
      });

      document.getElementById('btnFcNext').addEventListener('click', () => {
        fcFlipped = false;
        fcIndex = (fcIndex + 1) % list.length;
        renderFlashcardModal();
      });
    }

    async function setCardStatus(cardId, status) {
      const target = fcCards.find(c => c.id === cardId);
      if (!target) return;
      target.status = status;
      target.reviewCount = Number(target.reviewCount || 0) + 1;

      const progressMap = loadFlashcardProgressMap();
      progressMap[cardId] = status;
      saveFlashcardProgressMap(progressMap);

      fcFlipped = false;
      const filteredAfter = getFilteredFlashcards();
      if (fcIndex >= filteredAfter.length) fcIndex = 0;
      renderFlashcardModal();

      const synced = await upsertFlashcardProgressToSupabase(target, target.reviewCount);
      if (synced) {
        showToast(status === 'mastered' ? 'Đã lưu: Đã thuộc (Supabase)' : 'Đã lưu: Cần ôn lại (Supabase)');
      }
    }

    document.getElementById('btnOpenFlashcards').addEventListener('click', async () => {
      hidePopover();
      fcCloudSyncAvailable = true;
      fcFilter = 'all';
      document.querySelectorAll('[data-fc-filter]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.fcFilter === 'all');
      });
      fcContentArea.innerHTML = '<div class="fc-empty-state">Đang tải tiến độ flashcard từ Supabase...</div>';
      flashcardModal.classList.add('visible');
      await buildFlashcardsFromCurrentPage();
      renderFlashcardModal();
    });

    document.getElementById('btnCloseFlashcardModal').addEventListener('click', () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      flashcardModal.classList.remove('visible');
    });

    document.querySelectorAll('[data-fc-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        fcFilter = btn.dataset.fcFilter;
        fcIndex = 0;
        fcFlipped = false;
        document.querySelectorAll('[data-fc-filter]').forEach(b => {
          b.classList.toggle('active', b.dataset.fcFilter === fcFilter);
        });
        renderFlashcardModal();
      });
    });

    document.getElementById('btnFcShuffle').addEventListener('click', () => {
      for (let i = fcCards.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [fcCards[i], fcCards[j]] = [fcCards[j], fcCards[i]];
      }
      fcIndex = 0;
      fcFlipped = false;
      renderFlashcardModal();
      showToast('Đã trộn thứ tự flashcard');
    });

    document.getElementById('btnFcResetProgress').addEventListener('click', async () => {
      const page = getActivePage();
      const progressMap = loadFlashcardProgressMap();
      fcCards.forEach(c => {
        c.status = 'review';
        c.reviewCount = 0;
        delete progressMap[c.id];
      });
      saveFlashcardProgressMap(progressMap);
      fcIndex = 0;
      fcFlipped = false;
      renderFlashcardModal();
      if (page) await resetFlashcardProgressOnSupabaseForPage(page.id);
      showToast('Đã đặt lại tất cả thẻ về Cần ôn & đồng bộ Supabase');
    });

    document.addEventListener('keydown', (e) => {
      if (!flashcardModal.classList.contains('visible')) return;
      const list = getFilteredFlashcards();
      if (!list.length) return;
      if (e.code === 'Space' || e.key === 'Enter') {
        if (document.activeElement && ['BUTTON'].includes(document.activeElement.tagName)) return;
        e.preventDefault();
        fcFlipped = !fcFlipped;
        renderFlashcardModal();
      } else if (e.key === 'ArrowRight') {
        fcFlipped = false;
        fcIndex = (fcIndex + 1) % list.length;
        renderFlashcardModal();
      } else if (e.key === 'ArrowLeft') {
        fcFlipped = false;
        fcIndex = (fcIndex - 1 + list.length) % list.length;
        renderFlashcardModal();
      } else if (e.key === 'Escape') {
        flashcardModal.classList.remove('visible');
      }
    });

    const supabaseModal = document.getElementById('supabaseModal');
    const sbUrlInput = document.getElementById('sbUrlInput');
    const sbKeyInput = document.getElementById('sbKeyInput');
    const sbTableInput = document.getElementById('sbTableInput');

    document.getElementById('btnOpenSupabaseModal').addEventListener('click', () => {
      const cfg = getSupabaseCfg();
      sbUrlInput.value = cfg.url || '';
      sbKeyInput.value = cfg.anonKey || '';
      sbTableInput.value = cfg.table || 'english_notebook_pages';
      supabaseModal.classList.add('visible');
    });

    document.getElementById('btnCloseSupabaseModal').addEventListener('click', () => {
      supabaseModal.classList.remove('visible');
    });

    document.getElementById('btnCopySql').addEventListener('click', async () => {
      const sql = document.getElementById('sqlSnippetBox').textContent;
      try {
        await navigator.clipboard.writeText(sql);
        showToast('Đã sao chép lệnh SQL vào clipboard');
      } catch (e) {
        showToast('Hãy bôi đen và copy đoạn SQL bên trên');
      }
    });

    document.getElementById('btnSaveSupabase').addEventListener('click', async () => {
      const url = sbUrlInput.value.trim().replace(/\/+$/, '');
      const anonKey = sbKeyInput.value.trim();
      const table = sbTableInput.value.trim() || 'english_notebook_pages';

      if (!url || !anonKey) {
        showToast('Vui lòng nhập Project URL và Anon Key');
        return;
      }

      localStorage.setItem(CFG_KEY, JSON.stringify({ url, anonKey, table }));
      supabaseModal.classList.remove('visible');
      await fetchPagesFromSupabase(currentProfile);
      showToast('Đã kết nối Supabase Database!');
    });

    document.getElementById('btnSeedSamples').addEventListener('click', async () => {
      if (!isSupabaseConfigured()) {
        showToast('Hãy lưu Project URL và Anon Key trước');
        return;
      }
      showToast('Đang nạp 2 bài mẫu B1 vào Supabase...');
      for (const sample of SAMPLE_PAGES_PERSONAL) {
        await upsertPageToSupabase({
          ...sample,
          profile: currentProfile,
          updated_at: new Date().toISOString()
        });
      }
      supabaseModal.classList.remove('visible');
      await fetchPagesFromSupabase(currentProfile);
      showToast('Đã nạp xong 2 trang mẫu B1!');
    });

    document.getElementById('btnRefreshDb').addEventListener('click', async () => {
      await fetchPagesFromSupabase(currentProfile);
      showToast('Đã đồng bộ lại từ Supabase');
    });

    document.getElementById('btnExportJson').addEventListener('click', async () => {
      await syncCurrentPageToDB();
      const blob = new Blob([JSON.stringify(pages, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `supabase-so-tay-${currentProfile}-${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Đã xuất bản sao lưu JSON');
    });

    const fileImportInput = document.getElementById('fileImportInput');
    document.getElementById('btnImportJson').addEventListener('click', () => fileImportInput.click());
    fileImportInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const imported = JSON.parse(ev.target.result);
          if (Array.isArray(imported) && imported.length > 0) {
            showToast('Đang đẩy dữ liệu JSON lên Supabase...');
            for (const p of imported) {
              await upsertPageToSupabase({
                id: p.id || ('page-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
                profile: currentProfile,
                title: p.title || 'Trang nhập từ JSON',
                font: p.font || "'Mali', 'Be Vietnam Pro', sans-serif",
                line_height: Number(p.line_height || p.lineHeight || 1.95),
                content: p.content || ''
              });
            }
            await fetchPagesFromSupabase(currentProfile);
            showToast(`Đã nhập ${imported.length} trang vào Supabase`);
          } else {
            showToast('File JSON không hợp lệ');
          }
        } catch (err) {
          showToast('Lỗi đọc file JSON');
        }
      };
      reader.readAsText(file);
      fileImportInput.value = '';
    });

    document.getElementById('chkPrintMeanings').addEventListener('change', (e) => {
      document.body.classList.toggle('print-with-meanings', e.target.checked);
    });

    document.getElementById('chkPrintLineHeight').addEventListener('change', (e) => {
      document.body.classList.toggle('print-keep-line-height', e.target.checked);
    });

    document.getElementById('btnExportPdf').addEventListener('click', async () => {
      await syncCurrentPageToDB();
      hidePopover();
      window.print();
    });

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    }

    document.getElementById('btnProfilePersonal').addEventListener('click', async () => {
      if (currentProfile === 'personal') return;
      await syncCurrentPageToDB();
      activePageId = null;
      await fetchPagesFromSupabase('personal');
      showToast('Đã chuyển sang hồ sơ Cá nhân');
    });

    document.getElementById('btnProfileGuest').addEventListener('click', async () => {
      if (currentProfile === 'guest') return;
      await syncCurrentPageToDB();
      activePageId = null;
      await fetchPagesFromSupabase('guest');
      showToast('Đã chuyển sang chế độ Khách');
    });

    document.getElementById('btnNewPage').addEventListener('click', () => createNewPage(false));
    searchInputEl.addEventListener('input', renderPageList);

    let saveTimer = null;
    function scheduleAutoSave() {
      pageStatusTextEl.textContent = 'Đang lưu lên Supabase...';
      clearTimeout(saveTimer);
      saveTimer = setTimeout(async () => {
        await syncCurrentPageToDB();
        renderPageList();
      }, 650);
    }

    pageTitleInputEl.addEventListener('input', scheduleAutoSave);
    editorEl.addEventListener('input', scheduleAutoSave);

    document.querySelectorAll('.preset-pill').forEach(btn => {
      btn.addEventListener('click', () => applyPageLineHeight(btn.dataset.lh, true));
    });
    lhSliderEl.addEventListener('input', () => applyPageLineHeight(lhSliderEl.value, true));
    lhInputEl.addEventListener('change', () => applyPageLineHeight(lhInputEl.value, true));

    document.getElementById('openSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
    });
    document.getElementById('closeSidebarBtn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
    });

    const btnInstallPwa = document.getElementById('btnInstallPwa');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      btnInstallPwa.classList.add('visible');
    });

    btnInstallPwa.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') btnInstallPwa.classList.remove('visible');
      deferredInstallPrompt = null;
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    fetchPagesFromSupabase('personal');

    // ==========================================
    // 5C. TRA CỨU ONLINE VỚI GEMINI API (GOOGLE SEARCH GROUNDING)
    // ==========================================
    const GEMINI_CFG_KEY = 'en_notebook_gemini_cfg_v1';

    function getGeminiCfg() {
      try {
        const saved = JSON.parse(localStorage.getItem(GEMINI_CFG_KEY) || '{}');
        return {
          apiKey: (saved.apiKey || '').trim(),
          model: (saved.model || 'gemini-3.8-flash').trim(),
          useSearch: saved.useSearch !== false
        };
      } catch (e) {
        return { apiKey: '', model: 'gemini-3.8-flash', useSearch: true };
      }
    }

    function saveGeminiCfg(cfg) {
      localStorage.setItem(GEMINI_CFG_KEY, JSON.stringify({
        apiKey: (cfg.apiKey || '').trim(),
        model: (cfg.model || 'gemini-3.8-flash').trim(),
        useSearch: cfg.useSearch !== false
      }));
    }

    async function queryGeminiOnline(promptText, options = {}) {
      const cfg = getGeminiCfg();
      const apiKey = (options.apiKey || cfg.apiKey || '').trim();
      const model = (options.model || cfg.model || 'gemini-3.8-flash').trim();
      const useSearch = options.useSearch !== undefined ? options.useSearch : cfg.useSearch;

      if (!apiKey) {
        throw new Error('Chưa nhập Gemini API Key. Hãy mở Cài đặt → Gemini Online để cấu hình.');
      }

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body = {
        contents: [
          {
            role: 'user',
            parts: [{ text: promptText }]
          }
        ]
      };

      if (useSearch) {
        body.tools = [{ google_search: {} }];
      }

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API ${res.status}: ${errText}`);
      }

      const data = await res.json();
      const candidate = data.candidates && data.candidates[0];
      const text = candidate && candidate.content && Array.isArray(candidate.content.parts)
        ? candidate.content.parts.map(p => p.text || '').join('').trim()
        : '';

      const chunks = candidate && candidate.groundingMetadata && Array.isArray(candidate.groundingMetadata.groundingChunks)
        ? candidate.groundingMetadata.groundingChunks
        : [];

      const sources = chunks
        .map(c => c.web)
        .filter(w => w && w.uri)
        .map(w => ({ title: w.title || w.uri, url: w.uri }));

      return { text, sources };
    }

    async function enrichVocabWithGemini(rawWord) {
      const cleaned = String(rawWord || '').trim();
      if (!cleaned) return null;
      const prompt = [
        `Hãy tra cứu từ/cụm từ tiếng Anh "${cleaned}" cho người học trình độ B1 (kèm thông tin cập nhật nếu là thuật ngữ/sự kiện mới).`,
        'Trả lời NGẮN GỌN đúng định dạng 3 dòng:',
        'POS_IPA: <loại từ và phiên âm IPA, VD: v /.../ hoặc phr.v>',
        'MEANING: <nghĩa tiếng Việt ngắn gọn, tự nhiên>',
        'NOTE: <1 ví dụ hoặc ghi chú ngữ pháp/sử dụng ngắn>'
      ].join('\n');

      const { text, sources } = await queryGeminiOnline(prompt);
      const posMatch = text.match(/POS_IPA:\s*(.+)/i);
      const meaningMatch = text.match(/MEANING:\s*(.+)/i);
      const noteMatch = text.match(/NOTE:\s*(.+)/i);

      return {
        posIpa: posMatch ? posMatch[1].trim() : '',
        meaning: meaningMatch ? meaningMatch[1].trim() : '',
        note: noteMatch ? noteMatch[1].trim() : '',
        rawText: text,
        sources
      };
    }

    window.NotebookOnline = {
      getGeminiCfg,
      saveGeminiCfg,
      queryGeminiOnline,
      enrichVocabWithGemini
    };

    document.getElementById('btnGeminiLookup').addEventListener('click', async () => {
      const word = vocabWordInput.value.trim();
      if (!word) {
        showToast('Chưa có từ tiếng Anh để tra bằng Gemini');
        return;
      }
      setIpaStatus('', `Đang tra online với Gemini cho "${word}"...`);
      try {
        const info = await enrichVocabWithGemini(word);
        if (info && info.posIpa) vocabPosInput.value = info.posIpa;
        if (info && info.meaning && !vocabMeaningInput.value.trim()) vocabMeaningInput.value = info.meaning;
        if (info && info.note && !vocabNoteInput.value.trim()) vocabNoteInput.value = info.note;
        setIpaStatus('ok', 'Đã cập nhật từ Gemini Online');
        showToast('Đã tra cứu xong bằng Gemini');
      } catch (err) {
        setIpaStatus('warn', 'Lỗi tra cứu Gemini');
        showToast(err.message || 'Không gọi được Gemini API');
      }
    });

    const gmApiKeyInput = document.getElementById('gmApiKeyInput');
    const gmModelInput = document.getElementById('gmModelInput');
    const gmUseSearchChk = document.getElementById('gmUseSearchChk');
    const gmTestPromptInput = document.getElementById('gmTestPromptInput');
    const gmTestResult = document.getElementById('gmTestResult');
    const gmTestSources = document.getElementById('gmTestSources');

    document.getElementById('btnOpenSupabaseModal').addEventListener('click', () => {
      const gcfg = getGeminiCfg();
      gmApiKeyInput.value = gcfg.apiKey;
      gmModelInput.value = gcfg.model;
      gmUseSearchChk.checked = gcfg.useSearch;
    });

    document.getElementById('btnSaveSupabase').addEventListener('click', () => {
      saveGeminiCfg({
        apiKey: gmApiKeyInput.value,
        model: gmModelInput.value,
        useSearch: gmUseSearchChk.checked
      });
    }, true);

    document.getElementById('btnTestGeminiOnline').addEventListener('click', async () => {
      const q = gmTestPromptInput.value.trim();
      if (!q) {
        showToast('Nhập câu hỏi cần tra cứu online');
        return;
      }
      saveGeminiCfg({
        apiKey: gmApiKeyInput.value,
        model: gmModelInput.value,
        useSearch: gmUseSearchChk.checked
      });
      gmTestResult.style.display = 'block';
      gmTestResult.textContent = 'Đang tra cứu thông tin online qua Gemini...';
      gmTestSources.innerHTML = '';
      try {
        const out = await queryGeminiOnline(q);
        gmTestResult.textContent = out.text || '(Không có nội dung phản hồi)';
        if (out.sources && out.sources.length) {
          gmTestSources.innerHTML = out.sources
            .slice(0, 4)
            .map(s => `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">• ${escapeHtml(s.title)}</a>`)
            .join('');
        }
      } catch (err) {
        gmTestResult.textContent = 'Lỗi: ' + (err.message || err);
      }
    });

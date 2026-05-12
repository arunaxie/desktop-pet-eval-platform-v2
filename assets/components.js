/* ============== 通用组件与工具函数 ============== */
window.UI = (function () {
  // Toast
  function toast(msg, type = 'default', duration = 2000) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.className = 'toast show ' + (type === 'error' ? 'error' : type === 'success' ? 'success' : '');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), duration);
  }

  // Modal
  function modal({ title, body, footer, onClose, width }) {
    const root = document.getElementById('modal-root');
    const wrap = document.createElement('div');
    wrap.className = 'modal-mask';
    wrap.innerHTML = `
      <div class="modal" ${width ? `style="width:${width}px"` : ''}>
        <div class="modal-header">
          <div class="modal-title">${title || ''}</div>
          <div class="modal-close">✕</div>
        </div>
        <div class="modal-body"></div>
        <div class="modal-footer"></div>
      </div>
    `;
    const $body = wrap.querySelector('.modal-body');
    const $footer = wrap.querySelector('.modal-footer');
    if (typeof body === 'string') $body.innerHTML = body;
    else if (body instanceof HTMLElement) $body.appendChild(body);
    if (typeof footer === 'string') $footer.innerHTML = footer;
    else if (footer instanceof HTMLElement) $footer.appendChild(footer);

    function close() {
      wrap.remove();
      if (typeof onClose === 'function') onClose();
    }
    wrap.querySelector('.modal-close').onclick = close;
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    root.appendChild(wrap);
    return { close, $body, $footer, $wrap: wrap };
  }

  // Confirm
  function confirm({ title = '确认', content = '', onOk, okText = '确认', okType = 'primary' }) {
    const m = modal({
      title,
      body: `<div style="padding:6px 0;color:var(--text-2);">${content}</div>`,
      footer: '',
    });
    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn'; cancelBtn.textContent = '取消';
    cancelBtn.onclick = m.close;
    const okBtn = document.createElement('button');
    okBtn.className = 'btn ' + (okType === 'danger' ? 'btn-danger' : 'btn-primary');
    okBtn.textContent = okText;
    okBtn.onclick = () => { m.close(); if (onOk) onOk(); };
    m.$footer.appendChild(cancelBtn); m.$footer.appendChild(okBtn);
    return m;
  }

  // Drawer
  function drawer({ title, body, footer, width, wide, onClose }) {
    const root = document.getElementById('drawer-root');
    const mask = document.createElement('div');
    mask.className = 'drawer-mask';
    const dr = document.createElement('div');
    dr.className = 'drawer ' + (wide ? 'wide' : '');
    if (width) dr.style.width = width + 'px';
    dr.innerHTML = `
      <div class="drawer-header">
        <span class="drawer-back">←</span>
        <div class="drawer-title">${title || ''}</div>
      </div>
      <div class="drawer-body"></div>
      <div class="drawer-footer"></div>
    `;
    const $body = dr.querySelector('.drawer-body');
    const $footer = dr.querySelector('.drawer-footer');
    if (typeof body === 'string') $body.innerHTML = body;
    else if (body instanceof HTMLElement) $body.appendChild(body);
    if (typeof footer === 'string') $footer.innerHTML = footer;
    else if (footer instanceof HTMLElement) $footer.appendChild(footer);
    function close() {
      dr.remove(); mask.remove();
      if (onClose) onClose();
    }
    dr.querySelector('.drawer-back').onclick = close;
    mask.onclick = close;
    document.addEventListener('keydown', escClose);
    function escClose(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', escClose); } }
    root.appendChild(mask);
    root.appendChild(dr);
    return { close, $body, $footer, $drawer: dr };
  }

  // Pager
  function pager({ total, page, pageSize, onChange }) {
    const totalPage = Math.max(1, Math.ceil(total / pageSize));
    page = Math.min(Math.max(1, page), totalPage);
    let html = `<div class="pagination">
      <span>共 ${total} 条记录</span>
      <span class="pager"></span>
    </div>`;
    const wrap = document.createElement('div');
    wrap.innerHTML = html;
    const $pager = wrap.querySelector('.pager');
    function btn(label, p, opts = {}) {
      const b = document.createElement('button');
      b.className = 'page-btn' + (opts.active ? ' active' : '');
      b.textContent = label;
      if (opts.disabled) b.disabled = true;
      b.onclick = () => onChange(p);
      return b;
    }
    $pager.appendChild(btn('‹', page - 1, { disabled: page <= 1 }));
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPage, start + 4);
    if (start > 1) { $pager.appendChild(btn('1', 1)); if (start > 2) $pager.appendChild(spanText('...')); }
    for (let i = start; i <= end; i++) $pager.appendChild(btn(String(i), i, { active: i === page }));
    if (end < totalPage) { if (end < totalPage - 1) $pager.appendChild(spanText('...')); $pager.appendChild(btn(String(totalPage), totalPage)); }
    $pager.appendChild(btn('›', page + 1, { disabled: page >= totalPage }));
    return wrap.firstElementChild;
  }
  function spanText(t) { const s = document.createElement('span'); s.textContent = t; s.style.padding = '0 6px'; s.style.color = 'var(--text-4)'; return s; }

  // Status tag mapper
  const STATUS_TEXT = { pending: '待执行', running: '评测中', success: '成功', failed: '失败', stopped: '终止', stopping: '终止中' };
  const STATUS_TAG = { pending: 'tag-gray', running: 'tag-info', success: 'tag-success', failed: 'tag-danger', stopped: 'tag-warning', stopping: 'tag-warning' };
  function statusTag(s) {
    return `<span class="tag ${STATUS_TAG[s] || 'tag-gray'}">${STATUS_TEXT[s] || s}</span>`;
  }

  // Format date - return "MM-DD HH:mm"
  function formatShort(s) {
    if (!s) return '-';
    const m = s.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/);
    if (!m) return s;
    return `${m[2]}-${m[3]} ${m[4]}:${m[5]}`;
  }

  return { toast, modal, confirm, drawer, pager, statusTag, formatShort };
})();

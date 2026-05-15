/* ============== 评测Prompt 管理 ============== */
window.PagePrompt = (function () {
  let state = { keyword: '', creator: 'all', page: 1, pageSize: 10, view: 'auto' /* auto: 默认进入项目默认prompt详情；list: 列表 */ };
  // 当从列表页进入详情后再返回，要恢复到列表
  let returnToList = false;

  // SVG icon
  const ICON_EDIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
  const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><polyline points="20 6 9 17 4 12"/></svg>`;
  const ICON_X = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;
  const ICON_LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="11" height="11"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function nowStr() {
    return new Date().toISOString().replace('T',' ').substring(0,19);
  }

  // 入口：默认显示列表
  function render($main) {
    returnToList = false;
    renderList($main);
  }

  function renderList($main) {
    const all = MockDB.prompts.filter(p => p.project === MockDB.state.project);
    const filtered = all.filter(p =>
      (!state.keyword || p.name.includes(state.keyword) || (p.description||'').includes(state.keyword)) &&
      (state.creator === 'all' || p.creator === state.creator)
    );
    const start = (state.page - 1) * state.pageSize;
    const pageList = filtered.slice(start, start + state.pageSize);
    const creators = Array.from(new Set(all.map(p => p.creator)));

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">评测Prompt 管理</h2>
        <span class="page-subtitle">当前项目：${MockDB.state.project}</span>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="searchbar"><input class="input" id="pSearch" placeholder="搜索名称或描述" value="${escHtml(state.keyword)}" /></div>
            <select class="input" id="pCreator">
              <option value="all" ${state.creator==='all'?'selected':''}>全部创建人</option>
              ${creators.map(c => `<option value="${c}" ${state.creator===c?'selected':''}>${escHtml(c)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-right">
            <button class="btn btn-primary" id="btnNewP">+ 新建 Prompt</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th style="width:90px">ID</th>
                <th style="width:240px">名称</th>
                <th style="min-width:160px;max-width:220px;">描述</th>
                <th style="width:160px">更新时间</th>
                <th style="width:80px">更新人</th>
                <th style="width:160px">创建时间</th>
                <th style="width:80px">创建人</th>
                <th style="width:200px" class="col-action">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(p => `
                <tr data-pid="${p.id}">
                  <td><span class="tag tag-gray">${p.id}</span></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px;">
                      <span style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;" title="${escHtml(p.name)}">${escHtml(p.name)}</span>
                      <span class="tag ${p.evalCount>0?'tag-warning':'tag-success'}" title="评测次数">${p.evalCount>0?`已评测 ${p.evalCount} 次`:'未评测'}</span>
                    </div>
                  </td>
                  <td class="ellipsis" style="max-width:220px;" title="${escHtml(p.description||'')}">${escHtml(p.description||'—')}</td>
                  <td>${p.updatedAt}</td>
                  <td>${escHtml(p.updater)}</td>
                  <td>${p.createdAt}</td>
                  <td>${escHtml(p.creator)}</td>
                  <td class="actions col-action">
                    <button class="btn-text" data-pact="open">${p.locked?'查看':'编辑'}</button>
                    <button class="btn-text" data-pact="copy">创建副本</button>
                    <button class="btn-text danger" data-pact="del" ${p.locked?'disabled title="已评测过的Prompt不可删除"':''}>删除</button>
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="8" class="empty"><div class="icon">📭</div>暂无数据</td></tr>`}
            </tbody>
          </table>
        </div>
        <div id="pPager"></div>
      </div>
    `;

    document.getElementById('pPager').appendChild(UI.pager({
      total: filtered.length, page: state.page, pageSize: state.pageSize,
      onChange: p => { state.page = p; renderList($main); }
    }));

    document.getElementById('pSearch').oninput = e => { state.keyword = e.target.value; state.page = 1; renderList($main); };
    document.getElementById('pCreator').onchange = e => { state.creator = e.target.value; state.page = 1; renderList($main); };
    document.getElementById('btnNewP').onclick = () => { returnToList = true; openEdit($main, null); };

    $main.querySelectorAll('tr[data-pid]').forEach(tr => {
      const id = tr.dataset.pid;
      const p = MockDB.prompts.find(x => x.id === id);
      tr.querySelectorAll('button[data-pact]').forEach(btn => {
        btn.onclick = () => {
          const act = btn.dataset.pact;
          if (act === 'open') { returnToList = true; openEdit($main, p); }
          else if (act === 'copy') copyPrompt($main, p);
          else if (act === 'del') {
            if (p.locked) return;
            UI.confirm({ title: '确认删除', content: `确认删除 Prompt「${p.name}」？删除后不可恢复。`, okText: '删除', okType: 'danger',
              onOk: () => {
                const idx = MockDB.prompts.findIndex(x => x.id === p.id);
                MockDB.prompts.splice(idx,1);
                UI.toast('已删除', 'success'); renderList($main);
              }
            });
          }
        };
      });
    });
  }

  function openEdit($main, p) {
    const isNew = !p;
    let prompt = p ? p : {
      id: 'P' + String(MockDB.prompts.length+1).padStart(3,'0'),
      project: MockDB.state.project,
      name: '', description: '', content: '',
      creator: '张三', updater: '张三',
      evalCount: 0, locked: false,
      createdAt: '', updatedAt: ''
    };
    let dirty = false;
    let editingName = false, draftName = '';
    let editingDesc = false, draftDesc = '';
    const readonly = !!prompt.locked; // 已评测过的不能编辑

    function renderEdit() {
      const editableTag = readonly
        ? `<span class="tag tag-warning" title="该Prompt已被自动评测引用，仅可查看 / 创建副本">${ICON_LOCK} 只读</span>`
        : `<span class="tag tag-success">可编辑</span>`;

      const nameBlock = editingName
        ? `
          <div style="display:flex;align-items:center;gap:6px;">
            <input class="input" id="pNameInput" maxlength="50" value="${escHtml(draftName)}" style="font-size:18px;font-weight:600;width:380px;" />
            <span style="font-size:11px;color:var(--text-4);" id="pNameCnt">${draftName.length} / 50</span>
            <button class="icon-btn" id="pSaveName" title="保存">${ICON_CHECK}</button>
            <button class="icon-btn" id="pCancelName" title="取消" style="color:var(--text-3);">${ICON_X}</button>
          </div>`
        : `
          <div style="display:flex;align-items:center;gap:8px;">
            <h2 class="page-title" style="margin:0;">${escHtml(prompt.name || '未命名')}</h2>
            ${readonly ? '' : `<button class="icon-btn" id="pEditName" title="编辑名称（≤50字）">${ICON_EDIT}</button>`}
            ${editableTag}
            ${dirty ? `<span style="color:var(--warning);font-size:12px;">● 未保存</span>` : ''}
          </div>`;

      const descBlock = editingDesc
        ? `
          <div style="display:flex;align-items:flex-start;gap:6px;margin-top:6px;">
            <textarea class="textarea" id="pDescInput" maxlength="200" style="min-height:54px;width:520px;font-size:12px;">${escHtml(draftDesc)}</textarea>
            <span style="font-size:11px;color:var(--text-4);" id="pDescCnt">${draftDesc.length} / 200</span>
            <button class="icon-btn" id="pSaveDesc" title="保存">${ICON_CHECK}</button>
            <button class="icon-btn" id="pCancelDesc" title="取消" style="color:var(--text-3);">${ICON_X}</button>
          </div>`
        : `
          <div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px;color:var(--text-3);">
            <span id="pDescText">${escHtml(prompt.description) || '（暂无描述）'}</span>
            ${readonly ? '' : `<button class="icon-btn" id="pEditDesc" title="编辑描述（≤200字）" style="color:var(--text-4);">${ICON_EDIT}</button>`}
            ${prompt.createdAt ? `<span style="margin-left:8px;color:var(--text-4);">· 创建于 ${prompt.createdAt} · 更新于 ${prompt.updatedAt}</span>` : ''}
            ${prompt.evalCount > 0 ? `<span class="tag tag-info" style="margin-left:8px;">评测次数 ${prompt.evalCount}</span>` : ''}
          </div>`;

      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:flex-start;gap:8px;">
          <span class="drawer-back" id="pBack" style="font-size:20px;cursor:pointer;line-height:30px;">←</span>
          <div style="flex:1;min-width:0;">
            ${nameBlock}
            ${descBlock}
          </div>
        </div>

        ${readonly ? `<div class="banner banner-warning">⚠️ 该 Prompt 已被自动评测引用 ${prompt.evalCount} 次，已锁定为只读状态。如需修改请使用「创建副本」。</div>` : ''}

        <div class="card" style="overflow:hidden;">
          <div class="toolbar" style="border-bottom:1px solid var(--border);">
            <div class="toolbar-left"><span style="font-size:12px;color:var(--text-3);">Prompt 内容${readonly?'（只读）':''}</span></div>
            <div class="toolbar-right">
              <button class="btn btn-sm" id="btnFull">⛶ 全屏</button>
              <button class="btn btn-sm" id="btnCopy">📋 复制</button>
            </div>
          </div>
          <textarea class="code-editor" id="pContent" ${readonly?'readonly':''} placeholder="在此输入 Prompt 内容...">${escHtml(prompt.content || '')}</textarea>
        </div>

        <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn" id="btnDoCopy">创建副本</button>
          ${readonly ? '' : '<button class="btn btn-primary" id="btnSave">保存</button>'}
        </div>
      `;

      // 返回
      $main.querySelector('#pBack').onclick = () => {
        const back = () => {
          // 不论从哪进来，返回都到列表（让用户能浏览所有 prompt）
          returnToList = false;
          state.view = 'list';
          renderList($main);
        };
        if (dirty) {
          UI.confirm({ title: '提示', content: '当前修改尚未保存，确定离开吗？', okText: '离开', onOk: back });
        } else back();
      };

      // P3: 名称编辑
      const $editName = $main.querySelector('#pEditName');
      if ($editName) $editName.onclick = () => {
        editingName = true; draftName = prompt.name || '';
        renderEdit();
        const inp = $main.querySelector('#pNameInput');
        if (inp) { inp.focus(); inp.select?.(); }
      };
      const $nameInput = $main.querySelector('#pNameInput');
      if ($nameInput) $nameInput.oninput = () => {
        draftName = $nameInput.value;
        $main.querySelector('#pNameCnt').textContent = `${draftName.length} / 50`;
      };
      const $saveName = $main.querySelector('#pSaveName');
      if ($saveName) $saveName.onclick = () => {
        const name = (draftName || '').trim();
        if (!name) return UI.toast('Prompt 名称不能为空', 'error');
        if (name.length > 50) return UI.toast('名称不能超过 50 字', 'error');
        if (MockDB.prompts.some(x => x.id !== prompt.id && x.name === name && x.project === prompt.project)) {
          return UI.toast('该名称在当前项目下已存在', 'error');
        }
        prompt.name = name; dirty = true;
        editingName = false;
        renderEdit();
      };
      const $cancelName = $main.querySelector('#pCancelName');
      if ($cancelName) $cancelName.onclick = () => { editingName = false; renderEdit(); };

      // 描述编辑
      const $editDesc = $main.querySelector('#pEditDesc');
      if ($editDesc) $editDesc.onclick = () => {
        editingDesc = true; draftDesc = prompt.description || '';
        renderEdit();
        const inp = $main.querySelector('#pDescInput');
        if (inp) inp.focus();
      };
      const $descInput = $main.querySelector('#pDescInput');
      if ($descInput) $descInput.oninput = () => {
        draftDesc = $descInput.value;
        $main.querySelector('#pDescCnt').textContent = `${draftDesc.length} / 200`;
      };
      const $saveDesc = $main.querySelector('#pSaveDesc');
      if ($saveDesc) $saveDesc.onclick = () => {
        if ((draftDesc || '').length > 200) return UI.toast('描述不能超过 200 字', 'error');
        prompt.description = (draftDesc || '').trim(); dirty = true;
        editingDesc = false;
        renderEdit();
      };
      const $cancelDesc = $main.querySelector('#pCancelDesc');
      if ($cancelDesc) $cancelDesc.onclick = () => { editingDesc = false; renderEdit(); };

      // 内容编辑
      const $content = $main.querySelector('#pContent');
      if (!readonly) {
        $content.oninput = () => { prompt.content = $content.value; dirty = true; };
      }

      // 全屏 / 复制
      $main.querySelector('#btnFull').onclick = () => $content.requestFullscreen?.();
      $main.querySelector('#btnCopy').onclick = () => {
        navigator.clipboard?.writeText(prompt.content || '').then(() => UI.toast('已复制', 'success'));
      };

      // 创建副本（任何时候都可用）
      $main.querySelector('#btnDoCopy').onclick = () => copyPrompt($main, prompt);

      // 保存（仅未评测过/未锁定的 prompt 可保存）
      const $btnSave = $main.querySelector('#btnSave');
      if ($btnSave) $btnSave.onclick = () => {
        if (!prompt.name) return UI.toast('请填写 Prompt 名称', 'error');
        if (!prompt.content) return UI.toast('Prompt 内容不能为空', 'error');
        if (MockDB.prompts.some(x => x.id !== prompt.id && x.name === prompt.name && x.project === prompt.project)) {
          return UI.toast('该名称在当前项目下已存在', 'error');
        }
        prompt.updater = '张三'; // 当前登录用户（mock）
        prompt.updatedAt = nowStr();
        if (isNew) {
          prompt.createdAt = prompt.updatedAt;
          MockDB.prompts.unshift(prompt);
        }
        dirty = false;
        UI.toast('保存成功', 'success');
        // 保存后回到列表，让用户看到更新后的时间
        returnToList = false;
        state.view = 'list';
        renderList($main);
      };
    }

    renderEdit();
  }

  function copyPrompt($main, p) {
    let n = 1;
    const sameProject = MockDB.prompts.filter(x => x.project === p.project);
    while (sameProject.some(x => x.name === `${p.name}_副本${n}`)) n++;

    const m = UI.modal({
      title: '创建副本',
      body: `
        <div class="form-row"><label class="required">名称 <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">≤50字</span></label><input class="input" id="cpName" maxlength="50" value="${escHtml(p.name)}_副本${n}"/></div>
        <div class="form-row"><label>描述 <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">≤200字</span></label><textarea class="textarea" id="cpDesc" maxlength="200">${escHtml(p.description||'')}</textarea></div>
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className='btn btn-primary'; ok.textContent='确认';
    ok.onclick = () => {
      const name = m.$body.querySelector('#cpName').value.trim();
      if (!name) return UI.toast('请填写名称', 'error');
      if (name.length > 50) return UI.toast('名称不能超过 50 字', 'error');
      if (MockDB.prompts.some(x => x.name === name && x.project === p.project)) return UI.toast('该名称在当前项目下已存在', 'error');
      const desc = m.$body.querySelector('#cpDesc').value.trim();
      if (desc.length > 200) return UI.toast('描述不能超过 200 字', 'error');
      const now = nowStr();
      const newP = {
        ...p,
        id: 'P' + String(MockDB.prompts.length+1).padStart(3,'0'),
        name, description: desc,
        evalCount: 0, locked: false,
        isDefault: false,
        creator: '张三', updater: '张三',
        createdAt: now, updatedAt: now
      };
      MockDB.prompts.unshift(newP);
      UI.toast('副本创建成功', 'success'); m.close();
      // 进入副本编辑页
      returnToList = true;
      openEdit($main, newP);
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  return { render };
})();
